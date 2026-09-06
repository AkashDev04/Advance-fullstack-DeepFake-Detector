"""
Standalone evaluation script. Run this yourself against a real labeled test
set to produce a real accuracy number — nothing in this repo generates that
number without one. No sklearn dependency: precision/recall/F1/confusion
matrix are just counts, and ROC-AUC is computed via the standard rank-sum
(Mann-Whitney U) method.

Usage:
    python scripts/evaluate.py --data-dir /path/to/test_set --model models/your_model.pt

Expects:
    test_set/real/*.jpg
    test_set/fake/*.jpg
"""
import argparse
import time
from pathlib import Path

import numpy as np
from PIL import Image

from app.inference import predict
from app.model import DeepfakeModel

IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def load_labeled_images(data_dir: Path):
    samples = []
    for label, folder in (("REAL", "real"), ("FAKE", "fake")):
        for path in sorted((data_dir / folder).glob("*")):
            if path.suffix.lower() in IMAGE_EXTS:
                samples.append((path, label))
    return samples


def confusion_counts(y_true, y_pred, positive_label="FAKE"):
    tp = sum(1 for t, p in zip(y_true, y_pred) if t == positive_label and p == positive_label)
    fp = sum(1 for t, p in zip(y_true, y_pred) if t != positive_label and p == positive_label)
    tn = sum(1 for t, p in zip(y_true, y_pred) if t != positive_label and p != positive_label)
    fn = sum(1 for t, p in zip(y_true, y_pred) if t == positive_label and p != positive_label)
    return tp, fp, tn, fn


def safe_div(a, b):
    return a / b if b else 0.0


def roc_auc(y_true, scores, positive_label="FAKE"):
    pos_scores = [s for t, s in zip(y_true, scores) if t == positive_label]
    neg_scores = [s for t, s in zip(y_true, scores) if t != positive_label]
    if not pos_scores or not neg_scores:
        return None
    ranked = sorted(zip(scores, y_true), key=lambda x: x[0])
    n = len(ranked)
    ranks = {}
    i = 0
    while i < n:
        j = i
        while j < n and ranked[j][0] == ranked[i][0]:
            j += 1
        avg_rank = (i + 1 + j) / 2.0
        for k in range(i, j):
            ranks[k] = avg_rank
        i = j
    rank_sum_pos = sum(ranks[idx] for idx, (_, t) in enumerate(ranked) if t == positive_label)
    n_pos, n_neg = len(pos_scores), len(neg_scores)
    return (rank_sum_pos - n_pos * (n_pos + 1) / 2.0) / (n_pos * n_neg)


def main():
    parser = argparse.ArgumentParser(description="Evaluate the deepfake classifier against a labeled test set.")
    parser.add_argument("--data-dir", required=True, type=Path, help="Directory with real/ and fake/ subfolders")
    parser.add_argument("--model", required=True, type=str, help="Path to the .pt checkpoint")
    parser.add_argument("--threshold", type=float, default=0.5)
    args = parser.parse_args()

    samples = load_labeled_images(args.data_dir)
    if not samples:
        raise SystemExit(f"No images found under {args.data_dir}/real or {args.data_dir}/fake")

    model = DeepfakeModel(checkpoint_path=args.model)

    y_true, y_pred, fake_scores, latencies = [], [], [], []
    for path, label in samples:
        image = Image.open(path).convert("RGB")
        started = time.perf_counter()
        result = predict(model, image, threshold=args.threshold)
        latencies.append((time.perf_counter() - started) * 1000)
        y_true.append(label)
        called = result.verdict if result.verdict != "UNCERTAIN" else ("FAKE" if result.fake_score >= result.real_score else "REAL")
        y_pred.append(called)
        fake_scores.append(result.fake_score)

    tp, fp, tn, fn = confusion_counts(y_true, y_pred)
    precision = safe_div(tp, tp + fp)
    recall = safe_div(tp, tp + fn)
    f1 = safe_div(2 * precision * recall, precision + recall)
    accuracy = safe_div(tp + tn, len(samples))
    fpr = safe_div(fp, fp + tn)
    fnr = safe_div(fn, fn + tp)
    auc = roc_auc(y_true, fake_scores)

    n_real = sum(1 for l in y_true if l == "REAL")
    n_fake = sum(1 for l in y_true if l == "FAKE")
    print(f"\nSamples: {len(samples)} ({n_real} real, {n_fake} fake)")
    print("\nConfusion matrix (positive class = FAKE):")
    print("                 predicted FAKE   predicted REAL")
    print(f"actual FAKE      {tp:>14}   {fn:>14}")
    print(f"actual REAL      {fp:>14}   {tn:>14}")
    print(f"\nAccuracy:  {accuracy:.4f}")
    print(f"Precision: {precision:.4f}")
    print(f"Recall:    {recall:.4f}")
    print(f"F1:        {f1:.4f}")
    print(f"FPR:       {fpr:.4f}")
    print(f"FNR:       {fnr:.4f}")
    if auc is not None:
        print(f"ROC-AUC:   {auc:.4f}")
    print(f"\nLatency (ms) — mean: {np.mean(latencies):.1f}, p50: {np.percentile(latencies, 50):.1f}, p95: {np.percentile(latencies, 95):.1f}")


if __name__ == "__main__":
    main()
