"""Hospital management, smart recommendation, pre-alert, and accept/decline APIs."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload

from app.core.deps import get_current_user_optional
from app.database.session import get_db
from app.models.entities import Hospital, HospitalAvailability, HospitalRequest, Incident, User
from app.schemas.dto import (
    HospitalAvailabilityUpdateRequest,
    HospitalDecisionRequest,
    HospitalPreAlertRequest,
    HospitalRecommendRequest,
)
from app.services.audit_service import add_incident_history, push_notification, record_audit
from app.services.hospital_engine import recommend_hospitals
from app.utils.geo import estimate_eta_minutes, estimate_road_distance_km
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/hospitals", tags=["Hospitals"])


def _serialize_hospital(h: Hospital) -> dict:
    a = h.availability
    return {
        "id": h.id,
        "hospital_code": h.hospital_code,
        "name": h.name,
        "address": h.address,
        "corridor": h.corridor,
        "latitude": h.latitude,
        "longitude": h.longitude,
        "trauma_level": h.trauma_level,
        "has_ct_mri": h.has_ct_mri,
        "has_neurosurgery": h.has_neurosurgery,
        "has_orthopedics": h.has_orthopedics,
        "has_cardiac_trauma": h.has_cardiac_trauma,
        "has_blood_bank": h.has_blood_bank,
        "contact_phone_mock": h.contact_phone_mock,
        "ed_status": a.ed_status if a else "Unknown",
        "available_beds": a.available_beds if a else 0,
        "total_beds": a.total_beds if a else 0,
        "icu_available": a.icu_available if a else 0,
        "icu_total": a.icu_total if a else 0,
        "ventilators_available": a.ventilators_available if a else 0,
        "trauma_team_ready": a.trauma_team_ready if a else False,
        "neurologist_on_call": a.neurologist_on_call if a else False,
        "orthopedist_on_call": a.orthopedist_on_call if a else False,
        "specialists_summary": a.specialists_summary if a else "",
        "availability_updated_at": a.updated_at.isoformat() if (a and a.updated_at) else None,
        "is_synthetic_data": True,
    }


@router.get("")
def list_hospitals(db: Session = Depends(get_db)):
    items = db.query(Hospital).options(joinedload(Hospital.availability)).order_by(Hospital.hospital_code.asc()).all()
    trauma_ready = sum(
        1 for h in items if h.availability and h.availability.ed_status in ("Accepting", "Limited") and h.trauma_level in ("Level 1", "Level 2")
    )
    return {
        "items": [_serialize_hospital(h) for h in items],
        "total": len(items),
        "trauma_ready_count": trauma_ready,
        "data_notice": "Fictional hospitals and synthetic availability around Chennai.",
    }


@router.post("/recommend")
def get_hospital_recommendations(payload: HospitalRecommendRequest, db: Session = Depends(get_db)):
    return recommend_hospitals(
        db=db,
        latitude=payload.latitude,
        longitude=payload.longitude,
        severity=payload.severity,
        exclude_hospital_ids=payload.exclude_hospital_ids,
    )


@router.get("/requests")
def list_hospital_requests(
    hospital_id: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    q = db.query(HospitalRequest)
    if hospital_id:
        q = q.filter(HospitalRequest.hospital_id == hospital_id)
    if status_filter and status_filter.lower() != "all":
        q = q.filter(HospitalRequest.status == status_filter)
    reqs = q.order_by(HospitalRequest.requested_at.desc()).limit(50).all()

    items = []
    for r in reqs:
        h = db.query(Hospital).filter(Hospital.id == r.hospital_id).first()
        inc = db.query(Incident).filter(Incident.id == r.incident_id).first()
        items.append(
            {
                "id": r.id,
                "incident_id": r.incident_id,
                "incident_code": inc.incident_code if inc else "",
                "location_name": inc.location_name if inc else "",
                "hospital_id": r.hospital_id,
                "hospital_name": h.name if h else "",
                "patient_ref": r.patient_ref,
                "severity": r.severity,
                "status": r.status,
                "recommendation_rank": r.recommendation_rank,
                "recommendation_reason": r.recommendation_reason,
                "eta_minutes": r.eta_minutes,
                "distance_km": r.distance_km,
                "is_override": r.is_override,
                "rejection_reason": r.rejection_reason,
                "requested_at": r.requested_at.isoformat() if r.requested_at else None,
                "responded_at": r.responded_at.isoformat() if r.responded_at else None,
            }
        )
    return {"items": items, "total": len(items)}


@router.patch("/{hospital_id}/availability")
def update_availability(
    hospital_id: str,
    payload: HospitalAvailabilityUpdateRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    h = db.query(Hospital).options(joinedload(Hospital.availability)).filter(Hospital.id == hospital_id).first()
    if not h:
        raise HTTPException(status_code=404, detail="Hospital not found.")
    a = h.availability
    if not a:
        a = HospitalAvailability(hospital_id=h.id)
        db.add(a)
        db.flush()

    update_data = payload.model_dump(exclude_none=True)
    for k, v in update_data.items():
        setattr(a, k, v)
    a.updated_at = datetime.now(timezone.utc)

    record_audit(db, "hospital.availability_updated", "hospital", h.id, update_data, actor=user)
    db.commit()
    db.refresh(h)
    out = _serialize_hospital(h)
    ws_manager.broadcast_sync("hospital_updated", out)
    return out


@router.post("/pre-alert")
def send_pre_alert(
    payload: HospitalPreAlertRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    inc = db.query(Incident).filter(Incident.id == payload.incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")
    h = db.query(Hospital).options(joinedload(Hospital.availability)).filter(Hospital.id == payload.hospital_id).first()
    if not h:
        raise HTTPException(status_code=404, detail="Hospital not found.")

    dist = estimate_road_distance_km(inc.latitude, inc.longitude, h.latitude, h.longitude)
    eta = estimate_eta_minutes(dist)
    patient_ref = f"PT-{inc.incident_code[-4:]}"

    req = HospitalRequest(
        incident_id=inc.id,
        hospital_id=h.id,
        patient_ref=patient_ref,
        severity=inc.severity,
        status="pending",
        recommendation_rank=payload.recommendation_rank,
        recommendation_reason=payload.recommendation_reason or f"{h.trauma_level} centre selected by dispatcher.",
        eta_minutes=eta,
        distance_km=dist,
        is_override=payload.is_override,
    )
    db.add(req)
    db.flush()

    inc.selected_hospital_id = h.id
    add_incident_history(
        db,
        inc.id,
        inc.status,
        inc.status,
        user.full_name if user else "Dispatcher Console",
        f"Pre-alert sent to {h.name} (Patient ref: {patient_ref}, ETA ~{eta:.0f} min){' [Manual Override]' if payload.is_override else ''}.",
    )
    push_notification(
        db,
        event_type="hospital_recommended",
        title=f"Incoming {inc.severity} Trauma Pre-Alert ({patient_ref})",
        message=f"Alert sent to {h.name}. ETA ~{eta:.0f} min ({dist} km).",
        priority="high" if inc.severity in ("Severe", "Critical") else "warning",
        target_role="hospital_admin",
        incident_id=inc.id,
    )
    record_audit(db, "hospital.pre_alert_sent", "hospital_request", req.id, {"hospital": h.name, "incident": inc.incident_code}, actor=user)
    db.commit()

    out = {
        "request_id": req.id,
        "incident_id": inc.id,
        "hospital_id": h.id,
        "hospital_name": h.name,
        "patient_ref": patient_ref,
        "status": "pending",
        "eta_minutes": eta,
        "distance_km": dist,
    }
    ws_manager.broadcast_sync("hospital_pre_alert", out)
    return out


@router.post("/accept")
def accept_emergency(
    payload: HospitalDecisionRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    req = db.query(HospitalRequest).filter(HospitalRequest.id == payload.request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Hospital request not found.")
    h = db.query(Hospital).filter(Hospital.id == req.hospital_id).first()
    inc = db.query(Incident).filter(Incident.id == req.incident_id).first()
    now = datetime.now(timezone.utc)
    req.status = "accepted"
    req.responded_at = now
    if inc:
        inc.selected_hospital_id = req.hospital_id
        inc.hospital_accepted_at = now
        add_incident_history(
            db,
            inc.id,
            inc.status,
            inc.status,
            h.name if h else "Hospital Admin",
            f"{h.name if h else 'Hospital'} ACCEPTED trauma pre-alert ({req.patient_ref}). ED & ICU alerted.",
        )
        push_notification(
            db,
            event_type="hospital_accepted",
            title=f"Hospital Accepted — {req.patient_ref}",
            message=f"{h.name if h else 'Hospital'} confirmed readiness for {inc.incident_code}.",
            priority="success",
            target_role="dispatcher",
            incident_id=inc.id,
        )
    record_audit(db, "hospital.accepted", "hospital_request", req.id, {"patient_ref": req.patient_ref}, actor=user)
    db.commit()

    out = {"request_id": req.id, "status": "accepted", "hospital_name": h.name if h else "", "incident_id": req.incident_id}
    ws_manager.broadcast_sync("hospital_decision", out)
    return out


@router.post("/decline")
def decline_emergency(
    payload: HospitalDecisionRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    req = db.query(HospitalRequest).filter(HospitalRequest.id == payload.request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Hospital request not found.")
    h = db.query(Hospital).filter(Hospital.id == req.hospital_id).first()
    inc = db.query(Incident).filter(Incident.id == req.incident_id).first()
    now = datetime.now(timezone.utc)
    reason = payload.rejection_reason or "ICU / trauma bay currently full."
    req.status = "declined"
    req.rejection_reason = reason
    req.responded_at = now

    alternatives = None
    if inc:
        declined_ids = [
            r.hospital_id
            for r in db.query(HospitalRequest)
            .filter(HospitalRequest.incident_id == inc.id, HospitalRequest.status == "declined")
            .all()
        ]
        alternatives = recommend_hospitals(
            db, inc.latitude, inc.longitude, inc.severity, exclude_hospital_ids=declined_ids
        )
        if inc.selected_hospital_id == req.hospital_id:
            inc.selected_hospital_id = None
        add_incident_history(
            db,
            inc.id,
            inc.status,
            inc.status,
            h.name if h else "Hospital Admin",
            f"{h.name if h else 'Hospital'} DECLINED pre-alert ({req.patient_ref}): {reason}. Alternatives recalculated.",
        )
        push_notification(
            db,
            event_type="hospital_declined",
            title=f"Hospital Declined — {req.patient_ref}",
            message=f"{h.name if h else 'Hospital'} declined ({reason}). {alternatives['eligible_count']} alternatives ready.",
            priority="warning",
            target_role="dispatcher",
            incident_id=inc.id,
        )
    record_audit(db, "hospital.declined", "hospital_request", req.id, {"reason": reason}, actor=user)
    db.commit()

    out = {
        "request_id": req.id,
        "status": "declined",
        "rejection_reason": reason,
        "alternatives": alternatives,
    }
    ws_manager.broadcast_sync("hospital_decision", out)
    return out
