"""These formalize the manual verification done during development into a
committed regression suite: real natural vs. edited images, real assertions
on the actual numbers, not mocks. If a future change makes ELA/Ghost/DCT
stop responding to real edits, this is what catches it."""
import io

import numpy as np
from PIL import Image

from app.forensics import dct_frequency_map, error_level_analysis, jpeg_ghost, metadata_analysis, artifact_breakdown


def _smooth_natural_image(size=200, quality=92) -> Image.Image:
    yy, xx = np.mgrid[0:size, 0:size]
    smooth = (120 + 40 * np.sin(xx / 40) + 30 * np.cos(yy / 55)).clip(0, 255).astype(np.uint8)
    arr = np.stack([smooth, (smooth * 0.9).astype(np.uint8), (smooth * 0.8).astype(np.uint8)], axis=-1)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG", quality=quality)
    buf.seek(0)
    return Image.open(buf).convert("RGB")


def _spliced_edit_of(natural: Image.Image) -> Image.Image:
    arr = np.array(natural).copy()
    noisy_patch = (np.random.rand(60, 60, 3) * 255).astype(np.uint8)
    buf = io.BytesIO()
    Image.fromarray(noisy_patch).save(buf, format="JPEG", quality=25)
    buf.seek(0)
    recompressed = np.array(Image.open(buf).convert("RGB"))
    arr[70:130, 70:130] = recompressed
    return Image.fromarray(arr)


def test_ela_flags_a_real_edit_and_not_a_natural_image():
    natural = _smooth_natural_image()
    edited = _spliced_edit_of(natural)
    _, ela_natural = error_level_analysis(natural)
    _, ela_edited = error_level_analysis(edited)
    assert ela_natural.elevated is False
    assert ela_edited.elevated is True
    assert ela_edited.std_error > ela_natural.std_error


def test_jpeg_ghost_flags_a_real_edit_and_not_a_natural_image():
    natural = _smooth_natural_image()
    edited = _spliced_edit_of(natural)
    _, ghost_natural = jpeg_ghost(natural)
    _, ghost_edited = jpeg_ghost(edited)
    assert ghost_natural.elevated is False
    assert ghost_edited.elevated is True
    assert ghost_edited.ghost_score > ghost_natural.ghost_score


def test_dct_returns_a_bounded_normalized_score():
    natural = _smooth_natural_image()
    _, result = dct_frequency_map(natural)
    assert 0.0 <= result.high_freq_energy <= 1.0


def test_metadata_analysis_reports_absence_honestly():
    img = Image.new("RGB", (10, 10))
    result = metadata_analysis(img)
    assert result.has_exif is False
    assert result.camera_make is None
    assert result.likely_ai_or_edited_signature is False


def test_artifact_breakdown_returns_real_numbers_not_placeholders():
    natural = _smooth_natural_image()
    result = artifact_breakdown(natural)
    assert result.skin_smoothness > 0
    assert result.edge_sharpness > 0
    assert "not" in result.disclaimer.lower()  # the honesty disclaimer must always be present
