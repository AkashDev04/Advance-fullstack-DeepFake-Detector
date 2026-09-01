"""Prediction + risk scoring.

Risk bands are computed relative to the decision threshold instead of being
hardcoded against a fixed 0.5 default (a bug in the original prototype: the
risk labels went stale as soon as the user moved the sensitivity slider).
"""

from dataclasses import dataclass
from datetime import datetime, timezone

import torch
import torch.nn.functional as F

from .model import DeepfakeModel


@dataclass
class PredictionResult:
    verdict: str  # REAL | FAKE | UNCERTAIN
    real_score: float
    fake_score: float
    confidence: float
    risk: str
    threshold: float
    model_output_dim: int
    inference_ms: float
    timestamp: str


def _risk_band(verdict: str, confidence: float, threshold: float) -> str:
    if verdict == "UNCERTAIN":
        return "INCONCLUSIVE"
    headroom = max(1e-6, 1.0 - threshold)
    margin = max(0.0, min(1.0, (confidence - threshold) / headroom))
    if verdict == "REAL":
        return "NONE" if margin > 0.6 else "LOW"
    if margin > 0.6:
        return "CRITICAL"
    if margin > 0.35:
        return "HIGH"
    return "MODERATE"


def predict(model: DeepfakeModel, image, threshold: float = 0.5) -> PredictionResult:
    started = datetime.now(timezone.utc)
    tensor = model.preprocess(image)

    with torch.no_grad():
        logits = model.forward_logits(tensor)

    if model.output_dim == 1:
        real_score = torch.sigmoid(logits[0, 0]).item()
    else:
        real_score = F.softmax(logits, dim=1)[0, 0].item()
    fake_score = 1.0 - real_score

    if real_score >= threshold:
        verdict, confidence = "REAL", real_score
    elif fake_score >= threshold:
        verdict, confidence = "FAKE", fake_score
    else:
        verdict, confidence = "UNCERTAIN", max(real_score, fake_score)

    risk = _risk_band(verdict, confidence, threshold)
    elapsed_ms = (datetime.now(timezone.utc) - started).total_seconds() * 1000

    return PredictionResult(
        verdict=verdict,
        real_score=real_score,
        fake_score=fake_score,
        confidence=confidence,
        risk=risk,
        threshold=threshold,
        model_output_dim=model.output_dim,
        inference_ms=round(elapsed_ms, 2),
        timestamp=started.isoformat(),
    )
