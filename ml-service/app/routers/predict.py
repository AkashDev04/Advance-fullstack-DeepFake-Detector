import io
import logging

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from PIL import Image

from ..dependencies import get_model
from ..gradcam import compute_gradcam
from ..inference import predict as run_prediction
from ..model import DeepfakeModel
from ..schemas import PredictionResponse
from ..utils.imaging import image_to_base64_png

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/predict", tags=["prediction"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp"}
MAX_UPLOAD_BYTES = 15 * 1024 * 1024


@router.post("", response_model=PredictionResponse)
async def predict_image(
    file: UploadFile = File(...),
    threshold: float = Query(0.5, ge=0.05, le=0.95),
    include_gradcam: bool = Query(True),
    model: DeepfakeModel = Depends(get_model),
):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, f"Unsupported content type: {file.content_type}")

    raw = await file.read()
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "File exceeds 15MB limit")

    try:
        image = Image.open(io.BytesIO(raw)).convert("RGB")
    except Exception as exc:
        raise HTTPException(400, "Could not decode image file") from exc

    result = run_prediction(model, image, threshold=threshold)

    gradcam_b64 = None
    if include_gradcam:
        overlay, _ = compute_gradcam(model, image, result.verdict)
        if overlay is not None:
            gradcam_b64 = image_to_base64_png(overlay, max_size=(512, 512))

    return PredictionResponse(
        verdict=result.verdict,
        real_score=result.real_score,
        fake_score=result.fake_score,
        confidence=result.confidence,
        risk=result.risk,
        threshold=result.threshold,
        model_output_dim=result.model_output_dim,
        inference_ms=result.inference_ms,
        timestamp=result.timestamp,
        gradcam_overlay_png_b64=gradcam_b64,
        model_version=model.checkpoint_path.name,
    )
