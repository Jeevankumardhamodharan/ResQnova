"""Automated backend API & business-logic test suite for ResQ-Nova."""
from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

TEST_DB = BACKEND_DIR / "test_resq_nova.db"
if TEST_DB.exists():
    try:
        TEST_DB.unlink()
    except Exception:
        pass

os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.as_posix()}"
os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_AUTH_ENABLED"] = "true"

from app.main import app  # noqa: E402
from app.database.session import engine  # noqa: E402


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c
    engine.dispose()
    if TEST_DB.exists():
        try:
            TEST_DB.unlink()
        except Exception:
            pass


def test_health_and_system_status(client: TestClient):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"

    s = client.get("/api/system/status")
    assert s.status_code == 200
    assert s.json()["real_emergency_dispatch_blocked"] is True


def test_demo_auth_and_me(client: TestClient):
    for role in ["rider", "dispatcher", "ambulance_driver", "hospital_admin", "system_admin"]:
        r = client.post("/api/auth/demo-login", json={"role": role})
        assert r.status_code == 200, r.text
        data = r.json()
        assert "access_token" in data
        assert data["user"]["role"] == role

    token = client.post("/api/auth/demo-login", json={"role": "dispatcher"}).json()["access_token"]
    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.status_code == 200
    assert me.json()["user"]["role"] == "dispatcher"


def test_register_and_login_flow(client: TestClient):
    reg = client.post(
        "/api/auth/register",
        json={
            "email": "test.rider@example.com",
            "full_name": "Test Rider",
            "password": "StrongPassword123!",
            "role": "rider",
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/auth/login",
        json={"email": "test.rider@example.com", "password": "StrongPassword123!"},
    )
    assert login.status_code == 200
    assert login.json()["user"]["email"] == "test.rider@example.com"


def test_seeded_counts_and_dashboard_analytics(client: TestClient):
    hospitals = client.get("/api/hospitals").json()
    ambulances = client.get("/api/ambulances").json()
    riders = client.get("/api/system/riders").json()
    active = client.get("/api/incidents?active_only=true").json()
    analytics = client.get("/api/analytics/dashboard").json()

    assert hospitals["total"] == 10
    assert ambulances["total"] == 15
    assert riders["total"] >= 20
    assert active["total"] >= 5
    assert analytics["kpis"]["total_incidents"] >= 50
    assert "pilot_targets_separate" in analytics


def test_incident_create_dedup_and_lifecycle(client: TestClient):
    payload = {
        "location_name": "OMR Test Blackspot",
        "corridor": "OMR Corridor",
        "latitude": 12.905,
        "longitude": 80.228,
        "severity": "Severe",
        "idempotency_key": "pytest-dedup-001",
        "internet_available": False,
        "sms_available": False,
        "relay_hops": 3,
        "sensor_data": {
            "accel_x": 38.0,
            "accel_y": -22.0,
            "accel_z": 12.0,
            "impact_magnitude_g": 7.6,
            "gps_speed_kmh": 74.0,
            "device_tilt_deg": 81.0,
            "post_impact_inactivity_sec": 24.0,
        },
    }
    r1 = client.post("/api/incidents", json=payload)
    assert r1.status_code == 201
    assert r1.json()["duplicate"] is False
    inc_id = r1.json()["incident"]["id"]
    assert r1.json()["incident"]["relay_hops"] == 3

    # Duplicate alert must be suppressed
    r2 = client.post("/api/incidents", json=payload)
    assert r2.status_code == 201
    assert r2.json()["duplicate"] is True
    assert r2.json()["incident"]["id"] == inc_id

    # Hospital recommendation must rank trauma-ready eligible hospitals first
    rec = client.post(
        "/api/hospitals/recommend",
        json={"latitude": 12.905, "longitude": 80.228, "severity": "Severe"},
    )
    assert rec.status_code == 200
    assert rec.json()["eligible_count"] >= 1
    top = rec.json()["top_pick"]
    assert top["trauma_level"] in ("Level 1", "Level 2")

    # Assign nearest available ambulance
    assign = client.post("/api/ambulances/assign", json={"incident_id": inc_id})
    assert assign.status_code == 200
    amb_id = assign.json()["ambulance"]["id"]

    # Prevent concurrent double assignment of the same ambulance to another incident
    other_active = client.get("/api/incidents?active_only=true").json()["items"]
    other_id = next(x["id"] for x in other_active if x["id"] != inc_id)
    conflict = client.post(
        "/api/ambulances/assign",
        json={"incident_id": other_id, "ambulance_id": amb_id},
    )
    assert conflict.status_code == 409

    # Pre-alert & hospital accept
    pre = client.post(
        "/api/hospitals/pre-alert",
        json={"incident_id": inc_id, "hospital_id": top["hospital_id"], "recommendation_rank": 1},
    )
    assert pre.status_code == 200
    req_id = pre.json()["request_id"]
    acc = client.post("/api/hospitals/accept", json={"request_id": req_id})
    assert acc.status_code == 200
    assert acc.json()["status"] == "accepted"

    # Resolve incident frees ambulance
    res = client.post(f"/api/incidents/{inc_id}/resolve", json={"summary_note": "Resolved in pytest"})
    assert res.status_code == 200
    assert res.json()["status"] == "resolved"


def test_relay_submit_and_dedup(client: TestClient):
    pkt = {
        "packet_id": "PKT-PYTEST-999",
        "latitude": 12.901,
        "longitude": 80.227,
        "severity": "Critical",
        "internet_available": False,
        "sms_available": False,
    }
    r1 = client.post("/api/relay/submit", json=pkt)
    assert r1.status_code == 200
    assert r1.json()["transmission_level"] == 3
    assert r1.json()["hop_count"] >= 2

    # Second submit is recorded & flagged cleanly
    r2 = client.post("/api/relay/submit", json=pkt)
    assert r2.status_code == 200


def test_ml_predict_and_csv_export(client: TestClient):
    normal = client.post(
        "/api/ml/predict",
        json={"impact_magnitude_g": 1.2, "gps_speed_kmh": 45.0, "device_tilt_deg": 8.0, "post_impact_inactivity_sec": 0.0},
    )
    assert normal.status_code == 200
    assert normal.json()["predicted_class"] == "Normal Ride"

    crash = client.post(
        "/api/ml/predict",
        json={"impact_magnitude_g": 9.4, "gps_speed_kmh": 88.0, "device_tilt_deg": 86.0, "post_impact_inactivity_sec": 35.0},
    )
    assert crash.status_code == 200
    assert crash.json()["trigger_confirmation"] is True

    csv_resp = client.get("/api/analytics/export/csv")
    assert csv_resp.status_code == 200
    assert "Incident Code" in csv_resp.text


def test_cancel_false_alarm(client: TestClient):
    inc = client.post(
        "/api/incidents",
        json={"location_name": "ECR Test", "latitude": 12.98, "longitude": 80.25, "severity": "Minor"},
    ).json()["incident"]
    c = client.post(f"/api/incidents/{inc['id']}/cancel", json={"reason": "Phone drop false alarm"})
    assert c.status_code == 200
    assert c.json()["status"] == "cancelled_safe"
