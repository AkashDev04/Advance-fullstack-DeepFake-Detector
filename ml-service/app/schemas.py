from typing import Optional

from pydantic import BaseModel


class PredictionResponse(BaseModel):
    verdict: str
    real_score: float
    fake_score: float
    confidence: float
    risk: str
    threshold: float
    model_output_dim: int
    inference_ms: float
    timestamp: str
    gradcam_overlay_png_b64: Optional[str] = None
    model_version: str


class ForensicsResponse(BaseModel):
    ela: dict
    jpeg_ghost: dict
    dct: dict
    metadata: dict
    artifacts: dict
