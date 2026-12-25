"""ML Crash Severity Inference Service (pure NumPy JSON model — zero blocked DLLs)."""
from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict

import numpy as np

ROOT_DIR = Path(__file__).resolve().parents[3]
ML_DIR = ROOT_DIR / "machine-learning"
MODEL_PATH = ML_DIR / "models" / "crash_severity_model.json"
METRICS_PATH = ML_DIR / "evaluation" / "metrics.json"

FEATURE_ORDER = [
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

CLASS_TO_SEVERITY = {
    "Normal Ride": "None",
    "Potential Minor Crash": "Minor",
    "Potential Moderate Crash": "Moderate",
    "Potential Severe Crash": "Severe",
    "Potential Critical Crash": "Critical",
}


def _softmax(z: np.ndarray) -> np.ndarray:
    z = z - np.max(z)
    e = np.exp(z)
    return e / np.sum(e)


class CrashMLService:
    def __init__(self) -> None:
        self._bundle: dict | None = None
        self._model_name = "RuleFallback-v1"
        self._loaded = False
        self._try_load()

    def _try_load(self) -> None:
        if MODEL_PATH.exists():
            try:
                bundle = json.loads(MODEL_PATH.read_text(encoding="utf-8"))
                self._bundle = bundle
                self._model_name = bundle.get("model_name", "LightweightMLP-14-32-16-5")
                self._loaded = True
            except Exception:
                self._loaded = False

    def _build_features(self, data: Dict[str, Any]) -> np.ndarray:
        ax = float(data.get("accel_x", 0.0))
        ay = float(data.get("accel_y", 0.0))
        az = float(data.get("accel_z", 9.81))
        gx = float(data.get("gyro_x", 0.0))
        gy = float(data.get("gyro_y", 0.0))
        gz = float(data.get("gyro_z", 0.0))
        impact_g_in = data.get("impact_magnitude_g")
        mag_in = data.get("accel_magnitude")
        if impact_g_in is not None and mag_in is None:
            impact_g = float(impact_g_in)
            mag = impact_g * 9.81
        else:
            mag = float(mag_in if mag_in is not None else math.sqrt(ax * ax + ay * ay + az * az))
            impact_g = float(impact_g_in if impact_g_in is not None else mag / 9.81)
        decel = float(data.get("sudden_deceleration", 0.0))
        speed = float(data.get("gps_speed_kmh", 0.0))
        speed_var = float(data.get("speed_variation", 0.0))
        orient = float(data.get("orientation_change_deg", 0.0))
        tilt = float(data.get("device_tilt_deg", 0.0))
        inactivity = float(data.get("post_impact_inactivity_sec", 0.0))
        return np.array(
            [ax, ay, az, gx, gy, gz, mag, decel, impact_g, speed, speed_var, orient, tilt, inactivity],
            dtype=float,
        )

    def predict(self, data: Dict[str, Any]) -> Dict[str, Any]:
        if not self._loaded:
            self._try_load()

        x = self._build_features(data)
        impact_g = float(x[8])
        tilt = float(x[12])
        inactivity = float(x[13])
        speed = float(x[9])

        if self._loaded and self._bundle is not None:
            mean = np.array(self._bundle["scaler_mean"], dtype=float)
            std = np.array(self._bundle["scaler_std"], dtype=float)
            xn = (x - mean) / std
            w = self._bundle["weights"]
            mtype = self._bundle["type"]

            if mtype == "mlp":
                a1 = np.maximum(0.0, xn @ np.array(w["W1"]) + np.array(w["b1"])[0])
                a2 = np.maximum(0.0, a1 @ np.array(w["W2"]) + np.array(w["b2"])[0])
                p_arr = _softmax(a2 @ np.array(w["W3"]) + np.array(w["b3"])[0])
            elif mtype == "logreg":
                p_arr = _softmax(xn @ np.array(w["W"]) + np.array(w["b"])[0])
            else:
                cents = np.array(w["centroids"])
                dists = np.linalg.norm(xn[None, :] - cents, axis=1)
                p_arr = _softmax(-dists)

            idx = int(np.argmax(p_arr))
            predicted_class = CLASSES[idx]
            confidence = round(float(p_arr[idx]), 4)
            probs = {c: round(float(p_arr[i]), 4) for i, c in enumerate(CLASSES)}
            model_used = self._model_name
            source = "trained_numpy_model"
        else:
            if impact_g < 2.2 or (impact_g < 3.2 and inactivity < 1.5 and tilt < 35):
                predicted_class = "Normal Ride"
                confidence = 0.88
            elif impact_g < 3.8:
                predicted_class = "Potential Minor Crash"
                confidence = 0.76
            elif impact_g < 5.5:
                predicted_class = "Potential Moderate Crash"
                confidence = 0.81
            elif impact_g < 7.8:
                predicted_class = "Potential Severe Crash"
                confidence = 0.85
            else:
                predicted_class = "Potential Critical Crash"
                confidence = 0.90
            probs = {c: (confidence if c == predicted_class else round((1 - confidence) / 4, 4)) for c in CLASSES}
            model_used = self._model_name
            source = "heuristic_fallback"

        severity = CLASS_TO_SEVERITY.get(predicted_class, "None")
        return {
            "predicted_class": predicted_class,
            "estimated_severity": severity,
            "confidence": confidence,
            "class_probabilities": probs,
            "trigger_confirmation": predicted_class != "Normal Ride",
            "model_name": model_used,
            "inference_source": source,
            "experimental_disclaimer": (
                "Experimental sensor-based estimate trained on synthetic data. "
                "Not a validated medical diagnostic system."
            ),
            "input_summary": {
                "impact_magnitude_g": round(impact_g, 2),
                "device_tilt_deg": round(tilt, 1),
                "post_impact_inactivity_sec": round(inactivity, 1),
                "gps_speed_kmh": round(speed, 1),
            },
        }

    def get_metrics(self) -> Dict[str, Any]:
        if METRICS_PATH.exists():
            try:
                return json.loads(METRICS_PATH.read_text(encoding="utf-8"))
            except Exception as exc:
                return {"status": "error", "message": f"Failed to read metrics.json: {exc}"}
        return {"status": "not_trained", "models": []}

    def get_info(self) -> Dict[str, Any]:
        metrics = self.get_metrics()
        return {
            "model_loaded": self._loaded,
            "active_model": self._model_name,
            "model_path": MODEL_PATH.name,
            "classes": CLASSES,
            "features": FEATURE_ORDER,
            "metrics_available": METRICS_PATH.exists(),
            "tflite_available": (ML_DIR / "models" / "crash_severity.tflite").exists(),
            "dataset_type": metrics.get("dataset_type", "Synthetic reproducible dataset"),
            "disclaimer": (
                "Experimental research prototype model. Metrics reflect synthetic "
                "evaluation only and must not be represented as real-world crash accuracy."
            ),
        }


ml_service = CrashMLService()
