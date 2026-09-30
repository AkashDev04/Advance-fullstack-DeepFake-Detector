import logging
from datetime import datetime, timezone

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from .dependencies import get_model
from .model import ModelLoadError
from .routers import evaluation, forensics, predict
from .routers.evaluation import REPORT_DIR

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="DeepFake Forensics ML Service", version="0.3.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tightened at the Node gateway in Module 3
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(predict.router)
app.include_router(forensics.router)
app.include_router(evaluation.router)

# Serves confusion_matrix.png / roc_curve.png from wherever evaluate.py wrote
# them. Mounted even if the directory doesn't exist yet at startup —
# check_dir=False avoids a crash on a fresh checkout that hasn't run an
# eval yet; requests just 404 until it does.
REPORT_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/evaluation/images", StaticFiles(directory=str(REPORT_DIR), check_dir=False), name="evaluation-images")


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
