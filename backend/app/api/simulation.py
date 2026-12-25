"""Accident Simulation Centre state & orchestration routes."""
from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database.session import get_db
from app.models.entities import SimulationSession
from app.schemas.dto import SimulationUpdateRequest
from app.services.seed_service import seed_database
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/simulation", tags=["Simulation"])

SIMULATION_SCENARIOS = [
    {"id": "normal_ride", "name": "Normal motorcycle ride", "severity": "None", "impact_g": 1.3, "speed": 48, "inactivity": 0, "tilt": 8, "internet": True, "sms": True},
    {"id": "sudden_braking", "name": "Sudden braking", "severity": "None", "impact_g": 2.4, "speed": 55, "inactivity": 0, "tilt": 14, "internet": True, "sms": True},
    {"id": "pothole", "name": "Pothole impact", "severity": "None", "impact_g": 2.9, "speed": 40, "inactivity": 0, "tilt": 18, "internet": True, "sms": True},
    {"id": "phone_drop", "name": "Accidental phone drop", "severity": "None", "impact_g": 3.4, "speed": 0, "inactivity": 2, "tilt": 78, "internet": True, "sms": True},
    {"id": "minor_crash", "name": "Minor accident", "severity": "Minor", "impact_g": 3.6, "speed": 34, "inactivity": 6, "tilt": 54, "internet": True, "sms": True},
    {"id": "moderate_crash", "name": "Moderate accident", "severity": "Moderate", "impact_g": 5.2, "speed": 52, "inactivity": 14, "tilt": 68, "internet": True, "sms": True},
    {"id": "severe_highway", "name": "Severe highway collision", "severity": "Severe", "impact_g": 7.4, "speed": 78, "inactivity": 25, "tilt": 82, "internet": True, "sms": True},
    {"id": "critical_no_resp", "name": "Critical accident with no rider response", "severity": "Critical", "impact_g": 9.8, "speed": 94, "inactivity": 45, "tilt": 88, "internet": False, "sms": False},
    {"id": "no_internet", "name": "Accident without internet", "severity": "Severe", "impact_g": 6.9, "speed": 70, "inactivity": 22, "tilt": 79, "internet": False, "sms": True},
    {"id": "no_cellular", "name": "Accident without cellular connectivity", "severity": "Critical", "impact_g": 9.1, "speed": 88, "inactivity": 38, "tilt": 86, "internet": False, "sms": False},
    {"id": "duplicate_alert", "name": "Duplicate emergency alert", "severity": "Severe", "impact_g": 7.0, "speed": 72, "inactivity": 20, "tilt": 80, "internet": True, "sms": True},
    {"id": "hospital_unavailable", "name": "Hospital unavailable", "severity": "Severe", "impact_g": 7.2, "speed": 74, "inactivity": 26, "tilt": 81, "internet": True, "sms": True},
    {"id": "ambulance_unavailable", "name": "Ambulance unavailable", "severity": "Moderate", "impact_g": 5.4, "speed": 56, "inactivity": 16, "tilt": 70, "internet": True, "sms": True},
    {"id": "network_restore", "name": "Network restoration", "severity": "Severe", "impact_g": 6.8, "speed": 65, "inactivity": 24, "tilt": 77, "internet": True, "sms": True},
    {"id": "false_alarm", "name": "False alarm cancellation", "severity": "Minor", "impact_g": 3.5, "speed": 28, "inactivity": 3, "tilt": 48, "internet": True, "sms": True},
]


def _get_or_create_session(db: Session) -> SimulationSession:
    sess = db.query(SimulationSession).filter(SimulationSession.session_code == "SIM-DEMO-MAIN").first()
    if not sess:
        sess = SimulationSession(
            session_code="SIM-DEMO-MAIN",
            scenario_name="Severe highway collision without internet",
            status="idle",
            current_step=0,
            total_steps=20,
            playback_speed=1.0,
            internet_enabled=False,
            sms_enabled=False,
            nearby_devices_count=3,
            state_json={},
        )
        db.add(sess)
        db.commit()
        db.refresh(sess)
    return sess


def _serialize(sess: SimulationSession) -> dict:
    return {
        "id": sess.id,
        "session_code": sess.session_code,
        "scenario_name": sess.scenario_name,
        "status": sess.status,
        "current_step": sess.current_step,
        "total_steps": sess.total_steps,
        "playback_speed": sess.playback_speed,
        "internet_enabled": sess.internet_enabled,
        "sms_enabled": sess.sms_enabled,
        "nearby_devices_count": sess.nearby_devices_count,
        "incident_id": sess.incident_id,
        "state_json": sess.state_json or {},
        "started_at": sess.started_at.isoformat() if sess.started_at else None,
        "updated_at": sess.updated_at.isoformat() if sess.updated_at else None,
    }


@router.get("/scenarios")
def list_scenarios():
    return {"items": SIMULATION_SCENARIOS, "total": len(SIMULATION_SCENARIOS)}


@router.get("/status")
def get_status(db: Session = Depends(get_db)):
    return _serialize(_get_or_create_session(db))


@router.post("/start")
def start_simulation(payload: SimulationUpdateRequest, db: Session = Depends(get_db)):
    sess = _get_or_create_session(db)
    sess.status = "running"
    sess.started_at = datetime.now(timezone.utc)
    sess.current_step = payload.current_step if payload.current_step is not None else 1
    if payload.scenario_name:
        sess.scenario_name = payload.scenario_name
    if payload.playback_speed is not None:
        sess.playback_speed = payload.playback_speed
    if payload.internet_enabled is not None:
        sess.internet_enabled = payload.internet_enabled
    if payload.sms_enabled is not None:
        sess.sms_enabled = payload.sms_enabled
    db.commit()
    out = _serialize(sess)
    ws_manager.broadcast_sync("simulation_updated", out)
    return out


@router.patch("/update")
def update_simulation(payload: SimulationUpdateRequest, db: Session = Depends(get_db)):
    sess = _get_or_create_session(db)
    for k, v in payload.model_dump(exclude_none=True).items():
        setattr(sess, k, v)
    sess.updated_at = datetime.now(timezone.utc)
    db.commit()
    out = _serialize(sess)
    ws_manager.broadcast_sync("simulation_updated", out)
    return out


@router.post("/pause")
def pause_simulation(db: Session = Depends(get_db)):
    sess = _get_or_create_session(db)
    sess.status = "paused"
    db.commit()
    out = _serialize(sess)
    ws_manager.broadcast_sync("simulation_updated", out)
    return out


@router.post("/resume")
def resume_simulation(db: Session = Depends(get_db)):
    sess = _get_or_create_session(db)
    sess.status = "running"
    db.commit()
    out = _serialize(sess)
    ws_manager.broadcast_sync("simulation_updated", out)
    return out


@router.post("/reset")
def reset_simulation(db: Session = Depends(get_db)):
    sess = _get_or_create_session(db)
    sess.status = "idle"
    sess.current_step = 0
    sess.incident_id = None
    sess.state_json = {}
    db.commit()
    out = _serialize(sess)
    ws_manager.broadcast_sync("simulation_updated", out)
    return out


@router.post("/reset-demo-data")
def reset_demo_data(db: Session = Depends(get_db)):
    counts = seed_database(db, force_reset_demo=True)
    ws_manager.broadcast_sync("demo_data_reset", counts)
    return {"status": "ok", "message": "Demonstration data reset safely.", "seeded": counts}
