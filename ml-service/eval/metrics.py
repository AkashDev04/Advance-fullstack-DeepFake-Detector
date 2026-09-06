"""Pure evaluation-metric computation — no torch, no model, just arrays.
Kept separate from evaluate.py (which needs torch + a real checkpoint to
produce those arrays) specifically so the metric math itself is testable
without a GPU, a checkpoint, or a dataset.
"""
from dataclasses import dataclass
from typing import List

import numpy as np
from sklearn.metrics import (
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)


@dataclass
class EvaluationReport:
    n_samples: int
    accuracy: float
    precision: float
    recall: float
    f1: float
    roc_auc: float
    pr_auc: float
    false_positive_rate: float
    false_negative_rate: float
    confusion_matrix: List[List[int]]  # [[TN, FP], [FN, TP]]
    latency_mean_ms: float
    latency_median_ms: float
    latency_p95_ms: float


def compute_metrics(
    y_true: np.ndarray, y_score: np.ndarray, y_pred: np.ndarray, latencies_ms: np.ndarray
) -> EvaluationReport:
    """y_true / y_pred: 1 = real, 0 = fake — matches the model's own label
    convention (see app/model.py). y_score: the model's real-probability output."""
    if len(y_true) == 0:
        raise ValueError("compute_metrics called with zero samples")

    cm = confusion_matrix(y_true, y_pred, labels=[0, 1])
    tn, fp, fn, tp = cm.ravel()

    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
    fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0
    accuracy = (tp + tn) / len(y_true)

    # ROC/PR-AUC are undefined with only one class present in y_true.
    has_both_classes = len(set(np.asarray(y_true).tolist())) >= 2
    roc_auc = float(roc_auc_score(y_true, y_score)) if has_both_classes else float("nan")
    pr_auc = float(average_precision_score(y_true, y_score)) if has_both_classes else float("nan")

    return EvaluationReport(
        n_samples=len(y_true),
        accuracy=float(accuracy),
        precision=float(precision_score(y_true, y_pred, zero_division=0)),
        recall=float(recall_score(y_true, y_pred, zero_division=0)),
        f1=float(f1_score(y_true, y_pred, zero_division=0)),
        roc_auc=roc_auc,
        pr_auc=pr_auc,
        false_positive_rate=float(fpr),
        false_negative_rate=float(fnr),
        confusion_matrix=cm.tolist(),
        latency_mean_ms=float(np.mean(latencies_ms)) if len(latencies_ms) else 0.0,
        latency_median_ms=float(np.median(latencies_ms)) if len(latencies_ms) else 0.0,
        latency_p95_ms=float(np.percentile(latencies_ms, 95)) if len(latencies_ms) else 0.0,
    )
