"""Tests the /evaluation endpoint in isolation from the rest of the app
(no torch import needed — this router only reads files off disk)."""
import json

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.testclient import TestClient

from app.routers import evaluation


def _build_client(report_dir, monkeypatch):
    monkeypatch.setattr(evaluation, "REPORT_DIR", report_dir)
    app = FastAPI()
    app.include_router(evaluation.router)
    if report_dir.exists():
        app.mount("/evaluation/images", StaticFiles(directory=str(report_dir), check_dir=False))
    return TestClient(app)


def test_404_when_no_report_has_been_generated_yet(tmp_path, monkeypatch):
    client = _build_client(tmp_path / "does-not-exist", monkeypatch)
    res = client.get("/evaluation")
    assert res.status_code == 404


def test_returns_the_real_report_contents(tmp_path, monkeypatch):
    report_dir = tmp_path / "report"
    report_dir.mkdir()
    payload = {"n_samples": 312, "accuracy": 0.951, "confusion_matrix": [[150, 6], [6, 150]]}
    (report_dir / "report.json").write_text(json.dumps(payload))
    (report_dir / "confusion_matrix.png").write_bytes(b"fake-png-bytes")

    client = _build_client(report_dir, monkeypatch)
    res = client.get("/evaluation")
    assert res.status_code == 200
    body = res.json()
    assert body["n_samples"] == 312
    assert body["accuracy"] == 0.951
    assert body["images"]["confusion_matrix"] == "/evaluation/images/confusion_matrix.png"
    assert "roc_curve" not in body["images"]  # that file wasn't written in this test

    img_res = client.get("/evaluation/images/confusion_matrix.png")
    assert img_res.status_code == 200
