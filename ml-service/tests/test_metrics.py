"""Real tests for the evaluation metric math — no torch, no model, no
dataset needed. This is what would catch a broken metric calculation
before it ever produces a misleading number from a real evaluation run.
"""
import numpy as np
import pytest

from eval.metrics import compute_metrics


def test_perfect_classifier():
    y_true = np.array([1, 1, 0, 0])
    y_score = np.array([0.95, 0.9, 0.1, 0.05])
    y_pred = np.array([1, 1, 0, 0])
    latencies = np.array([10.0, 12.0, 11.0, 9.0])

    report = compute_metrics(y_true, y_score, y_pred, latencies)
    assert report.accuracy == 1.0
    assert report.precision == 1.0
    assert report.recall == 1.0
    assert report.f1 == 1.0
    assert report.roc_auc == 1.0
    assert report.false_positive_rate == 0.0
    assert report.false_negative_rate == 0.0
    assert report.confusion_matrix == [[2, 0], [0, 2]]


def test_all_wrong_classifier():
    y_true = np.array([1, 1, 0, 0])
    y_pred = np.array([0, 0, 1, 1])
    y_score = np.array([0.2, 0.3, 0.8, 0.9])
    report = compute_metrics(y_true, y_score, y_pred, np.array([1.0, 1.0, 1.0, 1.0]))
    assert report.accuracy == 0.0
    assert report.false_positive_rate == 1.0
    assert report.false_negative_rate == 1.0


def test_roc_auc_is_nan_with_only_one_class_present():
    # A held-out set that's accidentally all-real (or all-fake) can't
    # support an ROC/PR-AUC — this must be reported as undefined, not a
    # misleadingly perfect or zero score.
    y_true = np.array([1, 1, 1])
    y_pred = np.array([1, 1, 0])
    y_score = np.array([0.9, 0.8, 0.4])
    report = compute_metrics(y_true, y_score, y_pred, np.array([1.0, 1.0, 1.0]))
    assert np.isnan(report.roc_auc)
    assert np.isnan(report.pr_auc)
    assert report.accuracy == pytest.approx(2 / 3)


def test_latency_percentiles_are_computed_not_hardcoded():
    y_true = np.array([1, 0])
    y_pred = np.array([1, 0])
    y_score = np.array([0.9, 0.1])
    latencies = np.array([10.0, 20.0, 30.0, 40.0, 50.0])
    report = compute_metrics(y_true, y_score, y_pred, latencies)
    assert report.latency_mean_ms == pytest.approx(30.0)
    assert report.latency_median_ms == pytest.approx(30.0)


def test_raises_on_empty_input_instead_of_silently_returning_zeros():
    with pytest.raises(ValueError):
        compute_metrics(np.array([]), np.array([]), np.array([]), np.array([]))
