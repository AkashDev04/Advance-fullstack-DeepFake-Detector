import logging
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .dependencies import get_model
from .model import ModelLoadError
from .routers import forensics, predict

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="DeepFake Forensics ML Service", version="0.2.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tightened at the Node gateway in Module 3
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(predict.router)
app.include_router(forensics.router)


@app.get("/health")
def health():
    model_status = "not_loaded"
    try:
        get_model()
        model_status = "loaded"
    except ModelLoadError as exc:
        model_status = f"error: {exc}"
    return {
        "status": "ok",
        "service": "ml-service",
        "model": model_status,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
