"""API-level tests. /forensics needs no model at all (pure image processing),
so it runs for real here. /predict is tested with a stub model injected via
FastAPI's dependency_overrides — this is why predict.py was refactored to
take the model as a Depends() parameter instead of calling get_model()
directly: it's what makes this override possible without a real checkpoint.
"""
import io
import math
from types import SimpleNamespace

import numpy as np
import torch
from fastapi.testclient import TestClient
from PIL import Image

from app.dependencies import get_model
from app.main import app


class _StubModel:
    def __init__(self, real_score: float = 0.9):
        self.output_dim = 1
        self.checkpoint_path = SimpleNamespace(name="stub-model.pt")
        self._real_score = real_score

    def preprocess(self, _image):
        return torch.zeros(1, 3, 224, 224)

    def forward_logits(self, _tensor):
        p = self._real_score
        return torch.tensor([[math.log(p / (1 - p))]])


def _tiny_jpeg_bytes() -> bytes:
    img = Image.fromarray((np.random.rand(40, 40, 3) * 255).astype("uint8"))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_health_reports_ok_even_without_a_loaded_model():
    client = TestClient(app)
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_forensics_endpoint_runs_without_any_model_at_all():
    client = TestClient(app)
    res = client.post("/forensics", files={"file": ("test.jpg", _tiny_jpeg_bytes(), "image/jpeg")})
    assert res.status_code == 200
    body = res.json()
    assert set(["ela", "jpeg_ghost", "dct", "metadata", "artifacts"]).issubset(body.keys())


def test_predict_endpoint_with_a_stub_model_injected():
    app.dependency_overrides[get_model] = lambda: _StubModel(real_score=0.9)
    try:
        client = TestClient(app)
        res = client.post(
            "/predict",
            files={"file": ("test.jpg", _tiny_jpeg_bytes(), "image/jpeg")},
            params={"include_gradcam": "false"},
        )
        assert res.status_code == 200
        body = res.json()
        assert body["verdict"] == "REAL"
        assert body["model_version"] == "stub-model.pt"
    finally:
        app.dependency_overrides.clear()


def test_predict_rejects_unsupported_content_type():
    app.dependency_overrides[get_model] = lambda: _StubModel()
    try:
        client = TestClient(app)
        res = client.post("/predict", files={"file": ("test.txt", b"not an image", "text/plain")})
        assert res.status_code == 415
    finally:
        app.dependency_overrides.clear()
