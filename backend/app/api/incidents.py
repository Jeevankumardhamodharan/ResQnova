"""Incidents lifecycle API routes (create w/ dedup, list, detail, status, cancel, resolve, timeline)."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user_optional
from app.core.security import encrypt_relay_payload, sign_emergency_payload
from app.database.session import get_db
from app.messaging.mqtt_adapter import mqtt_adapter
from app.models.entities import (
    Ambulance,
    AmbulanceAssignment,
    EmergencyAlert,
    Hospital,
    HospitalRequest,
    Incident,
    RelayEvent,
    SensorSummary,
    User,
)
from app.schemas.dto import (
    IncidentCancelRequest,
    IncidentCreateRequest,
    IncidentResolveRequest,
    IncidentStatusUpdateRequest,
)
from app.services.audit_service import add_incident_history, push_notification, record_audit
from app.services.ml_service import ml_service
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/incidents", tags=["Incidents"])

ACTIVE_STATUSES = {
    "detected",
    "awaiting_confirmation",
    "alerted",
    "dispatched",
    "en_route",
    "at_scene",
    "patient_picked_up",
    "en_route_hospital",
    "arrived_hospital",
}


def serialize_incident(inc: Incident, db: Session, include_details: bool = False) -> dict:
    amb = db.query(Ambulance).filter(Ambulance.id == inc.assigned_ambulance_id).first() if inc.assigned_ambulance_id else None
    hosp = db.query(Hospital).filter(Hospital.id == inc.selected_hospital_id).first() if inc.selected_hospital_id else None
    latest_assign = (
        db.query(AmbulanceAssignment)
        .filter(AmbulanceAssignment.incident_id == inc.id)
        .order_by(AmbulanceAssignment.assigned_at.desc())
        .first()
    )

    dispatch_sec = None
    if inc.detected_at and inc.dispatched_at:
        d1 = inc.detected_at if inc.detected_at.tzinfo else inc.detected_at.replace(tzinfo=timezone.utc)
        d2 = inc.dispatched_at if inc.dispatched_at.tzinfo else inc.dispatched_at.replace(tzinfo=timezone.utc)
        dispatch_sec = max(0, int((d2 - d1).total_seconds()))

    data = {
        "id": inc.id,
        "incident_code": inc.incident_code,
        "title": inc.title,
        "description": inc.description,
        "location_name": inc.location_name,
        "corridor": inc.corridor,
        "latitude": inc.latitude,
        "longitude": inc.longitude,
        "severity": inc.severity,
        "severity_score": inc.severity_score,
        "status": inc.status,
        "is_active": inc.status in ACTIVE_STATUSES,
        "alert_source": inc.alert_source,
        "transmission_method": inc.transmission_method,
        "relay_hops": inc.relay_hops,
        "assigned_ambulance_id": inc.assigned_ambulance_id,
        "assigned_ambulance": {
            "id": amb.id,
            "vehicle_code": amb.vehicle_code,
            "ambulance_type": amb.ambulance_type,
            "driver_name": amb.driver_name,
            "status": amb.status,
            "latitude": amb.latitude,
            "longitude": amb.longitude,
        } if amb else None,
        "eta_minutes": latest_assign.eta_minutes if latest_assign else None,
        "route_coords": latest_assign.route_coords if latest_assign else [],
        "selected_hospital_id": inc.selected_hospital_id,
        "selected_hospital": {
            "id": hosp.id,
            "hospital_code": hosp.hospital_code,
            "name": hosp.name,
            "trauma_level": hosp.trauma_level,
            "latitude": hosp.latitude,
            "longitude": hosp.longitude,
        } if hosp else None,
        "detected_at": inc.detected_at.isoformat() if inc.detected_at else None,
        "alert_generated_at": inc.alert_generated_at.isoformat() if inc.alert_generated_at else None,
        "dispatched_at": inc.dispatched_at.isoformat() if inc.dispatched_at else None,
        "hospital_accepted_at": inc.hospital_accepted_at.isoformat() if inc.hospital_accepted_at else None,
        "hospital_arrived_at": inc.hospital_arrived_at.isoformat() if inc.hospital_arrived_at else None,
        "resolved_at": inc.resolved_at.isoformat() if inc.resolved_at else None,
        "crash_to_dispatch_sec": dispatch_sec,
        "is_synthetic_timing": inc.is_synthetic_timing,
        "created_at": inc.created_at.isoformat() if inc.created_at else None,
    }

    if include_details:
        ss = inc.sensor_summary
        data["sensor_summary"] = {
            "accel_x": ss.accel_x,
            "accel_y": ss.accel_y,
            "accel_z": ss.accel_z,
            "accel_magnitude": ss.accel_magnitude,
            "gyro_x": ss.gyro_x,
            "gyro_y": ss.gyro_y,
            "gyro_z": ss.gyro_z,
            "impact_magnitude_g": ss.impact_magnitude_g,
            "sudden_deceleration": ss.sudden_deceleration,
            "gps_speed_kmh": ss.gps_speed_kmh,
            "speed_variation": ss.speed_variation,
            "orientation_change_deg": ss.orientation_change_deg,
            "device_tilt_deg": ss.device_tilt_deg,
            "post_impact_inactivity_sec": ss.post_impact_inactivity_sec,
            "ml_model_name": ss.ml_model_name,
            "ml_confidence": ss.ml_confidence,
            "predicted_class": ss.predicted_class,
            "is_experimental_estimate": ss.is_experimental_estimate,
        } if ss else None

        data["alerts"] = [
            {
                "id": a.id,
                "alert_code": a.alert_code,
                "packet_id": a.packet_id,
                "transmission_level": a.transmission_level,
                "channel": a.channel,
                "delivery_status": a.delivery_status,
                "hop_count": a.hop_count,
                "signature_verified": a.signature_verified,
                "signature_hmac": a.signature_hmac[:18] + "...",
                "family_notified_mock": a.family_notified_mock,
                "bystanders_notified_mock": a.bystanders_notified_mock,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in inc.alerts
        ]
        data["relay_events"] = [
            {
                "id": r.id,
                "packet_id": r.packet_id,
                "from_node": r.from_node,
                "to_node": r.to_node,
                "hop_number": r.hop_number,
                "transport": r.transport,
                "status": r.status,
                "latency_ms": r.latency_ms,
                "notes": r.notes,
                "is_simulated": r.is_simulated,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in sorted(inc.relay_events, key=lambda x: x.hop_number)
        ]
        data["timeline"] = [
            {
                "id": h.id,
                "from_status": h.from_status,
                "to_status": h.to_status,
                "actor_name": h.actor_name,
                "note": h.note,
                "created_at": h.created_at.isoformat() if h.created_at else None,
            }
            for h in sorted(inc.status_history, key=lambda x: x.created_at)
        ]
        hosp_reqs = db.query(HospitalRequest).filter(HospitalRequest.incident_id == inc.id).all()
        data["hospital_requests"] = [
            {
                "id": hr.id,
                "hospital_id": hr.hospital_id,
                "patient_ref": hr.patient_ref,
                "status": hr.status,
                "recommendation_rank": hr.recommendation_rank,
                "recommendation_reason": hr.recommendation_reason,
                "is_override": hr.is_override,
                "rejection_reason": hr.rejection_reason,
                "requested_at": hr.requested_at.isoformat() if hr.requested_at else None,
                "responded_at": hr.responded_at.isoformat() if hr.responded_at else None,
            }
            for hr in hosp_reqs
        ]
    return data


@router.get("")
def list_incidents(
    active_only: bool = False,
    severity: Optional[str] = None,
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
):
    q = db.query(Incident)
    if active_only:
        q = q.filter(Incident.status.in_(list(ACTIVE_STATUSES)))
    if severity and severity.lower() != "all":
        q = q.filter(Incident.severity == severity)
    if status_filter and status_filter.lower() != "all":
        q = q.filter(Incident.status == status_filter)
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(
            or_(
                Incident.incident_code.ilike(like),
                Incident.location_name.ilike(like),
                Incident.corridor.ilike(like),
                Incident.title.ilike(like),
            )
        )
    total = q.count()
    items = q.order_by(Incident.created_at.desc()).offset(offset).limit(limit).all()
    return {
        "items": [serialize_incident(inc, db) for inc in items],
        "total": total,
        "limit": limit,
        "offset": offset,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_incident(
    payload: IncidentCreateRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    # Duplicate / idempotency protection
    if payload.idempotency_key:
        existing = (
            db.query(Incident)
            .filter(Incident.idempotency_key == payload.idempotency_key)
            .first()
        )
        if existing:
            return {
                "duplicate": True,
                "message": "Duplicate alert suppressed by idempotency key.",
                "incident": serialize_incident(existing, db, include_details=True),
            }

    now = datetime.now(timezone.utc)
    ml_result = None
    if payload.sensor_data:
        ml_result = ml_service.predict(payload.sensor_data.model_dump(exclude_none=True))

    severity = payload.severity or (ml_result["estimated_severity"] if ml_result else "Severe")
    if severity not in ("Minor", "Moderate", "Severe", "Critical"):
        severity = "Severe"

    score_map = {"Minor": 0.30, "Moderate": 0.57, "Severe": 0.80, "Critical": 0.94}
    code = f"INC-2027-{uuid.uuid4().hex[:4].upper()}"

    if not payload.internet_available and not payload.sms_available:
        channel = "Offline Nearby Relay (Simulated)"
        level = 3
        hops = max(1, payload.relay_hops or 3)
    elif not payload.internet_available and payload.sms_available:
        channel = "SMS Fallback (Simulated)"
        level = 2
        hops = 0
    else:
        channel = payload.transmission_method or "Internet (FastAPI/MQTT)"
        level = 1
        hops = payload.relay_hops

    inc = Incident(
        incident_code=code,
        idempotency_key=payload.idempotency_key or f"idem-{uuid.uuid4().hex[:12]}",
        title=payload.title or f"{severity} crash alert — {payload.location_name}",
        description=payload.description or "Emergency alert generated via ResQ-Nova prototype.",
        location_name=payload.location_name,
        corridor=payload.corridor,
        latitude=payload.latitude,
        longitude=payload.longitude,
        severity=severity,
        severity_score=score_map[severity],
        status="alerted",
        alert_source=payload.alert_source,
        transmission_method=channel,
        relay_hops=hops,
        detected_at=now,
        alert_generated_at=now,
        is_synthetic_timing=True,
        is_demo=True,
    )
    db.add(inc)
    db.flush()

    if payload.sensor_data:
        sd = payload.sensor_data
        mag = sd.accel_magnitude or (sd.accel_x**2 + sd.accel_y**2 + sd.accel_z**2) ** 0.5
        db.add(
            SensorSummary(
                incident_id=inc.id,
                accel_x=sd.accel_x,
                accel_y=sd.accel_y,
                accel_z=sd.accel_z,
                accel_magnitude=round(mag, 2),
                gyro_x=sd.gyro_x,
                gyro_y=sd.gyro_y,
                gyro_z=sd.gyro_z,
                impact_magnitude_g=round(sd.impact_magnitude_g or (mag / 9.81), 2),
                sudden_deceleration=sd.sudden_deceleration,
                gps_speed_kmh=sd.gps_speed_kmh,
                speed_variation=sd.speed_variation,
                orientation_change_deg=sd.orientation_change_deg,
                device_tilt_deg=sd.device_tilt_deg,
                post_impact_inactivity_sec=sd.post_impact_inactivity_sec,
                ml_model_name=ml_result["model_name"] if ml_result else "Manual SOS",
                ml_confidence=ml_result["confidence"] if ml_result else 1.0,
                predicted_class=ml_result["predicted_class"] if ml_result else f"Potential {severity} Crash",
                is_experimental_estimate=True,
            )
        )

    pkt_id = f"PKT-{code}"
    alert_payload = {
        "incident_code": code,
        "lat": inc.latitude,
        "lng": inc.longitude,
        "severity": severity,
        "timestamp": now.isoformat(),
    }
    sig = sign_emergency_payload(alert_payload)
    encrypted = encrypt_relay_payload(alert_payload) if level == 3 else None

    db.add(
        EmergencyAlert(
            alert_code=f"ALT-{code}",
            incident_id=inc.id,
            packet_id=pkt_id,
            transmission_level=level,
            channel=channel,
            payload_json=alert_payload,
            encrypted_payload=encrypted,
            signature_hmac=sig,
            signature_verified=True,
            delivery_status="acknowledged" if level == 1 else ("sent_mock_sms" if level == 2 else "delivered"),
            hop_count=hops,
            mock_sms_recipient="112-ERSS-MOCK (SIMULATED)" if level == 2 else None,
            family_notified_mock=True,
            bystanders_notified_mock=severity in ("Severe", "Critical"),
            acknowledged_at=now,
        )
    )

    if level == 3:
        chain = ["Accident Device", "Nearby Device A", "Nearby Device B", "Connected Device C", "Emergency Server"]
        for i in range(1, min(hops + 1, len(chain))):
            db.add(
                RelayEvent(
                    incident_id=inc.id,
                    packet_id=pkt_id,
                    from_node=chain[i - 1],
                    to_node=chain[i] if i < hops else "Emergency Server",
                    hop_number=i,
                    transport="Nearby Connections (Simulated)",
                    status="delivered" if i == hops else "forwarded",
                    latency_ms=110 + i * 38,
                    notes="Simulated encrypted hop-by-hop relay",
                    is_simulated=True,
                )
            )

    actor_name = user.full_name if user else "ResQ-Nova Detection Engine"
    add_incident_history(db, inc.id, None, "detected", actor_name, f"Crash alert triggered ({payload.alert_source}).")
    add_incident_history(db, inc.id, "detected", "alerted", "ResQ-Nova Relay Engine", f"Delivered via {channel} (HMAC verified).")

    mqtt_adapter.publish(f"incidents/{code}/alert", alert_payload)
    record_audit(db, "incident.created", "incident", inc.id, {"code": code, "severity": severity, "channel": channel}, actor=user)
    push_notification(
        db,
        event_type="new_accident_detected",
        title=f"{severity} Emergency Alert — {code}",
        message=f"{inc.location_name} via {channel}. Immediate dispatch review needed.",
        priority="critical" if severity == "Critical" else ("high" if severity == "Severe" else "warning"),
        target_role="dispatcher",
        incident_id=inc.id,
    )
    push_notification(
        db,
        event_type="family_bystander_mock",
        title=f"Mock Family & Bystander Alert Sent ({code})",
        message="Simulated SMS notification queued for emergency contacts (no real SMS transmitted).",
        priority="info",
        incident_id=inc.id,
        is_mock_external=True,
    )

    db.commit()
    db.refresh(inc)
    serialized = serialize_incident(inc, db, include_details=True)
    ws_manager.broadcast_sync("incident_created", serialized)
    return {"duplicate": False, "incident": serialized, "ml_prediction": ml_result}


@router.get("/{incident_id}")
def get_incident(incident_id: str, db: Session = Depends(get_db)):
    inc = (
        db.query(Incident)
        .options(
            joinedload(Incident.sensor_summary),
            joinedload(Incident.alerts),
            joinedload(Incident.relay_events),
            joinedload(Incident.status_history),
        )
        .filter(or_(Incident.id == incident_id, Incident.incident_code == incident_id))
        .first()
    )
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return serialize_incident(inc, db, include_details=True)


@router.get("/{incident_id}/timeline")
def get_incident_timeline(incident_id: str, db: Session = Depends(get_db)):
    inc = db.query(Incident).options(joinedload(Incident.status_history)).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return {
        "incident_id": inc.id,
        "incident_code": inc.incident_code,
        "timeline": [
            {
                "id": h.id,
                "from_status": h.from_status,
                "to_status": h.to_status,
                "actor_name": h.actor_name,
                "note": h.note,
                "created_at": h.created_at.isoformat() if h.created_at else None,
            }
            for h in sorted(inc.status_history, key=lambda x: x.created_at)
        ],
    }


@router.patch("/{incident_id}/status")
def update_incident_status(
    incident_id: str,
    payload: IncidentStatusUpdateRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    old_status = inc.status
    inc.status = payload.status
    now = datetime.now(timezone.utc)
    if payload.status == "dispatched" and not inc.dispatched_at:
        inc.dispatched_at = now
    if payload.status == "arrived_hospital" and not inc.hospital_arrived_at:
        inc.hospital_arrived_at = now
    if payload.status == "resolved" and not inc.resolved_at:
        inc.resolved_at = now

    actor_name = user.full_name if user else "Dispatcher Console"
    add_incident_history(db, inc.id, old_status, payload.status, actor_name, payload.note)
    record_audit(db, "incident.status_updated", "incident", inc.id, {"from": old_status, "to": payload.status}, actor=user)
    db.commit()

    serialized = serialize_incident(inc, db)
    ws_manager.broadcast_sync("incident_updated", serialized)
    return serialized


@router.post("/{incident_id}/cancel")
def cancel_incident(
    incident_id: str,
    payload: IncidentCancelRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    old_status = inc.status
    inc.status = "cancelled_safe"
    inc.resolved_at = datetime.now(timezone.utc)

    # Free any assigned ambulance
    if inc.assigned_ambulance_id:
        amb = db.query(Ambulance).filter(Ambulance.id == inc.assigned_ambulance_id).first()
        if amb and amb.active_incident_id == inc.id:
            amb.status = "Available"
            amb.active_incident_id = None

    actor_name = user.full_name if user else "Rider Confirmation"
    add_incident_history(db, inc.id, old_status, "cancelled_safe", actor_name, payload.reason)
    record_audit(db, "incident.cancelled_safe", "incident", inc.id, {"reason": payload.reason}, actor=user)
    push_notification(
        db,
        event_type="alert_cancelled",
        title=f"False Alarm Cancelled — {inc.incident_code}",
        message=payload.reason,
        priority="info",
        target_role="dispatcher",
        incident_id=inc.id,
    )
    db.commit()
    serialized = serialize_incident(inc, db)
    ws_manager.broadcast_sync("incident_updated", serialized)
    return serialized


@router.post("/{incident_id}/resolve")
def resolve_incident(
    incident_id: str,
    payload: IncidentResolveRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    inc = db.query(Incident).filter(Incident.id == incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    now = datetime.now(timezone.utc)
    old_status = inc.status
    inc.status = "resolved"
    if not inc.hospital_arrived_at:
        inc.hospital_arrived_at = now
    inc.resolved_at = now

    if inc.assigned_ambulance_id:
        amb = db.query(Ambulance).filter(Ambulance.id == inc.assigned_ambulance_id).first()
        if amb and amb.active_incident_id == inc.id:
            amb.status = "Available"
            amb.active_incident_id = None

    actor_name = user.full_name if user else "Emergency Command Centre"
    add_incident_history(db, inc.id, old_status, "resolved", actor_name, payload.summary_note)
    record_audit(db, "incident.resolved", "incident", inc.id, {"summary": payload.summary_note}, actor=user)
    push_notification(
        db,
        event_type="incident_resolved",
        title=f"Incident Resolved — {inc.incident_code}",
        message=payload.summary_note,
        priority="success",
        incident_id=inc.id,
    )
    db.commit()
    serialized = serialize_incident(inc, db)
    ws_manager.broadcast_sync("incident_updated", serialized)
    return serialized
