"""Standalone ML inference helper for ResQ-Nova."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.services.ml_service import ml_service


def main():
    sample = {
        "accel_x": 42.1,
        "accel_y": -28.4,
        "accel_z": 14.0,
        "gyro_x": 165.0,
        "gyro_y": -210.0,
        "gyro_z": 95.0,
        "impact_magnitude_g": 7.8,
        "sudden_deceleration": 32.0,
        "gps_speed_kmh": 76.0,
        "speed_variation": 58.0,
        "orientation_change_deg": 132.0,
        "device_tilt_deg": 81.5,
        "post_impact_inactivity_sec": 26.0,
    }
    print(json.dumps(ml_service.predict(sample), indent=2))


if __name__ == "__main__":
    main()
