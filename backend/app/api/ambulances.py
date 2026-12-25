"""Ambulance management, nearest-available selection, atomic dispatch, and live tracking APIs."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_user_optional
from app.database.session import get_db
from app.models.entities import Ambulance, AmbulanceAssignment, Hospital, Incident, User
from app.schemas.dto import (
    AmbulanceAssignRequest,
    AmbulanceCreateRequest,
    AmbulanceLocationRequest,
    AmbulanceStatusRequest,
)
from app.services.audit_service import add_incident_history, push_notification, record_audit
from app.utils.geo import estimate_eta_minutes, estimate_road_distance_km, get_route_with_fallback
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/ambulances", tags=["Ambulances"])

WORKFLOW_ORDER = [
    "Available",
    "Assigned",
    "En Route",
    "Reached Accident Location",
    "Patient Picked Up",
    "En Route to Hospital",
    "Reached Hospital",
    "Completed",
]


def _serialize_ambulance(a: Ambulance, db: Session | None = None) -> dict:
    data = {
        "id": a.id,
        "vehicle_code": a.vehicle_code,
        "registration_number": a.registration_number,
        "ambulance_type": a.ambulance_type,
        "driver_name": a.driver_name,
        "driver_phone": a.driver_phone,
        "station_name": a.station_name,
        "latitude": a.latitude,
        "longitude": a.longitude,
        "status": a.status,
        "equipment_list": a.equipment_list or [],
        "active_incident_id": a.active_incident_id,
        "updated_at": a.updated_at.isoformat() if a.updated_at else None,
    }
    if db and a.active_incident_id:
        inc = db.query(Incident).filter(Incident.id == a.active_incident_id).first()
        assign = (
            db.query(AmbulanceAssignment)
            .filter(
                AmbulanceAssignment.incident_id == a.active_incident_id,
                AmbulanceAssignment.ambulance_id == a.id,
            )
            .order_by(AmbulanceAssignment.assigned_at.desc())
            .first()
        )
        if inc:
            data["active_incident_code"] = inc.incident_code
            data["active_incident_location"] = inc.location_name
            data["active_incident_severity"] = inc.severity
        if assign:
            data["eta_minutes"] = assign.eta_minutes
            data["distance_km"] = assign.distance_km
            data["route_coords"] = assign.route_coords or []
    return data


@router.get("")
def list_ambulances(
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    q = db.query(Ambulance)
    if status_filter and status_filter.lower() != "all":
        q = q.filter(Ambulance.status == status_filter)
    items = q.order_by(Ambulance.vehicle_code.asc()).all()
    return {
        "items": [_serialize_ambulance(a, db) for a in items],
        "total": len(items),
        "available_count": sum(1 for a in items if a.status == "Available"),
        "workflow_stages": WORKFLOW_ORDER,
    }


@router.get("/available")
def get_available_ambulances(db: Session = Depends(get_db)):
    items = (
        db.query(Ambulance)
        .filter(Ambulance.status == "Available", Ambulance.active_incident_id.is_(None))
        .order_by(Ambulance.vehicle_code.asc())
        .all()
    )
    return {"items": [_serialize_ambulance(a) for a in items], "total": len(items)}


@router.get("/nearest")
def find_nearest_ambulance(
    latitude: float = Query(...),
    longitude: float = Query(...),
    prefer_als: bool = True,
    db: Session = Depends(get_db),
):
    avail = (
        db.query(Ambulance)
        .filter(Ambulance.status == "Available", Ambulance.active_incident_id.is_(None))
        .all()
    )
    if not avail:
        return {"nearest": None, "candidates": [], "message": "No ambulances currently available."}

    ranked = []
    for a in avail:
        dist = estimate_road_distance_km(latitude, longitude, a.latitude, a.longitude)
        eta = estimate_eta_minutes(dist)
        als_bonus = -1.5 if (prefer_als and a.ambulance_type in ("ALS", "Trauma Van")) else 0.0
        row = _serialize_ambulance(a)
        row["distance_km"] = dist
        row["eta_minutes"] = eta
        row["_rank_score"] = eta + als_bonus
        ranked.append(row)

    ranked.sort(key=lambda r: r["_rank_score"])
    for r in ranked:
        r.pop("_rank_score", None)
    return {"nearest": ranked[0], "candidates": ranked[:5]}


@router.post("", status_code=status.HTTP_201_CREATED)
def register_ambulance(
    payload: AmbulanceCreateRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    if db.query(Ambulance).filter(Ambulance.vehicle_code == payload.vehicle_code).first():
        raise HTTPException(status_code=409, detail="Vehicle code already exists.")
    amb = Ambulance(
        vehicle_code=payload.vehicle_code,
        registration_number=payload.registration_number,
        ambulance_type=payload.ambulance_type,
        driver_name=payload.driver_name,
        driver_phone=payload.driver_phone,
        station_name=payload.station_name,
        latitude=payload.latitude,
        longitude=payload.longitude,
        status="Available",
        equipment_list=payload.equipment_list,
        is_demo=True,
    )
    db.add(amb)
    record_audit(db, "ambulance.registered", "ambulance", amb.vehicle_code, {"type": amb.ambulance_type}, actor=user)
    db.commit()
    db.refresh(amb)
    return _serialize_ambulance(amb)


@router.post("/assign")
def assign_ambulance(
    payload: AmbulanceAssignRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    inc = db.query(Incident).filter(Incident.id == payload.incident_id).first()
    if not inc:
        raise HTTPException(status_code=404, detail="Incident not found.")

    if payload.ambulance_id:
        amb = db.query(Ambulance).filter(Ambulance.id == payload.ambulance_id).first()
        if not amb:
            raise HTTPException(status_code=404, detail="Ambulance not found.")
        # Prevent concurrent assignment to multiple incidents
        if amb.active_incident_id and amb.active_incident_id != inc.id:
            raise HTTPException(
                status_code=409,
                detail=f"{amb.vehicle_code} is already assigned to another active incident.",
            )
        if amb.status not in ("Available",) and amb.active_incident_id != inc.id:
            raise HTTPException(
                status_code=409,
                detail=f"{amb.vehicle_code} is currently '{amb.status}' and cannot be assigned.",
            )
    else:
        avail = (
            db.query(Ambulance)
            .filter(Ambulance.status == "Available", Ambulance.active_incident_id.is_(None))
            .all()
        )
        if not avail:
            raise HTTPException(status_code=409, detail="No available ambulances at this time.")
        avail.sort(key=lambda a: estimate_road_distance_km(inc.latitude, inc.longitude, a.latitude, a.longitude))
        amb = avail[0]

    # Free previous ambulance if incident is being reassigned
    if inc.assigned_ambulance_id and inc.assigned_ambulance_id != amb.id:
        prev = db.query(Ambulance).filter(Ambulance.id == inc.assigned_ambulance_id).first()
        if prev and prev.active_incident_id == inc.id:
            prev.status = "Available"
            prev.active_incident_id = None

    coords, dist_km, eta_min, route_source = get_route_with_fallback(
        amb.latitude, amb.longitude, inc.latitude, inc.longitude
    )
    now = datetime.now(timezone.utc)
    amb.status = "Assigned"
    amb.active_incident_id = inc.id
    amb.updated_at = now

    existing_assign = (
        db.query(AmbulanceAssignment)
        .filter(AmbulanceAssignment.incident_id == inc.id, AmbulanceAssignment.ambulance_id == amb.id)
        .first()
    )
    if existing_assign:
        existing_assign.status = "Assigned"
        existing_assign.distance_km = dist_km
        existing_assign.eta_minutes = eta_min
        existing_assign.route_coords = coords
    else:
        db.add(
            AmbulanceAssignment(
                incident_id=inc.id,
                ambulance_id=amb.id,
                assigned_by_user_id=user.id if user else None,
                status="Assigned",
                distance_km=dist_km,
                eta_minutes=eta_min,
                route_coords=coords,
                assigned_at=now,
            )
        )

    old_status = inc.status
    inc.assigned_ambulance_id = amb.id
    inc.status = "dispatched"
    if not inc.dispatched_at:
        inc.dispatched_at = now

    actor_name = user.full_name if user else "Dispatcher Console"
    add_incident_history(
        db,
        inc.id,
        old_status,
        "dispatched",
        actor_name,
        f"Assigned {amb.vehicle_code} ({amb.ambulance_type}, Driver: {amb.driver_name}) · {dist_km} km, ETA ~{eta_min:.0f} min ({route_source}).",
    )
    record_audit(
        db,
        "ambulance.assigned",
        "ambulance",
        amb.id,
        {"vehicle_code": amb.vehicle_code, "incident_code": inc.incident_code, "eta_minutes": eta_min},
        actor=user,
    )
    push_notification(
        db,
        event_type="ambulance_assigned",
        title=f"{amb.vehicle_code} Dispatched to {inc.incident_code}",
        message=f"ETA ~{eta_min:.0f} min ({dist_km} km) to {inc.location_name}.",
        priority="high",
        target_role="ambulance_driver",
        incident_id=inc.id,
    )
    db.commit()

    data = {
        "ambulance": _serialize_ambulance(amb, db),
        "incident_id": inc.id,
        "incident_code": inc.incident_code,
        "distance_km": dist_km,
        "eta_minutes": eta_min,
        "route_coords": coords,
        "route_source": route_source,
    }
    ws_manager.broadcast_sync("ambulance_assigned", data)
    return data


@router.patch("/{ambulance_id}/location")
def update_ambulance_location(
    ambulance_id: str,
    payload: AmbulanceLocationRequest,
    db: Session = Depends(get_db),
):
    amb = db.query(Ambulance).filter(Ambulance.id == ambulance_id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found.")
    amb.latitude = payload.latitude
    amb.longitude = payload.longitude
    amb.updated_at = datetime.now(timezone.utc)

    eta_min = None
    rem_km = None
    if amb.active_incident_id:
        inc = db.query(Incident).filter(Incident.id == amb.active_incident_id).first()
        assign = (
            db.query(AmbulanceAssignment)
            .filter(AmbulanceAssignment.incident_id == amb.active_incident_id, AmbulanceAssignment.ambulance_id == amb.id)
            .first()
        )
        if inc:
            target_lat, target_lng = inc.latitude, inc.longitude
            if amb.status in ("En Route to Hospital", "Patient Picked Up") and inc.selected_hospital_id:
                hosp = db.query(Hospital).filter(Hospital.id == inc.selected_hospital_id).first()
                if hosp:
                    target_lat, target_lng = hosp.latitude, hosp.longitude
            rem_km = estimate_road_distance_km(amb.latitude, amb.longitude, target_lat, target_lng)
            eta_min = estimate_eta_minutes(rem_km)
            if assign:
                assign.distance_km = rem_km
                assign.eta_minutes = eta_min

    db.commit()
    out = _serialize_ambulance(amb, db)
    if eta_min is not None:
        out["eta_minutes"] = eta_min
        out["distance_km"] = rem_km
    ws_manager.broadcast_sync("ambulance_moved", out)
    return out


@router.patch("/{ambulance_id}/status")
def update_ambulance_status(
    ambulance_id: str,
    payload: AmbulanceStatusRequest,
    db: Session = Depends(get_db),
    user: Optional[User] = Depends(get_current_user_optional),
):
    amb = db.query(Ambulance).filter(Ambulance.id == ambulance_id).first()
    if not amb:
        raise HTTPException(status_code=404, detail="Ambulance not found.")
    if payload.status not in WORKFLOW_ORDER and payload.status != "Maintenance":
        raise HTTPException(status_code=400, detail=f"Invalid status '{payload.status}'.")

    old_amb_status = amb.status
    amb.status = payload.status
    now = datetime.now(timezone.utc)
    amb.updated_at = now

    status_to_inc = {
        "Assigned": "dispatched",
        "En Route": "en_route",
        "Reached Accident Location": "at_scene",
        "Patient Picked Up": "patient_picked_up",
        "En Route to Hospital": "en_route_hospital",
        "Reached Hospital": "arrived_hospital",
        "Completed": "resolved",
    }

    if amb.active_incident_id:
        inc = db.query(Incident).filter(Incident.id == amb.active_incident_id).first()
        assign = (
            db.query(AmbulanceAssignment)
            .filter(AmbulanceAssignment.incident_id == amb.active_incident_id, AmbulanceAssignment.ambulance_id == amb.id)
            .first()
        )
        if inc and payload.status in status_to_inc:
            old_inc = inc.status
            inc.status = status_to_inc[payload.status]
            if payload.status == "Reached Accident Location" and assign:
                assign.reached_scene_at = now
            elif payload.status == "Patient Picked Up" and assign:
                assign.picked_up_at = now
                if inc.selected_hospital_id:
                    hosp = db.query(Hospital).filter(Hospital.id == inc.selected_hospital_id).first()
                    if hosp:
                        coords, dist, eta, _ = get_route_with_fallback(
                            amb.latitude, amb.longitude, hosp.latitude, hosp.longitude
                        )
                        assign.route_coords = coords
                        assign.distance_km = dist
                        assign.eta_minutes = eta
            elif payload.status == "Reached Hospital":
                inc.hospital_arrived_at = now
                if assign:
                    assign.reached_hospital_at = now
            elif payload.status == "Completed":
                inc.resolved_at = now
                if assign:
                    assign.completed_at = now
                amb.active_incident_id = None
                amb.status = "Available"

            if assign:
                assign.status = payload.status

            actor_name = user.full_name if user else f"{amb.vehicle_code} Driver"
            add_incident_history(
                db,
                inc.id,
                old_inc,
                inc.status,
                actor_name,
                payload.note or f"Ambulance {amb.vehicle_code}: {old_amb_status} → {payload.status}",
            )
            push_notification(
                db,
                event_type="ambulance_status_updated",
                title=f"{amb.vehicle_code}: {payload.status}",
                message=f"Incident {inc.incident_code} updated by field unit.",
                priority="success" if payload.status in ("Reached Hospital", "Completed") else "info",
                incident_id=inc.id,
            )

    record_audit(db, "ambulance.status_updated", "ambulance", amb.id, {"from": old_amb_status, "to": payload.status}, actor=user)
    db.commit()
    out = _serialize_ambulance(amb, db)
    ws_manager.broadcast_sync("ambulance_status_updated", out)
    return out
