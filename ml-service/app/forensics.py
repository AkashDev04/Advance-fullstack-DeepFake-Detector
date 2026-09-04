"""Classical signal-processing heuristics: ELA, JPEG Ghost, DCT frequency map.

These are NOT derived from the trained model and are not independently
validated against a labeled dataset — the original prototype's UI language
("MANIPULATION DETECTED", "GAN ARTIFACTS") overstated their reliability.
Every result here carries an explicit disclaimer and is meant to be shown
as a supplementary signal next to the model's verdict, never fused into a
single confidence number.
"""

import io
import logging
from dataclasses import dataclass
from typing import List, Optional, Tuple

import cv2
import numpy as np
from PIL import Image
from scipy.fftpack import dct

logger = logging.getLogger(__name__)

HEURISTIC_DISCLAIMER = (
    "Classical signal-processing heuristic, not derived from the trained model and not "
    "independently validated against a labeled dataset. Treat as a supplementary signal, "
    "not standalone evidence."
)


@dataclass
class ELAResult:
    mean_error: float
    max_error: float
    std_error: float
    elevated: bool
    disclaimer: str = HEURISTIC_DISCLAIMER


@dataclass
class GhostResult:
    ghost_score: float
    estimated_quality: int
    elevated: bool
    disclaimer: str = HEURISTIC_DISCLAIMER


@dataclass
class DCTResult:
    high_freq_energy: float
    elevated: bool
    disclaimer: str = HEURISTIC_DISCLAIMER


def error_level_analysis(image: Image.Image, quality: int = 90, scale: float = 15) -> Tuple[Image.Image, ELAResult]:
    original = image.convert("RGB")
    buf = io.BytesIO()
    original.save(buf, format="JPEG", quality=quality)
    buf.seek(0)
    recompressed = Image.open(buf).convert("RGB")

    diff = np.abs(np.array(original, dtype=np.float32) - np.array(recompressed, dtype=np.float32)) * scale
    diff = np.clip(diff, 0, 255).astype(np.uint8)
    gray_error = diff.mean(axis=2)

    colored = np.zeros((*gray_error.shape, 3), dtype=np.uint8)
    colored[:, :, 0] = np.clip(gray_error * 2, 0, 255)
    colored[:, :, 1] = np.clip(gray_error * 0.8, 0, 255)
    colored[:, :, 2] = np.clip(255 - gray_error * 1.5, 0, 255)

    mean_err, max_err, std_err = float(gray_error.mean()), float(gray_error.max()), float(gray_error.std())
    result = ELAResult(mean_err, max_err, std_err, elevated=mean_err > 12 or std_err > 18)
    return Image.fromarray(colored), result


def jpeg_ghost(image: Image.Image, quality_range=range(50, 96, 5)) -> Tuple[Image.Image, GhostResult]:
    original = np.array(image.convert("RGB"), dtype=np.float32)
    h, w = original.shape[:2]
    errors: List[float] = []
    maps: List[np.ndarray] = []

    for q in quality_range:
        buf = io.BytesIO()
        image.convert("RGB").save(buf, format="JPEG", quality=q)
        buf.seek(0)
        compressed = np.array(Image.open(buf).convert("RGB"), dtype=np.float32)
        err = np.mean((original - compressed) ** 2, axis=2)
        errors.append(float(err.mean()))
        maps.append(err)

    min_idx = int(np.argmin(errors))
    estimated_quality = list(quality_range)[min_idx]
    ghost_raw = maps[min_idx]
    ghost_norm = (
        (ghost_raw / ghost_raw.max() * 255).astype(np.uint8) if ghost_raw.max() > 0 else np.zeros((h, w), np.uint8)
    )

    colored = np.zeros((h, w, 3), dtype=np.uint8)
    colored[:, :, 0] = ghost_norm
    colored[:, :, 1] = np.clip(ghost_norm * 0.4, 0, 255)
    colored[:, :, 2] = np.clip(255 - ghost_norm, 0, 255)

    original_resized = np.array(image.convert("RGB").resize((w, h)), dtype=np.uint8)
    blended = np.clip(original_resized * 0.45 + colored * 0.55, 0, 255).astype(np.uint8)

    ghost_score = float(np.std(errors))
    result = GhostResult(ghost_score, estimated_quality, elevated=ghost_score > 8.0)
    return Image.fromarray(blended), result


@dataclass
class MetadataResult:
    has_exif: bool
    camera_make: Optional[str]
    camera_model: Optional[str]
    software_tag: Optional[str]
    likely_ai_or_edited_signature: bool
    disclaimer: str = (
        "Metadata is easy to strip or forge and its absence is not proof of anything by "
        "itself — camera exports, screenshots, and messaging apps routinely remove it from "
        "genuine photos too. Shown as one more data point, not a verdict."
    )


# Software tags that commonly show up in EXIF for AI-generated or heavily
# edited images. Real signal, but purely presence/absence of a text field —
# nothing inferred beyond what's literally in the file.
_AI_OR_EDIT_SOFTWARE_MARKERS = (
    "stable diffusion", "midjourney", "dall-e", "dalle", "diffusion",
    "photoshop", "gimp", "lightroom", "affinity photo", "generative",
)


def metadata_analysis(original_image: Image.Image) -> MetadataResult:
    """Reads EXIF from the image as originally opened (before any convert()
    call, which can strip it). Pure presence/absence reporting — no scoring,
    no thresholds, nothing invented."""
    exif = original_image.getexif()
    if not exif:
        return MetadataResult(has_exif=False, camera_make=None, camera_model=None, software_tag=None, likely_ai_or_edited_signature=False)

    # EXIF tag IDs: 271=Make, 272=Model, 305=Software
    make = exif.get(271)
    model = exif.get(272)
    software = exif.get(305)
    make = make.strip() if isinstance(make, str) else None
    model = model.strip() if isinstance(model, str) else None
    software = software.strip() if isinstance(software, str) else None

    flagged = bool(software) and any(marker in software.lower() for marker in _AI_OR_EDIT_SOFTWARE_MARKERS)

    return MetadataResult(
        has_exif=True,
        camera_make=make or None,
        camera_model=model or None,
        software_tag=software or None,
        likely_ai_or_edited_signature=flagged,
    )


@dataclass
class ArtifactBreakdownResult:
    skin_smoothness: float
    color_channel_variance: float
    edge_sharpness: float
    disclaimer: str = (
        "Raw pixel statistics — not something the neural network itself computes or exposes, "
        "and not validated as fakeness indicators. Shown as supplementary numeric context only; "
        "a low or high value here does not by itself indicate manipulation."
    )


def artifact_breakdown(image: Image.Image) -> ArtifactBreakdownResult:
    """Three plain pixel-level statistics, computed directly on the image —
    not extracted from the model's internals, since the classifier itself
    doesn't expose separable "skin texture" / "color channel" / "boundary"
    scores. Deliberately excludes anything like lighting/shadow consistency:
    there's no simple, honest way to estimate that without real 3D lighting
    analysis, and inventing a number for it would be the same fabrication
    problem this whole file exists to avoid.
    """
    arr = np.array(image.convert("RGB"), dtype=np.float32)
    h, w = arr.shape[:2]
    gray = arr.mean(axis=2)

    # Center-crop variance as a proxy for "smoothness" (lower = smoother/more
    # airbrushed-looking) — meaningful mainly on portrait photos where the
    # center usually contains skin.
    cy0, cy1 = h // 4, 3 * h // 4
    cx0, cx1 = w // 4, 3 * w // 4
    skin_smoothness = float(np.std(gray[cy0:cy1, cx0:cx1]))

    channel_stds = [float(np.std(arr[:, :, c])) for c in range(3)]
    color_channel_variance = float(np.std(channel_stds))

    gy, gx = np.gradient(gray)
    edge_sharpness = float(np.sqrt(gy ** 2 + gx ** 2).mean())

    return ArtifactBreakdownResult(skin_smoothness, color_channel_variance, edge_sharpness)


def dct_frequency_map(image: Image.Image, block_size: int = 8) -> Tuple[Image.Image, DCTResult]:
    gray = np.array(image.convert("L"), dtype=np.float32) / 255.0
    h, w = gray.shape
    padded_h = ((h + block_size - 1) // block_size) * block_size
    padded_w = ((w + block_size - 1) // block_size) * block_size
    padded = np.zeros((padded_h, padded_w), dtype=np.float32)
    padded[:h, :w] = gray

    energy = np.zeros((padded_h // block_size, padded_w // block_size), dtype=np.float32)
    for i in range(0, padded_h, block_size):
        for j in range(0, padded_w, block_size):
            block = padded[i : i + block_size, j : j + block_size]
            coeffs = dct(dct(block.T, norm="ortho").T, norm="ortho")
            high_freq = coeffs[block_size // 2 :, block_size // 2 :]
            energy[i // block_size, j // block_size] = float(np.mean(np.abs(high_freq)))

    energy_map = cv2.resize(energy, (w, h))
    if energy_map.max() > 0:
        energy_map /= energy_map.max()

    colored = np.zeros((h, w, 3), dtype=np.uint8)
    colored[:, :, 0] = np.clip(energy_map * 255, 0, 255)
    colored[:, :, 1] = np.clip(energy_map * 60, 0, 255)
    colored[:, :, 2] = np.clip(energy_map * 220, 0, 255)
    original = np.array(image.convert("RGB").resize((w, h)), dtype=np.uint8)
    blended = np.clip(original * 0.4 + colored * 0.6, 0, 255).astype(np.uint8)

    score = float(np.mean(energy_map))
    result = DCTResult(score, elevated=score > 0.25)
    return Image.fromarray(blended), result
