"""Smart Hospital Recommendation Engine.

Rules:
1. Filter hospitals strictly by eligibility criteria (ED status, trauma level, beds/ICU, specialists)
   according to estimated crash severity.
2. Rank eligible hospitals by estimated travel time, capacity headroom, specialist match,
   and data freshness — NOT blindly by straight-line distance.
3. Return transparent human-readable recommendation explanations and disqualified reasons.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, List

from sqlalchemy.orm import Session, joinedload

from app.models.entities import Hospital
from app.utils.geo import estimate_eta_minutes, estimate_road_distance_km


SEVERITY_REQUIREMENTS = {
    "Critical": {
        "allowed_trauma_levels": {"Level 1"},
        "require_icu": True,
        "require_trauma_team": True,
        "require_neuro_or_ortho": True,
        "min_beds": 1,
    },
    "Severe": {
        "allowed_trauma_levels": {"Level 1", "Level 2"},
        "require_icu": True,
        "require_trauma_team": True,
        "require_neuro_or_ortho": False,
        "min_beds": 1,
    },
    "Moderate": {
        "allowed_trauma_levels": {"Level 1", "Level 2", "Level 3"},
        "require_icu": False,
        "require_trauma_team": False,
        "require_neuro_or_ortho": False,
        "min_beds": 1,
    },
    "Minor": {
        "allowed_trauma_levels": {"Level 1", "Level 2", "Level 3", "General"},
        "require_icu": False,
        "require_trauma_team": False,
        "require_neuro_or_ortho": False,
        "min_beds": 1,
    },
}


def recommend_hospitals(
    db: Session,
    latitude: float,
    longitude: float,
    severity: str = "Severe",
    exclude_hospital_ids: List[str] | None = None,
) -> Dict[str, Any]:
    exclude_set = set(exclude_hospital_ids or [])
    req = SEVERITY_REQUIREMENTS.get(severity, SEVERITY_REQUIREMENTS["Moderate"])
    hospitals = db.query(Hospital).options(joinedload(Hospital.availability)).all()

    eligible: List[Dict[str, Any]] = []
    ineligible: List[Dict[str, Any]] = []
    now = datetime.now(timezone.utc)

    for h in hospitals:
        avail = h.availability
        dist_km = estimate_road_distance_km(latitude, longitude, h.latitude, h.longitude)
        eta_min = estimate_eta_minutes(dist_km)

        disqualify_reasons: List[str] = []
        if h.id in exclude_set:
            disqualify_reasons.append("Excluded / previously declined request")
        if avail is None:
            disqualify_reasons.append("No availability data reported")
        else:
            if avail.ed_status in ("Diverting", "Unavailable"):
                disqualify_reasons.append(f"ED status is {avail.ed_status}")
            if avail.available_beds < req["min_beds"]:
                disqualify_reasons.append("No general/trauma beds available")
            if h.trauma_level not in req["allowed_trauma_levels"]:
                disqualify_reasons.append(
                    f"{h.trauma_level} centre does not meet {severity} trauma requirement"
                )
            if req["require_icu"] and avail.icu_available < 1:
                disqualify_reasons.append("No ICU beds available")
            if req["require_trauma_team"] and not avail.trauma_team_ready:
                disqualify_reasons.append("Trauma team not currently on standby")
            if req["require_neuro_or_ortho"] and not (avail.neurologist_on_call or h.has_neurosurgery):
                disqualify_reasons.append("Neurosurgery not available for Critical incident")

        updated_at = avail.updated_at if avail else h.created_at
        if updated_at.tzinfo is None:
            updated_at = updated_at.replace(tzinfo=timezone.utc)
        freshness_min = max(0, int((now - updated_at).total_seconds() // 60))

        row: Dict[str, Any] = {
            "hospital_id": h.id,
            "hospital_code": h.hospital_code,
            "name": h.name,
            "corridor": h.corridor,
            "address": h.address,
            "latitude": h.latitude,
            "longitude": h.longitude,
            "distance_km": dist_km,
            "eta_minutes": eta_min,
            "trauma_level": h.trauma_level,
            "ed_status": avail.ed_status if avail else "Unknown",
            "available_beds": avail.available_beds if avail else 0,
            "total_beds": avail.total_beds if avail else 0,
            "icu_available": avail.icu_available if avail else 0,
            "icu_total": avail.icu_total if avail else 0,
            "ventilators_available": avail.ventilators_available if avail else 0,
            "trauma_team_ready": avail.trauma_team_ready if avail else False,
            "neurologist_on_call": avail.neurologist_on_call if avail else False,
            "orthopedist_on_call": avail.orthopedist_on_call if avail else False,
            "specialists_summary": avail.specialists_summary if avail else "Unavailable",
            "has_ct_mri": h.has_ct_mri,
            "has_neurosurgery": h.has_neurosurgery,
            "has_blood_bank": h.has_blood_bank,
            "availability_updated_at": updated_at.isoformat(),
            "freshness_minutes": freshness_min,
            "is_eligible": len(disqualify_reasons) == 0,
            "is_synthetic_data": True,
        }

        if disqualify_reasons:
            row["score"] = 0.0
            row["recommendation_rank"] = None
            row["recommendation_reason"] = "Ineligible: " + "; ".join(disqualify_reasons)
            row["disqualify_reasons"] = disqualify_reasons
            ineligible.append(row)
        else:
            # Lower ETA is better; reward ICU/bed headroom, specialist readiness, and fresh reports
            eta_score = max(0.0, 50.0 - eta_min * 1.4)
            trauma_bonus = {"Level 1": 22.0, "Level 2": 14.0, "Level 3": 8.0, "General": 3.0}.get(h.trauma_level, 0.0)
            icu_bonus = min(12.0, (avail.icu_available if avail else 0) * 2.0)
            bed_bonus = min(8.0, (avail.available_beds if avail else 0) * 0.4)
            specialist_bonus = (
                (4.0 if avail and avail.neurologist_on_call else 0.0)
                + (3.0 if avail and avail.orthopedist_on_call else 0.0)
                + (2.0 if h.has_ct_mri else 0.0)
            )
            freshness_penalty = min(8.0, freshness_min * 0.1)
            limited_penalty = 6.0 if avail and avail.ed_status == "Limited" else 0.0
            total_score = round(
                max(5.0, eta_score + trauma_bonus + icu_bonus + bed_bonus + specialist_bonus - freshness_penalty - limited_penalty),
                1,
            )
            reasons = [
                f"{h.trauma_level} trauma-ready",
                f"~{eta_min:.0f} min ETA ({dist_km:.1f} km)",
                f"{avail.icu_available} ICU / {avail.available_beds} beds",
            ]
            if avail.neurologist_on_call and severity in ("Critical", "Severe"):
                reasons.append("neurologist on call")
            if avail.ed_status == "Limited":
                reasons.append("ED limited capacity")
            if freshness_min <= 15:
                reasons.append("fresh status report")

            row["score"] = total_score
            row["recommendation_reason"] = " · ".join(reasons)
            row["disqualify_reasons"] = []
            eligible.append(row)

    # Sort eligible by composite score desc, then ETA asc
    eligible.sort(key=lambda r: (-r["score"], r["eta_minutes"]))
    for idx, row in enumerate(eligible, start=1):
        row["recommendation_rank"] = idx
        row["is_top_three"] = idx <= 3

    ineligible.sort(key=lambda r: r["eta_minutes"])
    for row in ineligible:
        row["is_top_three"] = False

    return {
        "severity": severity,
        "criteria": {
            "allowed_trauma_levels": sorted(req["allowed_trauma_levels"]),
            "require_icu": req["require_icu"],
            "require_trauma_team": req["require_trauma_team"],
            "require_neuro_or_ortho": req["require_neuro_or_ortho"],
        },
        "eligible_count": len(eligible),
        "ineligible_count": len(ineligible),
        "recommendations": eligible + ineligible,
        "top_pick": eligible[0] if eligible else None,
        "data_notice": "Fictional hospitals and synthetic capacity data around Chennai for hackathon demonstration only.",
    }
