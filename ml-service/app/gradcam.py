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
    try:
        tensor = model.preprocess(image)
        gradients, activations = [], []

        def save_grad(grad):
            gradients.append(grad)

        def forward_hook(_module, _inp, output):
            activations.append(output)
            output.register_hook(save_grad)

        handle = model.model.features[-1].register_forward_hook(forward_hook)
        logits = model.model(tensor)
        model.model.zero_grad()
        target = torch.sigmoid(logits[0, 0]) if logits.shape[1] == 1 else F.softmax(logits, dim=1)[0, 1]
        target.backward()
        handle.remove()

        if not gradients or not activations:
            return None, None

        grads = gradients[0].detach().cpu().numpy()[0]
        acts = activations[0].detach().cpu().numpy()[0]
        weights = grads.mean(axis=(1, 2))
        cam = np.zeros(acts.shape[1:], dtype=np.float32)
        for i, w in enumerate(weights):
            cam += w * acts[i]
        cam = np.maximum(cam, 0)
        if cam.max() > 0:
            cam /= cam.max()

        w0, h0 = image.size
        cam_resized = cv2.resize(cam, (w0, h0))
        overlay = _colorize_overlay(image, cam_resized)
        return overlay, cam_resized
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
