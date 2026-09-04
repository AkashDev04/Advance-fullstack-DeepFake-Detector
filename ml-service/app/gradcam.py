"""Grad-CAM over the last EfficientNet feature block.

Cleaned up from the original prototype: failures are logged (not silently
swallowed by a bare `except: return None, None`), and the optional
face-box overlay is split out as a separate UI-framing helper instead of
being fused into the core algorithm — it is a localization aid, not
forensic evidence, and should never be presented as such.
"""

import logging
from typing import Optional, Tuple

import cv2
import numpy as np
import torch
import torch.nn.functional as F
from PIL import Image

from .model import DeepfakeModel

logger = logging.getLogger(__name__)


def compute_gradcam(
    model: DeepfakeModel, image: Image.Image, verdict: str
) -> Tuple[Optional[Image.Image], Optional[np.ndarray]]:
    """Multi-layer Grad-CAM: hooks several feature blocks at different
    depths (not just the last one) in a single forward+backward pass, and
    combines their attention maps into one. Earlier/mid blocks have higher
    spatial resolution and pick up localized detail across more of the
    frame (hair, background, shoulders); the last block carries the most
    class-relevant semantic signal. Weighting favors depth while still
    letting shallower blocks contribute, which is what gives the combined
    map broader coverage than a single-layer CAM — closer to the reference
    heatmap style requested, without inventing anything: every value here
    still traces back to the model's own real gradients."""
    try:
        tensor = model.preprocess(image)
        features = model.model.features
        # EfficientNet-B3's `features` is 9 blocks (stem + 7 MBConv stages +
        # head conv), indices 0-8. Skip the earliest 1-2 (raw edge/color
        # noise, not yet semantically meaningful) and combine four blocks
        # spread across the remaining depth.
        num_blocks = len(features)
        layer_indices = sorted(set(min(i, num_blocks - 1) for i in (num_blocks // 3, num_blocks // 2, num_blocks - 2, num_blocks - 1)))
        weights_by_depth = {idx: 0.4 + 0.6 * (rank / max(1, len(layer_indices) - 1)) for rank, idx in enumerate(layer_indices)}

        gradients: dict = {}
        activations: dict = {}
        handles = []

        def make_hooks(idx):
            def forward_hook(_module, _inp, output):
                activations[idx] = output

                def save_grad(grad, idx=idx):
                    gradients[idx] = grad

                output.register_hook(save_grad)

            return forward_hook

        for idx in layer_indices:
            handles.append(features[idx].register_forward_hook(make_hooks(idx)))

        logits = model.model(tensor)
        model.model.zero_grad()
        target = torch.sigmoid(logits[0, 0]) if logits.shape[1] == 1 else F.softmax(logits, dim=1)[0, 1]
        target.backward()
        for h in handles:
            h.remove()

        w0, h0 = image.size
        combined = np.zeros((h0, w0), dtype=np.float32)
        total_weight = 0.0

        for idx in layer_indices:
            if idx not in gradients or idx not in activations:
                continue
            grads = gradients[idx].detach().cpu().numpy()[0]
            acts = activations[idx].detach().cpu().numpy()[0]
            layer_weights = grads.mean(axis=(1, 2))
            cam = np.zeros(acts.shape[1:], dtype=np.float32)
            for i, wgt in enumerate(layer_weights):
                cam += wgt * acts[i]
            cam = np.maximum(cam, 0)
            if cam.max() > 0:
                cam /= cam.max()
            cam_resized = cv2.resize(cam, (w0, h0))
            w = weights_by_depth[idx]
            combined += cam_resized * w
            total_weight += w

        if total_weight == 0:
            return None, None
        combined /= total_weight
        if combined.max() > 0:
            combined /= combined.max()

        overlay = _colorize_overlay(image, combined)
        return overlay, combined
    except Exception:
        logger.exception("Grad-CAM computation failed")
        return None, None


def _colorize_overlay(image: Image.Image, cam: np.ndarray) -> Image.Image:
    """Renders the attention map with OpenCV's TURBO colormap (blue = low
    attention, through green/yellow, to red = high attention) — the same
    convention most published Grad-CAM visualizations use, rather than a
    hand-rolled two-tone tint. Still derived from the same real CAM values;
    only the rendering changed."""
    original = np.array(image.convert("RGB"), dtype=np.uint8)
    cam_u8 = np.clip(cam * 255, 0, 255).astype(np.uint8)
    heat_bgr = cv2.applyColorMap(cam_u8, cv2.COLORMAP_TURBO)
    heat_rgb = cv2.cvtColor(heat_bgr, cv2.COLOR_BGR2RGB).astype(np.float32)

    alpha = np.clip(0.15 + cam * 0.55, 0, 0.7)[:, :, None]
    blended = np.clip(original.astype(np.float32) * (1 - alpha) + heat_rgb * alpha, 0, 255).astype(np.uint8)
    return Image.fromarray(blended)


def detect_face_box(image: Image.Image) -> Optional[Tuple[int, int, int, int]]:
    """UI framing helper only — not used as forensic evidence."""
    try:
        gray = cv2.cvtColor(np.array(image.convert("RGB")), cv2.COLOR_RGB2GRAY)
        cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
        faces = cascade.detectMultiScale(gray, 1.1, 4, minSize=(60, 60))
        if len(faces) == 0:
            return None
        x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
        return int(x), int(y), int(w), int(h)
    except Exception:
        logger.exception("Face detection failed")
        return None
