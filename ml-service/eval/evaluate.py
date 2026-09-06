"""Run this against a labeled, held-out test set to produce a REAL evaluation
report. Nothing in this project claims an accuracy number without this
script (or one like it) having actually generated it from real data.

Expected layout:
    <data-dir>/real/*.jpg
    <data-dir>/fake/*.jpg

Usage:
    pip install -r eval/requirements.txt   # sklearn + matplotlib, eval-only
    python -m eval.evaluate --data-dir /path/to/portrait_test_set \
        --model-path models/balanced_retrained_fast_model.pt --threshold 0.5

Run from the ml-service/ directory so the `app` package import resolves.
"""
import argparse
import json
import time
from pathlib import Path

import numpy as np
import torch
from PIL import Image

from app.model import DeepfakeModel
from eval.metrics import compute_metrics
from eval.plots import plot_confusion_matrix, plot_roc_curve

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".webp"}


def iter_labeled_images(data_dir: Path):
    for path in sorted((data_dir / "real").glob("*")):
        if path.suffix.lower() in IMAGE_EXTENSIONS:
            yield path, 1
    for path in sorted((data_dir / "fake").glob("*")):
        if path.suffix.lower() in IMAGE_EXTENSIONS:
            yield path, 0


def score_image(model: DeepfakeModel, path: Path) -> tuple[float, float]:
    """Returns (real_score, inference_ms) for one image."""
    image = Image.open(path).convert("RGB")
    tensor = model.preprocess(image)
    started = time.perf_counter()
    with torch.no_grad():
        logits = model.forward_logits(tensor)
    elapsed_ms = (time.perf_counter() - started) * 1000

    if model.output_dim == 1:
        real_score = torch.sigmoid(logits[0, 0]).item()
    else:
        real_score = torch.softmax(logits, dim=1)[0, 0].item()
    return real_score, elapsed_ms


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--data-dir", required=True, type=Path)
    parser.add_argument("--model-path", required=True, type=Path)
    parser.add_argument("--threshold", type=float, default=0.5)
    parser.add_argument("--output-dir", type=Path, default=Path("eval/report"))
    args = parser.parse_args()

    samples = list(iter_labeled_images(args.data_dir))
    if not samples:
        raise SystemExit(f"No images found under {args.data_dir}/real or {args.data_dir}/fake")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    print(f"Loading model from {args.model_path} ...")
    model = DeepfakeModel(checkpoint_path=str(args.model_path))

    y_true, y_score, y_pred, latencies_ms = [], [], [], []
    print(f"Scoring {len(samples)} images ...")
    for i, (path, label) in enumerate(samples, 1):
        real_score, elapsed_ms = score_image(model, path)
        y_true.append(label)
        y_score.append(real_score)
        y_pred.append(1 if real_score >= args.threshold else 0)
        latencies_ms.append(elapsed_ms)
        if i % 50 == 0 or i == len(samples):
            print(f"  {i}/{len(samples)}")

    report = compute_metrics(np.array(y_true), np.array(y_score), np.array(y_pred), np.array(latencies_ms))

    (args.output_dir / "report.json").write_text(
        json.dumps(
            {
                **report.__dict__,
                "model_path": str(args.model_path),
                "threshold": args.threshold,
                "data_dir": str(args.data_dir),
            },
            indent=2,
        )
    )
    plot_confusion_matrix(report.confusion_matrix, args.output_dir / "confusion_matrix.png")
    plot_roc_curve(np.array(y_true), np.array(y_score), args.output_dir / "roc_curve.png")

    print("\n--- Evaluation report ---")
    print(f"Samples:      {report.n_samples}")
    print(f"Threshold:    {args.threshold}")
    print(f"Accuracy:     {report.accuracy:.4f}")
    print(f"Precision:    {report.precision:.4f}")
    print(f"Recall:       {report.recall:.4f}")
    print(f"F1:           {report.f1:.4f}")
    print(f"ROC-AUC:      {report.roc_auc:.4f}")
    print(f"PR-AUC:       {report.pr_auc:.4f}")
    print(f"FPR / FNR:    {report.false_positive_rate:.4f} / {report.false_negative_rate:.4f}")
    print(
        f"Latency ms (mean/median/p95): "
        f"{report.latency_mean_ms:.1f} / {report.latency_median_ms:.1f} / {report.latency_p95_ms:.1f}"
    )
    print(f"\nFull report + plots written to {args.output_dir}/")


if __name__ == "__main__":
    main()
