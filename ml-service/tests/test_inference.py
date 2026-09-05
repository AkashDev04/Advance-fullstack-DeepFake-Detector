"""Tests for the exact bug that was fixed early in this project: risk bands
must be computed relative to the user's chosen threshold, not hardcoded
against an assumed 0.5. Uses a stub model (no real checkpoint needed) so
these run in CI without a 40MB+ binary in the repo.
"""
import math

import torch

from app.inference import _risk_band, predict


class StubModel:
    """Minimal stand-in for DeepfakeModel — enough surface for predict() to
    run against a controlled, known logit instead of a real network."""

    def __init__(self, real_score: float, output_dim: int = 1):
        self.output_dim = output_dim
        self._real_score = real_score

    def preprocess(self, _image):
        return torch.zeros(1, 3, 224, 224)

    def forward_logits(self, _tensor):
        p = self._real_score
        logit = math.log(p / (1 - p))
        return torch.tensor([[logit]])


def test_risk_band_is_relative_to_threshold_not_hardcoded():
    # Same confidence score, two different thresholds, two different bands.
    # Before the fix, this was hardcoded and would return the same band
    # regardless of where the sensitivity slider was set.
    lenient = _risk_band("REAL", confidence=0.92, threshold=0.5)
    strict = _risk_band("REAL", confidence=0.92, threshold=0.9)
    assert lenient == "NONE"
    assert strict == "LOW"
    assert lenient != strict


def test_risk_band_uncertain_is_always_inconclusive():
    assert _risk_band("UNCERTAIN", confidence=0.5, threshold=0.5) == "INCONCLUSIVE"


def test_predict_confident_real():
    result = predict(StubModel(real_score=0.95), image=None, threshold=0.5)
    assert result.verdict == "REAL"
    assert result.risk == "NONE"


def test_predict_uncertain_when_neither_score_clears_threshold():
    # real_score=0.55 -> fake_score=0.45 — neither clears a 0.6 threshold.
    result = predict(StubModel(real_score=0.55), image=None, threshold=0.6)
    assert result.verdict == "UNCERTAIN"
    assert result.risk == "INCONCLUSIVE"
