"""Serves whatever the eval CLI (eval/evaluate.py) actually produced on
disk. This endpoint reads real output — it has no code path that
invents numbers if the file isn't there yet.
"""
import json
import os
from pathlib import Path

from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/evaluation", tags=["evaluation"])

# Matches evaluate.py's own --output-dir default, so running it with no
# extra flags "just works" with this endpoint.
REPORT_DIR = Path(os.getenv("EVAL_REPORT_DIR", "eval/report"))


@router.get("")
def get_evaluation_report():
    report_path = REPORT_DIR / "report.json"
    if not report_path.exists():
        raise HTTPException(
            404,
            f"No evaluation report found at {report_path}. Run eval/evaluate.py against a "
            f"labeled test set first — see README.md.",
        )
    data = json.loads(report_path.read_text())

    images = {}
    for name in ("confusion_matrix.png", "roc_curve.png"):
        if (REPORT_DIR / name).exists():
            images[name.replace(".png", "")] = f"/evaluation/images/{name}"

    return {**data, "images": images}
