"""Analytics & reporting endpoints calculated dynamically from stored events."""
from __future__ import annotations

import csv
import io
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.api.incidents import ACTIVE_STATUSES
from app.database.session import get_db
from app.models.entities import (
    Ambulance,
    EmergencyAlert,
    Hospital,
    HospitalRequest,
    Incident,
    RelayEvent,
)

router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _filter_incidents(db: Session, days: Optional[int], severity: Optional[str]):
    q = db.query(Incident)
    if days and days > 0:
        cutoff = datetime.now(timezone.utc) - timedelta(days=days)
        q = q.filter(Incident.created_at >= cutoff)
    if severity and severity.lower() != "all":
        q = q.filter(Incident.severity == severity)
    return q.all()


@router.get("/dashboard")
def dashboard_stats(
    days: Optional[int] = Query(default=30, ge=1, le=365),
    severity: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
):
    all_incidents = _filter_incidents(db, days, severity)
    all_hospitals = db.query(Hospital).all()
    all_ambulances = db.query(Ambulance).all()
    all_alerts = db.query(EmergencyAlert).all()
    all_reqs = db.query(HospitalRequest).all()
    all_relay = db.query(RelayEvent).all()

    active_incidents = [i for i in all_incidents if i.status in ACTIVE_STATUSES]
    critical_active = [i for i in active_incidents if i.severity == "Critical"]
    resolved = [i for i in all_incidents if i.status == "resolved"]
    cancelled = [i for i in all_incidents if i.status == "cancelled_safe"]

    avail_amb = sum(1 for a in all_ambulances if a.status == "Available")
    busy_amb = sum(1 for a in all_ambulances if a.status not in ("Available", "Maintenance"))
    trauma_ready = sum(
        1
        for h in all_hospitals
        if h.availability and h.availability.ed_status in ("Accepting", "Limited") and h.trauma_level in ("Level 1", "Level 2")
    )

    dispatch_times = []
    arrival_minutes = []
    golden_hour_count = 0
    for i in all_incidents:
        if i.detected_at and i.dispatched_at:
            d1 = i.detected_at if i.detected_at.tzinfo else i.detected_at.replace(tzinfo=timezone.utc)
            d2 = i.dispatched_at if i.dispatched_at.tzinfo else i.dispatched_at.replace(tzinfo=timezone.utc)
            sec = max(0, (d2 - d1).total_seconds())
            if sec < 3600:
                dispatch_times.append(sec)
        if i.detected_at and i.hospital_arrived_at:
            d1 = i.detected_at if i.detected_at.tzinfo else i.detected_at.replace(tzinfo=timezone.utc)
            d2 = i.hospital_arrived_at if i.hospital_arrived_at.tzinfo else i.hospital_arrived_at.replace(tzinfo=timezone.utc)
            mins = max(1, (d2 - d1).total_seconds() / 60.0)
            arrival_minutes.append(mins)
            if mins <= 60.0:
                golden_hour_count += 1

    avg_dispatch_sec = round(sum(dispatch_times) / len(dispatch_times), 1) if dispatch_times else 0.0
    avg_arrival_min = round(sum(arrival_minutes) / len(arrival_minutes), 1) if arrival_minutes else 0.0
    golden_hour_pct = round((golden_hour_count / len(arrival_minutes)) * 100.0, 1) if arrival_minutes else 0.0

    # Severity distribution
    sev_counts = Counter(i.severity for i in all_incidents)
    severity_distribution = [
        {"name": s, "value": sev_counts.get(s, 0)}
        for s in ["Critical", "Severe", "Moderate", "Minor"]
    ]

    # Channel distribution
    ch_counts = Counter(i.transmission_method for i in all_incidents)
    channel_distribution = [{"name": k, "value": v} for k, v in ch_counts.most_common()]

    # Daily trend (last min(days, 14) days)
    trend_days = min(days or 14, 14)
    day_buckets = defaultdict(lambda: {"total": 0, "critical": 0, "resolved": 0})
    now = datetime.now(timezone.utc)
    for d in range(trend_days - 1, -1, -1):
        key = (now - timedelta(days=d)).strftime("%d %b")
        day_buckets[key]  # initialize in order
    for i in all_incidents:
        dt = i.created_at if i.created_at.tzinfo else i.created_at.replace(tzinfo=timezone.utc)
        key = dt.strftime("%d %b")
        if key in day_buckets:
            day_buckets[key]["total"] += 1
            if i.severity in ("Critical", "Severe"):
                day_buckets[key]["critical"] += 1
            if i.status == "resolved":
                day_buckets[key]["resolved"] += 1
    trends = [{"date": k, **v} for k, v in day_buckets.items()]

    # Corridor hotspots
    corr_counts = Counter(i.corridor for i in all_incidents)
    hotspots = [{"corridor": k, "incidents": v} for k, v in corr_counts.most_common()]

    # Relay & hospital acceptance rates
    relay_delivered = sum(1 for r in all_relay if r.status in ("delivered", "acknowledged"))
    relay_attempted = sum(1 for r in all_relay if r.status in ("delivered", "acknowledged", "failed"))
    relay_success_pct = round((relay_delivered / relay_attempted) * 100.0, 1) if relay_attempted else 100.0

    decided_reqs = [r for r in all_reqs if r.status in ("accepted", "declined")]
    hosp_accept_pct = (
        round((sum(1 for r in decided_reqs if r.status == "accepted") / len(decided_reqs)) * 100.0, 1)
        if decided_reqs
        else 100.0
    )

    false_alarm_pct = (
        round((len(cancelled) / len(all_incidents)) * 100.0, 1) if all_incidents else 0.0
    )
    amb_util_pct = (
        round((busy_amb / len(all_ambulances)) * 100.0, 1) if all_ambulances else 0.0
    )

    return {
        "kpis": {
            "active_emergencies": len(active_incidents),
            "critical_incidents": len(critical_active),
            "available_ambulances": avail_amb,
            "total_ambulances": len(all_ambulances),
            "trauma_ready_hospitals": trauma_ready,
            "total_hospitals": len(all_hospitals),
            "avg_dispatch_seconds": avg_dispatch_sec,
            "resolved_incidents": len(resolved),
            "total_incidents": len(all_incidents),
            "cancelled_false_alarms": len(cancelled),
        },
        "metrics": {
            "avg_hospital_arrival_minutes": avg_arrival_min,
            "golden_hour_arrival_pct_synthetic": golden_hour_pct,
            "offline_relay_success_pct": relay_success_pct,
            "false_alarm_cancellation_pct": false_alarm_pct,
            "ambulance_utilization_pct": amb_util_pct,
            "hospital_acceptance_pct": hosp_accept_pct,
            "total_alerts": len(all_alerts),
            "total_relay_events": len(all_relay),
        },
        "pilot_targets_separate": {
            "note": "Pilot targets from presentation (NOT measured real-world achievements).",
            "target_crash_to_dispatch_sec": 60,
            "target_golden_hour_pct": 50,
            "baseline_golden_hour_pct_india": 20,
            "india_road_deaths_2024": 177175,
            "deaths_per_100_crashes_2024": 36.3,
            "caller_locate_drill_min": 37,
        },
        "severity_distribution": severity_distribution,
        "channel_distribution": channel_distribution,
        "trends": trends,
        "hotspots": hotspots,
        "is_synthetic_data": True,
    }


@router.get("/export/csv")
def export_incidents_csv(db: Session = Depends(get_db)):
    incidents = db.query(Incident).order_by(Incident.created_at.desc()).all()
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "Incident Code",
            "Severity",
            "Status",
            "Location",
            "Corridor",
            "Latitude",
            "Longitude",
            "Transmission Channel",
            "Relay Hops",
            "Detected At (UTC)",
            "Dispatched At (UTC)",
            "Resolved At (UTC)",
            "Synthetic Demo Data",
        ]
    )
    for i in incidents:
        writer.writerow(
            [
                i.incident_code,
                i.severity,
                i.status,
                i.location_name,
                i.corridor,
                i.latitude,
                i.longitude,
                i.transmission_method,
                i.relay_hops,
                i.detected_at.isoformat() if i.detected_at else "",
                i.dispatched_at.isoformat() if i.dispatched_at else "",
                i.resolved_at.isoformat() if i.resolved_at else "",
                "YES",
            ]
        )
    buf.seek(0)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=resq-nova-incidents-demo.csv"},
    )
