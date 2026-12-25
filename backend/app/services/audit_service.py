"""Helper functions for audit logs, notifications, and incident status transitions."""
from __future__ import annotations

from typing import Any, Dict, Optional

from sqlalchemy.orm import Session

from app.models.entities import AuditLog, IncidentStatusHistory, Notification, User
from app.websocket.manager import ws_manager


def record_audit(
    db: Session,
    action: str,
    entity_type: str = "system",
    entity_id: Optional[str] = None,
    details: Optional[Dict[str, Any]] = None,
    actor: Optional[User] = None,
) -> AuditLog:
    entry = AuditLog(
        actor_user_id=actor.id if actor else None,
        actor_email=actor.email if actor else "system@resqnova.local",
        actor_role=(actor.role.name if (actor and actor.role) else "system"),
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        details=details or {},
    )
    db.add(entry)
    return entry


def push_notification(
    db: Session,
    event_type: str,
    title: str,
    message: str,
    priority: str = "info",
    target_role: Optional[str] = None,
    incident_id: Optional[str] = None,
    is_mock_external: bool = False,
) -> Notification:
    notif = Notification(
        target_role=target_role,
        incident_id=incident_id,
        event_type=event_type,
        priority=priority,
        title=title,
        message=message,
        is_mock_external=is_mock_external,
    )
    db.add(notif)
    db.flush()
    ws_manager.broadcast_sync(
        "notification",
        {
            "id": notif.id,
            "event_type": event_type,
            "title": title,
            "message": message,
            "priority": priority,
            "target_role": target_role,
            "incident_id": incident_id,
            "is_mock_external": is_mock_external,
            "created_at": notif.created_at.isoformat() if notif.created_at else None,
        },
    )
    return notif


def add_incident_history(
    db: Session,
    incident_id: str,
    from_status: Optional[str],
    to_status: str,
    actor_name: str,
    note: str = "",
) -> IncidentStatusHistory:
    row = IncidentStatusHistory(
        incident_id=incident_id,
        from_status=from_status,
        to_status=to_status,
        actor_name=actor_name,
        note=note,
        is_synthetic=True,
    )
    db.add(row)
    return row
