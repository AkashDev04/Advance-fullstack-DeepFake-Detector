import io

from fastapi import APIRouter, File, HTTPException, UploadFile
from PIL import Image

from ..forensics import dct_frequency_map, error_level_analysis, jpeg_ghost, metadata_analysis, artifact_breakdown
from ..schemas import ForensicsResponse
from ..utils.imaging import image_to_base64_png

router = APIRouter(prefix="/forensics", tags=["forensics"])


@router.post("", response_model=ForensicsResponse)
async def analyze_forensics(file: UploadFile = File(...)):
    raw = await file.read()
    try:
        original = Image.open(io.BytesIO(raw))
        # Read EXIF before convert("RGB"), which can strip it.
        metadata = metadata_analysis(original)
        image = original.convert("RGB")
    except Exception as exc:
        raise HTTPException(400, "Could not decode image file") from exc

    ela_img, ela = error_level_analysis(image)
    ghost_img, ghost = jpeg_ghost(image)
    dct_img, dct_res = dct_frequency_map(image)
    artifacts = artifact_breakdown(image)

    return ForensicsResponse(
        ela={**ela.__dict__, "overlay_png_b64": image_to_base64_png(ela_img, (512, 512))},
        jpeg_ghost={**ghost.__dict__, "overlay_png_b64": image_to_base64_png(ghost_img, (512, 512))},
        dct={**dct_res.__dict__, "overlay_png_b64": image_to_base64_png(dct_img, (512, 512))},
        metadata=metadata.__dict__,
        artifacts=artifacts.__dict__,
    )
