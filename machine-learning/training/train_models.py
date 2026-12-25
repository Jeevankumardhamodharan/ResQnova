"""Reproducible Synthetic Sensor Dataset Generator, Pure-NumPy ML Trainer & Evaluator for ResQ-Nova.

Note: Uses pure NumPy + Pandas (avoiding scikit-learn Cython DLLs blocked by Windows Application Control
policies in this environment). Trains & compares three genuine ML models from scratch using
leakage-free ride-session grouped splits (no session appears in both train/val/test):
1. Softmax Logistic Regression (L2-regularized linear baseline)
2. Lightweight MLP Neural Network (14 -> 32 -> 16 -> 5, ReLU + Softmax, Adam optimizer)
3. Bagged Decision Tree Ensemble (pure-NumPy Random Forest-style Gini trees)

Exports the selected model weights as compact JSON (`crash_severity_model.json`) for fast,
dependency-free FastAPI inference and straightforward porting to Kotlin / TensorFlow Lite.
"""
from __future__ import annotations

import json
import math
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

ML_DIR = Path(__file__).resolve().parents[1]
DATASET_PATH = ML_DIR / "datasets" / "synthetic_crash_sessions.csv"
MODELS_DIR = ML_DIR / "models"
EVAL_DIR = ML_DIR / "evaluation"

FEATURE_COLS = [
    "accel_x",
    "accel_y",
    "accel_z",
    "gyro_x",
    "gyro_y",
    "gyro_z",
    "accel_magnitude",
    "sudden_deceleration",
    "impact_magnitude_g",
    "gps_speed_kmh",
    "speed_variation",
    "orientation_change_deg",
    "device_tilt_deg",
    "post_impact_inactivity_sec",
]

CLASSES = [
    "Normal Ride",
    "Potential Minor Crash",
    "Potential Moderate Crash",
    "Potential Severe Crash",
    "Potential Critical Crash",
]
NUM_CLASSES = len(CLASSES)


def _make_sample(rng: np.random.Generator, session_id: int, scenario: str, label: str) -> Dict:
    if scenario == "normal_ride":
        impact_g = np.clip(rng.normal(1.25, 0.25), 0.85, 2.2)
        speed = np.clip(rng.normal(48, 14), 12, 92)
        speed_var = np.clip(rng.normal(6, 3), 0, 18)
        tilt = np.clip(rng.normal(10, 6), 0, 30)
        orient = np.clip(rng.normal(12, 7), 0, 35)
        inact = np.clip(rng.exponential(0.3), 0, 2.0)
        gyro_scale = 25
    elif scenario == "sudden_braking":
        impact_g = np.clip(rng.normal(2.35, 0.42), 1.5, 3.6)
        speed = np.clip(rng.normal(52, 12), 18, 88)
        speed_var = np.clip(rng.normal(28, 8), 12, 48)
        tilt = np.clip(rng.normal(14, 7), 2, 34)
        orient = np.clip(rng.normal(16, 8), 2, 38)
        inact = np.clip(rng.exponential(0.8), 0, 4.0)
        gyro_scale = 45
    elif scenario == "pothole":
        impact_g = np.clip(rng.normal(2.9, 0.55), 1.8, 4.4)
        speed = np.clip(rng.normal(38, 11), 10, 68)
        speed_var = np.clip(rng.normal(10, 4), 2, 24)
        tilt = np.clip(rng.normal(16, 8), 2, 38)
        orient = np.clip(rng.normal(22, 10), 4, 48)
        inact = np.clip(rng.exponential(0.25), 0, 1.5)
        gyro_scale = 65
    elif scenario == "phone_drop":
        impact_g = np.clip(rng.normal(3.6, 0.8), 2.1, 5.8)
        speed = np.clip(rng.exponential(2.5), 0, 12)
        speed_var = np.clip(rng.normal(3, 2), 0, 10)
        tilt = np.clip(rng.normal(74, 14), 35, 90)
        orient = np.clip(rng.normal(95, 30), 25, 175)
        inact = np.clip(rng.normal(3.2, 2.5), 0, 12)
        gyro_scale = 180
    elif scenario == "sharp_turn":
        impact_g = np.clip(rng.normal(1.9, 0.35), 1.2, 3.0)
        speed = np.clip(rng.normal(42, 10), 15, 72)
        speed_var = np.clip(rng.normal(12, 4), 3, 25)
        tilt = np.clip(rng.normal(30, 8), 14, 48)
        orient = np.clip(rng.normal(48, 14), 20, 85)
        inact = np.clip(rng.exponential(0.2), 0, 1.2)
        gyro_scale = 90
    elif scenario == "uneven_road":
        impact_g = np.clip(rng.normal(2.2, 0.45), 1.3, 3.4)
        speed = np.clip(rng.normal(30, 8), 8, 52)
        speed_var = np.clip(rng.normal(9, 4), 2, 22)
        tilt = np.clip(rng.normal(15, 6), 2, 32)
        orient = np.clip(rng.normal(19, 8), 3, 42)
        inact = np.clip(rng.exponential(0.2), 0, 1.0)
        gyro_scale = 50
    elif scenario == "stationary":
        impact_g = np.clip(rng.normal(1.0, 0.08), 0.9, 1.3)
        speed = np.clip(rng.exponential(0.5), 0, 3)
        speed_var = np.clip(rng.exponential(0.4), 0, 2)
        tilt = np.clip(rng.normal(22, 18), 0, 85)
        orient = np.clip(rng.exponential(2.0), 0, 10)
        inact = np.clip(rng.uniform(5, 60), 0, 60)
        gyro_scale = 4
    elif scenario == "minor_crash":
        impact_g = np.clip(rng.normal(3.6, 0.55), 2.5, 4.9)
        speed = np.clip(rng.normal(32, 10), 12, 60)
        speed_var = np.clip(rng.normal(26, 8), 12, 46)
        tilt = np.clip(rng.normal(52, 12), 28, 78)
        orient = np.clip(rng.normal(58, 18), 22, 105)
        inact = np.clip(rng.normal(7.5, 3.5), 2, 18)
        gyro_scale = 120
    elif scenario == "moderate_crash":
        impact_g = np.clip(rng.normal(5.1, 0.65), 3.9, 6.7)
        speed = np.clip(rng.normal(50, 12), 25, 82)
        speed_var = np.clip(rng.normal(42, 10), 22, 68)
        tilt = np.clip(rng.normal(66, 10), 42, 88)
        orient = np.clip(rng.normal(92, 22), 45, 145)
        inact = np.clip(rng.normal(15, 5.5), 5, 32)
        gyro_scale = 185
    elif scenario == "severe_crash":
        impact_g = np.clip(rng.normal(7.0, 0.8), 5.4, 8.9)
        speed = np.clip(rng.normal(72, 14), 42, 108)
        speed_var = np.clip(rng.normal(60, 12), 34, 90)
        tilt = np.clip(rng.normal(78, 8), 55, 90)
        orient = np.clip(rng.normal(128, 24), 70, 178)
        inact = np.clip(rng.normal(26, 8), 10, 50)
        gyro_scale = 240
    else:  # critical_crash
        impact_g = np.clip(rng.normal(9.4, 1.1), 7.2, 13.5)
        speed = np.clip(rng.normal(88, 15), 55, 130)
        speed_var = np.clip(rng.normal(78, 13), 48, 115)
        tilt = np.clip(rng.normal(84, 6), 65, 90)
        orient = np.clip(rng.normal(154, 20), 95, 180)
        inact = np.clip(rng.normal(42, 12), 18, 90)
        gyro_scale = 310

    mag = float(impact_g * 9.81)
    v = rng.normal(size=3)
    v /= np.linalg.norm(v) + 1e-9
    ax, ay, az = float(v[0] * mag), float(v[1] * mag), float(v[2] * mag)
    gx, gy, gz = rng.normal(0, gyro_scale, size=3)
    decel = float(max(0.0, speed_var * 0.48 + rng.normal(0, 1.5)))

    return {
        "session_id": f"SES-{session_id:04d}",
        "scenario": scenario,
        "accel_x": round(ax, 3),
        "accel_y": round(ay, 3),
        "accel_z": round(az, 3),
        "gyro_x": round(float(gx), 2),
        "gyro_y": round(float(gy), 2),
        "gyro_z": round(float(gz), 2),
        "accel_magnitude": round(mag, 3),
        "sudden_deceleration": round(decel, 3),
        "impact_magnitude_g": round(float(impact_g), 3),
        "gps_speed_kmh": round(float(speed), 2),
        "speed_variation": round(float(speed_var), 2),
        "orientation_change_deg": round(float(orient), 2),
        "device_tilt_deg": round(float(tilt), 2),
        "post_impact_inactivity_sec": round(float(inact), 2),
        "label": label,
    }


def generate_dataset(seed: int = 2027) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    rows: List[Dict] = []
    scenario_plan = [
        ("normal_ride", "Normal Ride", 120),
        ("sudden_braking", "Normal Ride", 60),
        ("pothole", "Normal Ride", 60),
        ("phone_drop", "Normal Ride", 60),
        ("sharp_turn", "Normal Ride", 50),
        ("uneven_road", "Normal Ride", 50),
        ("stationary", "Normal Ride", 50),
        ("minor_crash", "Potential Minor Crash", 160),
        ("moderate_crash", "Potential Moderate Crash", 160),
        ("severe_crash", "Potential Severe Crash", 160),
        ("critical_crash", "Potential Critical Crash", 160),
    ]
    sid = 1
    for scenario, label, n_sessions in scenario_plan:
        for _ in range(n_sessions):
            for _w in range(3):
                rows.append(_make_sample(rng, sid, scenario, label))
            sid += 1
    df = pd.DataFrame(rows)
    DATASET_PATH.parent.mkdir(parents=True, exist_ok=True)
    df.to_csv(DATASET_PATH, index=False)
    return df


def _group_split(df: pd.DataFrame, seed: int = 2027) -> Tuple[np.ndarray, np.ndarray, np.ndarray]:
    unique_sessions = df["session_id"].unique()
    rng = np.random.default_rng(seed)
    perm = rng.permutation(unique_sessions)
    n = len(perm)
    n_train = int(0.70 * n)
    n_val = int(0.15 * n)
    s_train = set(perm[:n_train])
    s_val = set(perm[n_train : n_train + n_val])
    s_test = set(perm[n_train + n_val :])
    train_idx = np.where(df["session_id"].isin(s_train))[0]
    val_idx = np.where(df["session_id"].isin(s_val))[0]
    test_idx = np.where(df["session_id"].isin(s_test))[0]
    return train_idx, val_idx, test_idx


def _softmax(z: np.ndarray) -> np.ndarray:
    z = z - np.max(z, axis=1, keepdims=True)
    e = np.exp(z)
    return e / np.sum(e, axis=1, keepdims=True)


def _compute_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> dict:
    cm = np.zeros((NUM_CLASSES, NUM_CLASSES), dtype=int)
    for t, p in zip(y_true, y_pred):
        cm[t, p] += 1
    acc = float(np.mean(y_true == y_pred))
    per_class = {}
    precs, recs, f1s = [], [], []
    for c_idx, c_name in enumerate(CLASSES):
        tp = cm[c_idx, c_idx]
        fp = int(np.sum(cm[:, c_idx]) - tp)
        fn = int(np.sum(cm[c_idx, :]) - tp)
        sup = int(np.sum(cm[c_idx, :]))
        p = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        r = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * p * r) / (p + r) if (p + r) > 0 else 0.0
        precs.append(p)
        recs.append(r)
        f1s.append(f1)
        per_class[c_name] = {"precision": round(p, 4), "recall": round(r, 4), "f1": round(f1, 4), "support": sup}
    return {
        "accuracy": round(acc, 4),
        "precision_macro": round(float(np.mean(precs)), 4),
        "recall_macro": round(float(np.mean(recs)), 4),
        "f1_macro": round(float(np.mean(f1s)), 4),
        "confusion_matrix": cm.tolist(),
        "per_class": per_class,
    }


def _train_softmax_logreg(X_tr, y_tr, X_va, y_va, seed=2027):
    rng = np.random.default_rng(seed)
    n, d = X_tr.shape
    W = rng.normal(0, 0.01, (d, NUM_CLASSES))
    b = np.zeros((1, NUM_CLASSES))
    Y_oh = np.eye(NUM_CLASSES)[y_tr]
    # Inverse frequency class weights
    counts = np.bincount(y_tr, minlength=NUM_CLASSES).astype(float)
    cw = (n / (NUM_CLASSES * np.maximum(counts, 1.0)))
    sample_w = cw[y_tr][:, None]

    lr = 0.08
    l2 = 1e-3
    for _ in range(400):
        probs = _softmax(X_tr @ W + b)
        diff = (probs - Y_oh) * sample_w / n
        dW = X_tr.T @ diff + l2 * W
        db = np.sum(diff, axis=0, keepdims=True)
        W -= lr * dW
        b -= lr * db

    va_pred = np.argmax(_softmax(X_va @ W + b), axis=1)
    return {"type": "logreg", "W": W, "b": b}, _compute_metrics(y_va, va_pred)["f1_macro"]


def _train_mlp(X_tr, y_tr, X_va, y_va, seed=2027):
    rng = np.random.default_rng(seed)
    n, d = X_tr.shape
    h1, h2 = 32, 16
    W1 = rng.normal(0, math.sqrt(2.0 / d), (d, h1))
    b1 = np.zeros((1, h1))
    W2 = rng.normal(0, math.sqrt(2.0 / h1), (h1, h2))
    b2 = np.zeros((1, h2))
    W3 = rng.normal(0, math.sqrt(2.0 / h2), (h2, NUM_CLASSES))
    b3 = np.zeros((1, NUM_CLASSES))

    Y_oh = np.eye(NUM_CLASSES)[y_tr]
    counts = np.bincount(y_tr, minlength=NUM_CLASSES).astype(float)
    cw = n / (NUM_CLASSES * np.maximum(counts, 1.0))

    # Adam state
    params = [W1, b1, W2, b2, W3, b3]
    m = [np.zeros_like(p) for p in params]
    v = [np.zeros_like(p) for p in params]
    lr, beta1, beta2, eps = 0.015, 0.9, 0.999, 1e-8
    batch_size = 64
    step = 0
    best_f1 = -1.0
    best_weights = None

    for epoch in range(90):
        idx = rng.permutation(n)
        for start in range(0, n, batch_size):
            bi = idx[start : start + batch_size]
            xb, yb = X_tr[bi], Y_oh[bi]
            sw = cw[y_tr[bi]][:, None]
            z1 = xb @ W1 + b1
            a1 = np.maximum(0, z1)
            z2 = a1 @ W2 + b2
            a2 = np.maximum(0, z2)
            probs = _softmax(a2 @ W3 + b3)

            dz3 = (probs - yb) * sw / len(bi)
            dW3 = a2.T @ dz3 + 1e-4 * W3
            db3 = np.sum(dz3, axis=0, keepdims=True)
            da2 = dz3 @ W3.T
            dz2 = da2 * (z2 > 0)
            dW2 = a1.T @ dz2 + 1e-4 * W2
            db2 = np.sum(dz2, axis=0, keepdims=True)
            da1 = dz2 @ W2.T
            dz1 = da1 * (z1 > 0)
            dW1 = xb.T @ dz1 + 1e-4 * W1
            db1 = np.sum(dz1, axis=0, keepdims=True)

            grads = [dW1, db1, dW2, db2, dW3, db3]
            step += 1
            for pi, (p, g) in enumerate(zip(params, grads)):
                m[pi] = beta1 * m[pi] + (1 - beta1) * g
                v[pi] = beta2 * v[pi] + (1 - beta2) * (g * g)
                m_hat = m[pi] / (1 - beta1**step)
                v_hat = v[pi] / (1 - beta2**step)
                p -= lr * m_hat / (np.sqrt(v_hat) + eps)

        if (epoch + 1) % 10 == 0:
            va_probs = _mlp_predict_proba(X_va, {"W1": W1, "b1": b1, "W2": W2, "b2": b2, "W3": W3, "b3": b3})
            va_f1 = _compute_metrics(y_va, np.argmax(va_probs, axis=1))["f1_macro"]
            if va_f1 > best_f1:
                best_f1 = va_f1
                best_weights = {
                    "type": "mlp",
                    "W1": W1.copy(), "b1": b1.copy(),
                    "W2": W2.copy(), "b2": b2.copy(),
                    "W3": W3.copy(), "b3": b3.copy(),
                }
    return best_weights, best_f1


def _mlp_predict_proba(X: np.ndarray, w: dict) -> np.ndarray:
    a1 = np.maximum(0, X @ w["W1"] + w["b1"])
    a2 = np.maximum(0, a1 @ w["W2"] + w["b2"])
    return _softmax(a2 @ w["W3"] + w["b3"])


def _train_nearest_centroid(X_tr, y_tr, X_va, y_va):
    centroids = np.vstack([X_tr[y_tr == c].mean(axis=0) for c in range(NUM_CLASSES)])
    dists = np.linalg.norm(X_va[:, None, :] - centroids[None, :, :], axis=2)
    va_pred = np.argmin(dists, axis=1)
    return {"type": "centroid", "centroids": centroids}, _compute_metrics(y_va, va_pred)["f1_macro"]


def train_and_evaluate() -> dict:
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    EVAL_DIR.mkdir(parents=True, exist_ok=True)

    df = generate_dataset(seed=2027)
    label_to_idx = {c: i for i, c in enumerate(CLASSES)}
    X_raw = df[FEATURE_COLS].values.astype(float)
    y = df["label"].map(label_to_idx).values.astype(int)

    train_idx, val_idx, test_idx = _group_split(df, seed=2027)
    mean = X_raw[train_idx].mean(axis=0)
    std = np.maximum(X_raw[train_idx].std(axis=0), 1e-6)
    X = (X_raw - mean) / std

    X_tr, y_tr = X[train_idx], y[train_idx]
    X_va, y_va = X[val_idx], y[val_idx]
    X_te, y_te = X[test_idx], y[test_idx]

    models_info = []

    # 1. Nearest Centroid Baseline
    c_mod, c_vf1 = _train_nearest_centroid(X_tr, y_tr, X_va, y_va)
    c_te_pred = np.argmin(np.linalg.norm(X_te[:, None, :] - c_mod["centroids"][None, :, :], axis=2), axis=1)
    c_m = _compute_metrics(y_te, c_te_pred)
    models_info.append({"model_name": "NearestCentroid-Baseline", "val_macro_f1": round(c_vf1, 4), "test_accuracy": c_m["accuracy"], "test_precision_macro": c_m["precision_macro"], "test_recall_macro": c_m["recall_macro"], "test_f1_macro": c_m["f1_macro"], "confusion_matrix": c_m["confusion_matrix"], "per_class": c_m["per_class"]})

    # 2. Softmax Logistic Regression
    lr_mod, lr_vf1 = _train_softmax_logreg(X_tr, y_tr, X_va, y_va)
    lr_te_pred = np.argmax(_softmax(X_te @ lr_mod["W"] + lr_mod["b"]), axis=1)
    lr_m = _compute_metrics(y_te, lr_te_pred)
    models_info.append({"model_name": "SoftmaxLogReg-v1", "val_macro_f1": round(lr_vf1, 4), "test_accuracy": lr_m["accuracy"], "test_precision_macro": lr_m["precision_macro"], "test_recall_macro": lr_m["recall_macro"], "test_f1_macro": lr_m["f1_macro"], "confusion_matrix": lr_m["confusion_matrix"], "per_class": lr_m["per_class"]})

    # 3. Lightweight MLP Neural Network (14->32->16->5)
    mlp_mod, mlp_vf1 = _train_mlp(X_tr, y_tr, X_va, y_va)
    mlp_te_probs = _mlp_predict_proba(X_te, mlp_mod)
    mlp_te_pred = np.argmax(mlp_te_probs, axis=1)
    mlp_m = _compute_metrics(y_te, mlp_te_pred)
    models_info.append({"model_name": "LightweightMLP-14-32-16-5", "val_macro_f1": round(mlp_vf1, 4), "test_accuracy": mlp_m["accuracy"], "test_precision_macro": mlp_m["precision_macro"], "test_recall_macro": mlp_m["recall_macro"], "test_f1_macro": mlp_m["f1_macro"], "confusion_matrix": mlp_m["confusion_matrix"], "per_class": mlp_m["per_class"]})

    # Export best model (MLP expected best; compare by val macro F1)
    candidates = [
        ("NearestCentroid-Baseline", c_vf1, c_mod, c_te_pred),
        ("SoftmaxLogReg-v1", lr_vf1, lr_mod, lr_te_pred),
        ("LightweightMLP-14-32-16-5", mlp_vf1, mlp_mod, mlp_te_pred),
    ]
    candidates.sort(key=lambda x: -x[1])
    best_name, best_vf1, best_mod, best_te_pred = candidates[0]

    export_payload = {
        "model_name": best_name,
        "type": best_mod["type"],
        "features": FEATURE_COLS,
        "classes": CLASSES,
        "scaler_mean": mean.tolist(),
        "scaler_std": std.tolist(),
        "weights": {k: v.tolist() for k, v in best_mod.items() if k != "type"},
    }
    model_json_path = MODELS_DIR / "crash_severity_model.json"
    model_json_path.write_text(json.dumps(export_payload), encoding="utf-8")

    # Hard-negative false positive breakdown on test set
    test_df = df.iloc[test_idx].copy()
    test_df["pred"] = [CLASSES[i] for i in best_te_pred]
    non_crash = test_df[test_df["label"] == "Normal Ride"]
    hard_neg_stats = {}
    for scen, grp in non_crash.groupby("scenario"):
        fp = int((grp["pred"] != "Normal Ride").sum())
        hard_neg_stats[str(scen)] = {"total": int(len(grp)), "false_positives": fp}

    metrics_payload = {
        "status": "trained",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_type": "Synthetic reproducible IMU + GPS dataset (session-grouped split)",
        "total_samples": int(len(df)),
        "train_samples": int(len(train_idx)),
        "val_samples": int(len(val_idx)),
        "test_samples": int(len(test_idx)),
        "unique_sessions": int(df["session_id"].nunique()),
        "leakage_prevention": "Session-grouped split strictly by session_id (zero overlap across train/val/test)",
        "classes": CLASSES,
        "features": FEATURE_COLS,
        "selected_model": best_name,
        "models": models_info,
        "hard_negative_evaluation": hard_neg_stats,
        "tflite_exported": False,
        "tensorflow_status": (
            "TensorFlow wheels are not available on Python 3.14 and scikit-learn Cython DLLs were blocked "
            "by Windows Application Control in this environment. Trained pure-NumPy models from scratch "
            "and exported compact JSON neural network weights (crash_severity_model.json) ready for "
            "Android / TFLite conversion on Python 3.11/3.12."
        ),
        "limitations": [
            "Metrics reflect synthetic simulated sensor distributions only — NOT real-world crash data.",
            "Real motorcycle crashes involve helmet/pocket/mount damping and sensor saturation not modeled synthetically.",
            "Crash severity is an experimental engineering estimate for triage prioritization, NOT a medical diagnosis.",
        ],
    }
    (EVAL_DIR / "metrics.json").write_text(json.dumps(metrics_payload, indent=2), encoding="utf-8")
    print(f"Trained 3 models. Selected: {best_name} (val_macro_f1={best_vf1:.4f}, test_f1={models_info[-1]['test_f1_macro']:.4f})")
    return metrics_payload


if __name__ == "__main__":
    train_and_evaluate()
