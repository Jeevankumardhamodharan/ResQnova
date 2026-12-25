"""Offline-first 3-level Emergency Relay APIs (Internet, Mock SMS, Nearby P2P simulation)."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.core.security import encrypt_relay_payload, sign_emergency_payload
from app.database.session import get_db
from app.models.entities import Device, EmergencyAlert, Incident, RelayEvent
from app.schemas.dto import RelayAckRequest, RelayForwardRequest, RelayPacketRequest
from app.services.audit_service import push_notification, record_audit
from app.websocket.manager import ws_manager

router = APIRouter(prefix="/relay", tags=["Emergency Relay"])


@router.get("/nodes")
def list_relay_nodes(db: Session = Depends(get_db)):
    devices = (
        db.query(Device)
        .filter(Device.nearby_enabled == True)
        .order_by(Device.device_code.asc())
        .limit(12)
        .all()
    )
    return {
        "items": [
            {
                "id": d.id,
                "device_code": d.device_code,
                "device_name": d.device_name,
                "device_role": d.device_role,
                "battery_level": d.battery_level,
                "internet_available": d.internet_available,
                "cellular_available": d.cellular_available,
                "nearby_enabled": d.nearby_enabled,
                "latitude": d.latitude,
                "longitude": d.longitude,
            }
            for d in devices
        ],
        "is_simulated": True,
    }


@router.post("/submit")
def submit_relay_packet(payload: RelayPacketRequest, db: Session = Depends(get_db)):
    pkt_id = payload.packet_id or f"PKT-SIM-{uuid.uuid4().hex[:6].upper()}"

    # Duplicate packet prevention
    existing = db.query(EmergencyAlert).filter(EmergencyAlert.packet_id == pkt_id).first()
    if existing:
        db.add(
            RelayEvent(
                incident_id=existing.incident_id,
                packet_id=pkt_id,
                from_node="Accident Device",
                to_node="Emergency Server",
                hop_number=0,
                transport="Deduplication Guard",
                status="duplicate_dropped",
                latency_ms=12,
                notes="Duplicate packet_id detected and dropped safely.",
                is_simulated=True,
            )
        )
        db.commit()
        return {
            "duplicate": True,
            "packet_id": pkt_id,
            "status": "duplicate_dropped",
            "message": "Duplicate emergency packet suppressed.",
        }

    now = datetime.now(timezone.utc)
    if payload.internet_available:
        level, channel, status_str = 1, "Internet (FastAPI/MQTT)", "acknowledged"
        hops = 1
        events_chain = [("Accident Device", "Emergency Server", "HTTPS / MQTT (Simulated)")]
    elif payload.sms_available:
        level, channel, status_str = 2, "SMS Fallback (Simulated)", "sent_mock_sms"
        hops = 1
        events_chain = [("Accident Device", "Mock SMS Gateway (112-DEMO)", "Compact SMS Payload (Simulated)")]
    else:
        level, channel, status_str = 3, "Offline Nearby Relay (Simulated)", "delivered"
        nodes = payload.relay_chain[: payload.max_hops + 1]
        if len(nodes) < 2:
            nodes = ["Accident Device", "Emergency Server"]
        hops = len(nodes) - 1
        events_chain = [
            (nodes[i], nodes[i + 1], "Google Nearby Connections (Simulated)")
            for i in range(len(nodes) - 1)
        ]

    body = {
        "packet_id": pkt_id,
        "latitude": payload.latitude,
        "longitude": payload.longitude,
        "severity": payload.severity,
        "timestamp": now.isoformat(),
    }
    sig = sign_emergency_payload(body)
    encrypted = encrypt_relay_payload(body)

    # Link to incident if valid
    inc_id = payload.incident_id
    if inc_id and not db.query(Incident).filter(Incident.id == inc_id).first():
        inc_id = None

    if inc_id:
        alert = EmergencyAlert(
            alert_code=f"ALT-{pkt_id}",
            incident_id=inc_id,
            packet_id=pkt_id,
            transmission_level=level,
            channel=channel,
            payload_json=body,
            encrypted_payload=encrypted,
            signature_hmac=sig,
            signature_verified=True,
            delivery_status=status_str,
            hop_count=hops,
            max_hops=payload.max_hops,
            ttl_seconds=payload.ttl_seconds,
            acknowledged_at=now,
        )
        db.add(alert)

    recorded_events = []
    for idx, (src, dst, transport) in enumerate(events_chain, start=1):
        ev_status = "delivered" if idx == len(events_chain) else "forwarded"
        ev = RelayEvent(
            incident_id=inc_id,
            packet_id=pkt_id,
            from_node=src,
            to_node=dst,
            hop_number=idx,
            transport=transport,
            status=ev_status,
            latency_ms=80 + idx * 45,
            notes=f"Hop {idx}/{len(events_chain)} verified · encrypted Fernet envelope (TTL {payload.ttl_seconds}s)",
            is_simulated=True,
        )
        db.add(ev)
        db.flush()
        recorded_events.append(
            {
                "id": ev.id,
                "from_node": src,
                "to_node": dst,
                "hop_number": idx,
                "transport": transport,
                "status": ev_status,
                "latency_ms": ev.latency_ms,
            }
        )

    record_audit(db, "relay.packet_submitted", "relay", pkt_id, {"level": level, "hops": hops, "channel": channel})
    push_notification(
        db,
        event_type="relay_delivery_successful" if level == 3 else "emergency_alert_received",
        title=f"Relay Delivery Confirmed — {pkt_id}",
        message=f"Delivered via {channel} in {hops} hop(s). HMAC signature verified.",
        priority="info" if level == 1 else "warning",
        incident_id=inc_id,
    )
    db.commit()

    result = {
        "duplicate": False,
        "packet_id": pkt_id,
        "transmission_level": level,
        "channel": channel,
        "delivery_status": status_str,
        "hop_count": hops,
        "max_hops": payload.max_hops,
        "ttl_seconds": payload.ttl_seconds,
        "signature_hmac": sig[:24] + "...",
        "encrypted_preview": encrypted[:36] + "...",
        "events": recorded_events,
        "is_simulated": True,
        "safety_notice": "Browser relay is a simulation. No real SMS or 112/108 calls are sent.",
    }
    ws_manager.broadcast_sync("relay_event", result)
    return result


@router.post("/forward")
def forward_packet(payload: RelayForwardRequest, db: Session = Depends(get_db)):
    ev = RelayEvent(
        packet_id=payload.packet_id,
        from_node=payload.from_node,
        to_node=payload.to_node,
        hop_number=payload.hop_number,
        transport="Nearby Connections (Simulated)",
        status="forwarded",
        latency_ms=payload.latency_ms,
        notes="Manual hop forward recorded via simulator.",
        is_simulated=True,
    )
    db.add(ev)
    db.commit()
    return {"id": ev.id, "packet_id": ev.packet_id, "hop_number": ev.hop_number, "status": "forwarded"}


@router.post("/ack")
def acknowledge_packet(payload: RelayAckRequest, db: Session = Depends(get_db)):
    alert = db.query(EmergencyAlert).filter(EmergencyAlert.packet_id == payload.packet_id).first()
    if alert:
        alert.delivery_status = "acknowledged"
        alert.acknowledged_at = datetime.now(timezone.utc)
    db.add(
        RelayEvent(
            packet_id=payload.packet_id,
            from_node="Emergency Server",
            to_node="Dispatcher Dashboard",
            hop_number=99,
            transport="WebSocket Push",
            status="acknowledged",
            latency_ms=28,
            notes=payload.notes,
            is_simulated=True,
        )
    )
    db.commit()
    ws_manager.broadcast_sync("relay_ack", {"packet_id": payload.packet_id, "status": "acknowledged"})
    return {"packet_id": payload.packet_id, "status": "acknowledged"}


@router.get("/history")
def relay_history(
    limit: int = Query(default=60, ge=1, le=200),
    packet_id: Optional[str] = None,
    db: Session = Depends(get_db),
):
    q = db.query(RelayEvent)
    if packet_id:
        q = q.filter(RelayEvent.packet_id == packet_id)
    events = q.order_by(RelayEvent.created_at.desc()).limit(limit).all()
    return {
        "items": [
            {
                "id": e.id,
                "incident_id": e.incident_id,
                "packet_id": e.packet_id,
                "from_node": e.from_node,
                "to_node": e.to_node,
                "hop_number": e.hop_number,
                "transport": e.transport,
                "status": e.status,
                "latency_ms": e.latency_ms,
                "notes": e.notes,
                "is_simulated": e.is_simulated,
                "created_at": e.created_at.isoformat() if e.created_at else None,
            }
            for e in events
        ],
        "total": len(events),
    }


@router.get("/alerts")
def alert_history(limit: int = Query(default=100, ge=1, le=300), db: Session = Depends(get_db)):
    alerts = db.query(EmergencyAlert).order_by(EmergencyAlert.created_at.desc()).limit(limit).all()
    items = []
    for a in alerts:
        inc = db.query(Incident).filter(Incident.id == a.incident_id).first()
        items.append(
            {
                "id": a.id,
                "alert_code": a.alert_code,
                "packet_id": a.packet_id,
                "incident_id": a.incident_id,
                "incident_code": inc.incident_code if inc else "",
                "severity": inc.severity if inc else "Unknown",
                "location_name": inc.location_name if inc else "",
                "transmission_level": a.transmission_level,
                "channel": a.channel,
                "delivery_status": a.delivery_status,
                "hop_count": a.hop_count,
                "retry_count": a.retry_count,
                "signature_verified": a.signature_verified,
                "family_notified_mock": a.family_notified_mock,
                "bystanders_notified_mock": a.bystanders_notified_mock,
                "created_at": a.created_at.isoformat() if a.created_at else None,
                "acknowledged_at": a.acknowledged_at.isoformat() if a.acknowledged_at else None,
            }
        )
    return {"items": items, "total": len(items)}
