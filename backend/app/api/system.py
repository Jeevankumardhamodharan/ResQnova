"""System status, notifications, audit logs, and riders routes."""
from __future__ import annotations

from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.core.config import settings
from app.database.session import get_db
from app.messaging.mqtt_adapter import mqtt_adapter
from app.models.entities import AuditLog, Notification, Rider
from app.schemas.dto import NotificationMarkReadRequest
from app.services.ml_service import ml_service
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/system", tags=["System"])


@router.get("/status")
def system_status():
    return {
        "app_name": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "demo_mode": settings.DEMO_MODE,
        "demo_auth_enabled": settings.effective_demo_auth_enabled,
        "database_backend": "sqlite" if settings.DATABASE_URL.startswith("sqlite") else "postgresql+postgis",
        "websocket_clients": ws_manager.active_count,
        "mqtt": mqtt_adapter.status(),
        "ml_model": ml_service.get_info(),
        "mock_sms_enabled": settings.ENABLE_MOCK_SMS_GATEWAY,
        "real_emergency_dispatch_blocked": not settings.ALLOW_REAL_EMERGENCY_DISPATCH,
    }


@router.get("/notifications")
def list_notifications(
    unread_only: bool = False,
    limit: int = Query(default=40, ge=1, le=200),
    db: Session = Depends(get_db),
):
    q = db.query(Notification)
    if unread_only:
        q = q.filter(Notification.is_read == False)
    items = q.order_by(Notification.created_at.desc()).limit(limit).all()
    unread_count = db.query(Notification).filter(Notification.is_read == False).count()
    return {
        "items": [
            {
                "id": n.id,
                "target_role": n.target_role,
                "incident_id": n.incident_id,
                "event_type": n.event_type,
                "priority": n.priority,
                "title": n.title,
                "message": n.message,
                "is_read": n.is_read,
                "is_mock_external": n.is_mock_external,
                "created_at": n.created_at.isoformat() if n.created_at else None,
            }
            for n in items
        ],
        "unread_count": unread_count,
    }


@router.post("/notifications/read")
def mark_notifications_read(payload: NotificationMarkReadRequest, db: Session = Depends(get_db)):
    if payload.mark_all:
        db.query(Notification).filter(Notification.is_read == False).update({"is_read": True})
    elif payload.notification_ids:
        db.query(Notification).filter(Notification.id.in_(payload.notification_ids)).update({"is_read": True})
    db.commit()
    unread_count = db.query(Notification).filter(Notification.is_read == False).count()
    return {"status": "ok", "unread_count": unread_count}


@router.get("/audit-logs")
def list_audit_logs(
    action: Optional[str] = None,
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    q = db.query(AuditLog)
    if action:
        q = q.filter(AuditLog.action.ilike(f"%{action}%"))
    items = q.order_by(AuditLog.created_at.desc()).limit(limit).all()
    return {
        "items": [
            {
                "id": a.id,
                "actor_email": a.actor_email,
                "actor_role": a.actor_role,
                "action": a.action,
                "entity_type": a.entity_type,
                "entity_id": a.entity_id,
                "details": a.details or {},
                "ip_address": a.ip_address,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in items
        ],
        "total": len(items),
    }


@router.get("/riders")
def list_riders(db: Session = Depends(get_db)):
    riders = db.query(Rider).options(joinedload(Rider.emergency_contacts)).order_by(Rider.rider_code.asc()).all()
    return {
        "items": [
            {
                "id": r.id,
                "rider_code": r.rider_code,
                "full_name": r.full_name,
                "phone": r.phone,
                "vehicle_number": r.vehicle_number,
                "vehicle_type": r.vehicle_type,
                "blood_group": r.blood_group,
                "consent_location_sharing": r.consent_location_sharing,
                "consent_nearby_relay": r.consent_nearby_relay,
                "contacts": [
                    {
                        "name": c.name,
                        "relationship": c.relationship_label,
                        "phone": c.phone,
                        "is_primary": c.is_primary,
                    }
                    for c in r.emergency_contacts
                ],
            }
            for r in riders
        ],
        "total": len(riders),
    }
