"""Normalized SQLAlchemy ORM models for ResQ-Nova (19 required tables)."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def _uuid() -> str:
    return str(uuid.uuid4())


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


# 1. Roles
class Role(Base):
    __tablename__ = "roles"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    name: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    display_name: Mapped[str] = mapped_column(String(100), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    users: Mapped[list["User"]] = relationship(back_populates="role")


# 2. Users
class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role_id: Mapped[str] = mapped_column(ForeignKey("roles.id"), nullable=False, index=True)
    hospital_id: Mapped[Optional[str]] = mapped_column(ForeignKey("hospitals.id"), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    role: Mapped["Role"] = relationship(back_populates="users")
    rider_profile: Mapped[Optional["Rider"]] = relationship(back_populates="user", uselist=False)


# 3. Riders
class Rider(Base):
    __tablename__ = "riders"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), unique=True, nullable=True)
    rider_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(150), nullable=False)
    phone: Mapped[str] = mapped_column(String(30), default="")
    vehicle_number: Mapped[str] = mapped_column(String(40), default="")
    vehicle_type: Mapped[str] = mapped_column(String(50), default="Motorcycle")
    blood_group: Mapped[Optional[str]] = mapped_column(String(10), nullable=True)
    medical_notes_restricted: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    consent_location_sharing: Mapped[bool] = mapped_column(Boolean, default=True)
    consent_nearby_relay: Mapped[bool] = mapped_column(Boolean, default=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    user: Mapped[Optional["User"]] = relationship(back_populates="rider_profile")
    emergency_contacts: Mapped[list["EmergencyContact"]] = relationship(back_populates="rider", cascade="all, delete-orphan")
    devices: Mapped[list["Device"]] = relationship(back_populates="rider")


# 4. EmergencyContacts
class EmergencyContact(Base):
    __tablename__ = "emergency_contacts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    rider_id: Mapped[str] = mapped_column(ForeignKey("riders.id", ondelete="CASCADE"), nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(150), nullable=False)
    relationship_label: Mapped[str] = mapped_column(String(50), default="Family")
    phone: Mapped[str] = mapped_column(String(30), nullable=False)
    notify_sms: Mapped[bool] = mapped_column(Boolean, default=True)
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    rider: Mapped["Rider"] = relationship(back_populates="emergency_contacts")


# 5. Devices
class Device(Base):
    __tablename__ = "devices"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    device_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    rider_id: Mapped[Optional[str]] = mapped_column(ForeignKey("riders.id"), nullable=True, index=True)
    device_name: Mapped[str] = mapped_column(String(120), nullable=False)
    device_role: Mapped[str] = mapped_column(String(40), default="relay_peer")  # rider, relay_peer, gateway
    platform: Mapped[str] = mapped_column(String(40), default="Android (Simulated)")
    os_version: Mapped[str] = mapped_column(String(40), default="Android 14")
    battery_level: Mapped[int] = mapped_column(Integer, default=85)
    internet_available: Mapped[bool] = mapped_column(Boolean, default=True)
    cellular_available: Mapped[bool] = mapped_column(Boolean, default=True)
    nearby_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    latitude: Mapped[float] = mapped_column(Float, default=12.9716)
    longitude: Mapped[float] = mapped_column(Float, default=80.2432)
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)

    rider: Mapped[Optional["Rider"]] = relationship(back_populates="devices")


# 6. Rides
class Ride(Base):
    __tablename__ = "rides"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    rider_id: Mapped[str] = mapped_column(ForeignKey("riders.id"), nullable=False, index=True)
    device_id: Mapped[Optional[str]] = mapped_column(ForeignKey("devices.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(30), default="active")  # active, completed, crash_detected
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    ended_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    distance_km: Mapped[float] = mapped_column(Float, default=0.0)
    avg_speed_kmh: Mapped[float] = mapped_column(Float, default=0.0)
    max_speed_kmh: Mapped[float] = mapped_column(Float, default=0.0)
    start_location: Mapped[str] = mapped_column(String(200), default="OMR, Chennai")
    start_lat: Mapped[float] = mapped_column(Float, default=12.9716)
    start_lng: Mapped[float] = mapped_column(Float, default=80.2432)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)


# 7. Incidents
class Incident(Base):
    __tablename__ = "incidents"
    __table_args__ = (
        Index("ix_incidents_status_severity", "status", "severity"),
        Index("ix_incidents_created_at", "created_at"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    incident_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    idempotency_key: Mapped[Optional[str]] = mapped_column(String(100), unique=True, nullable=True, index=True)
    rider_id: Mapped[Optional[str]] = mapped_column(ForeignKey("riders.id"), nullable=True, index=True)
    device_id: Mapped[Optional[str]] = mapped_column(ForeignKey("devices.id"), nullable=True)
    ride_id: Mapped[Optional[str]] = mapped_column(ForeignKey("rides.id"), nullable=True)

    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="")
    location_name: Mapped[str] = mapped_column(String(200), nullable=False)
    corridor: Mapped[str] = mapped_column(String(100), default="OMR Corridor")
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)

    severity: Mapped[str] = mapped_column(String(30), nullable=False, index=True)  # Minor, Moderate, Severe, Critical
    severity_score: Mapped[float] = mapped_column(Float, default=0.5)
    status: Mapped[str] = mapped_column(String(40), nullable=False, default="detected", index=True)
    # statuses: detected, awaiting_confirmation, alerted, dispatched, en_route, at_scene, patient_picked_up, en_route_hospital, arrived_hospital, resolved, cancelled_safe

    alert_source: Mapped[str] = mapped_column(String(60), default="On-Device ML (Simulated)")
    transmission_method: Mapped[str] = mapped_column(String(50), default="Internet (FastAPI/MQTT)")
    relay_hops: Mapped[int] = mapped_column(Integer, default=0)

    assigned_ambulance_id: Mapped[Optional[str]] = mapped_column(ForeignKey("ambulances.id"), nullable=True, index=True)
    selected_hospital_id: Mapped[Optional[str]] = mapped_column(ForeignKey("hospitals.id"), nullable=True, index=True)

    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    alert_generated_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    dispatched_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    hospital_accepted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    hospital_arrived_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    is_synthetic_timing: Mapped[bool] = mapped_column(Boolean, default=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    sensor_summary: Mapped[Optional["SensorSummary"]] = relationship(back_populates="incident", uselist=False, cascade="all, delete-orphan")
    alerts: Mapped[list["EmergencyAlert"]] = relationship(back_populates="incident", cascade="all, delete-orphan")
    relay_events: Mapped[list["RelayEvent"]] = relationship(back_populates="incident", cascade="all, delete-orphan")
    status_history: Mapped[list["IncidentStatusHistory"]] = relationship(back_populates="incident", cascade="all, delete-orphan")


# 8. SensorSummaries
class SensorSummary(Base):
    __tablename__ = "sensor_summaries"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), unique=True, nullable=False)
    accel_x: Mapped[float] = mapped_column(Float, default=0.0)
    accel_y: Mapped[float] = mapped_column(Float, default=0.0)
    accel_z: Mapped[float] = mapped_column(Float, default=9.81)
    accel_magnitude: Mapped[float] = mapped_column(Float, default=9.81)
    gyro_x: Mapped[float] = mapped_column(Float, default=0.0)
    gyro_y: Mapped[float] = mapped_column(Float, default=0.0)
    gyro_z: Mapped[float] = mapped_column(Float, default=0.0)
    impact_magnitude_g: Mapped[float] = mapped_column(Float, default=1.0)
    sudden_deceleration: Mapped[float] = mapped_column(Float, default=0.0)
    gps_speed_kmh: Mapped[float] = mapped_column(Float, default=0.0)
    speed_variation: Mapped[float] = mapped_column(Float, default=0.0)
    orientation_change_deg: Mapped[float] = mapped_column(Float, default=0.0)
    device_tilt_deg: Mapped[float] = mapped_column(Float, default=0.0)
    post_impact_inactivity_sec: Mapped[float] = mapped_column(Float, default=0.0)
    ml_model_name: Mapped[str] = mapped_column(String(100), default="RandomForest-v1")
    ml_confidence: Mapped[float] = mapped_column(Float, default=0.0)
    predicted_class: Mapped[str] = mapped_column(String(60), default="Normal Ride")
    is_experimental_estimate: Mapped[bool] = mapped_column(Boolean, default=True)
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    incident: Mapped["Incident"] = relationship(back_populates="sensor_summary")


# 9. EmergencyAlerts
class EmergencyAlert(Base):
    __tablename__ = "emergency_alerts"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    alert_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    packet_id: Mapped[str] = mapped_column(String(80), unique=True, nullable=False, index=True)
    transmission_level: Mapped[int] = mapped_column(Integer, default=1)  # 1=Internet, 2=MockSMS, 3=OfflineRelay
    channel: Mapped[str] = mapped_column(String(60), default="Internet (FastAPI/MQTT)")
    payload_json: Mapped[dict] = mapped_column(JSON, default=dict)
    encrypted_payload: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    signature_hmac: Mapped[str] = mapped_column(String(128), default="")
    signature_verified: Mapped[bool] = mapped_column(Boolean, default=True)
    delivery_status: Mapped[str] = mapped_column(String(40), default="acknowledged")  # queued, relaying, sent_mock_sms, delivered, acknowledged, duplicate_ignored, expired
    retry_count: Mapped[int] = mapped_column(Integer, default=0)
    hop_count: Mapped[int] = mapped_column(Integer, default=0)
    max_hops: Mapped[int] = mapped_column(Integer, default=5)
    ttl_seconds: Mapped[int] = mapped_column(Integer, default=3600)
    mock_sms_recipient: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    family_notified_mock: Mapped[bool] = mapped_column(Boolean, default=False)
    bystanders_notified_mock: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    acknowledged_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    incident: Mapped["Incident"] = relationship(back_populates="alerts")


# 10. RelayEvents
class RelayEvent(Base):
    __tablename__ = "relay_events"
    __table_args__ = (
        Index("ix_relay_packet_hop", "packet_id", "hop_number"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    incident_id: Mapped[Optional[str]] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True, index=True)
    packet_id: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    from_node: Mapped[str] = mapped_column(String(100), nullable=False)
    to_node: Mapped[str] = mapped_column(String(100), nullable=False)
    hop_number: Mapped[int] = mapped_column(Integer, default=0)
    transport: Mapped[str] = mapped_column(String(50), default="Nearby Connections (Simulated)")
    status: Mapped[str] = mapped_column(String(40), default="forwarded")  # queued, forwarded, delivered, acknowledged, failed, retry, duplicate_dropped, expired
    latency_ms: Mapped[int] = mapped_column(Integer, default=120)
    notes: Mapped[str] = mapped_column(Text, default="")
    is_simulated: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    incident: Mapped[Optional["Incident"]] = relationship(back_populates="relay_events")


# 11. Hospitals
class Hospital(Base):
    __tablename__ = "hospitals"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    hospital_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    address: Mapped[str] = mapped_column(String(300), default="")
    corridor: Mapped[str] = mapped_column(String(100), default="Chennai Central")
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    trauma_level: Mapped[str] = mapped_column(String(30), default="Level 1")  # Level 1, Level 2, Level 3, General
    has_ct_mri: Mapped[bool] = mapped_column(Boolean, default=True)
    has_neurosurgery: Mapped[bool] = mapped_column(Boolean, default=True)
    has_orthopedics: Mapped[bool] = mapped_column(Boolean, default=True)
    has_cardiac_trauma: Mapped[bool] = mapped_column(Boolean, default=False)
    has_blood_bank: Mapped[bool] = mapped_column(Boolean, default=True)
    contact_phone_mock: Mapped[str] = mapped_column(String(40), default="044-0000-0000 (DEMO)")
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    availability: Mapped[Optional["HospitalAvailability"]] = relationship(back_populates="hospital", uselist=False, cascade="all, delete-orphan")


# 12. HospitalAvailability
class HospitalAvailability(Base):
    __tablename__ = "hospital_availability"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    hospital_id: Mapped[str] = mapped_column(ForeignKey("hospitals.id", ondelete="CASCADE"), unique=True, nullable=False)
    ed_status: Mapped[str] = mapped_column(String(30), default="Accepting")  # Accepting, Limited, Diverting, Unavailable
    available_beds: Mapped[int] = mapped_column(Integer, default=12)
    total_beds: Mapped[int] = mapped_column(Integer, default=50)
    icu_available: Mapped[int] = mapped_column(Integer, default=4)
    icu_total: Mapped[int] = mapped_column(Integer, default=12)
    ventilators_available: Mapped[int] = mapped_column(Integer, default=3)
    trauma_team_ready: Mapped[bool] = mapped_column(Boolean, default=True)
    neurologist_on_call: Mapped[bool] = mapped_column(Boolean, default=True)
    orthopedist_on_call: Mapped[bool] = mapped_column(Boolean, default=True)
    specialists_summary: Mapped[str] = mapped_column(String(255), default="Trauma, Neuro, Ortho")
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)

    hospital: Mapped["Hospital"] = relationship(back_populates="availability")


# 13. Ambulances
class Ambulance(Base):
    __tablename__ = "ambulances"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    vehicle_code: Mapped[str] = mapped_column(String(40), unique=True, nullable=False, index=True)
    registration_number: Mapped[str] = mapped_column(String(40), nullable=False)
    ambulance_type: Mapped[str] = mapped_column(String(40), default="ALS")  # ALS (Advanced Life Support), BLS, Trauma Van
    driver_name: Mapped[str] = mapped_column(String(120), nullable=False)
    driver_phone: Mapped[str] = mapped_column(String(30), default="")
    driver_user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), nullable=True)
    station_name: Mapped[str] = mapped_column(String(150), default="Chennai Base")
    latitude: Mapped[float] = mapped_column(Float, nullable=False)
    longitude: Mapped[float] = mapped_column(Float, nullable=False)
    status: Mapped[str] = mapped_column(String(40), default="Available", index=True)
    # Available, Assigned, En Route, Reached Accident Location, Patient Picked Up, En Route to Hospital, Reached Hospital, Completed, Maintenance
    equipment_list: Mapped[list] = mapped_column(JSON, default=list)
    active_incident_id: Mapped[Optional[str]] = mapped_column(String(36), nullable=True, index=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


# 14. AmbulanceAssignments
class AmbulanceAssignment(Base):
    __tablename__ = "ambulance_assignments"
    __table_args__ = (
        UniqueConstraint("incident_id", "ambulance_id", name="uq_incident_ambulance"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    ambulance_id: Mapped[str] = mapped_column(ForeignKey("ambulances.id"), nullable=False, index=True)
    assigned_by_user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(40), default="Assigned")
    distance_km: Mapped[float] = mapped_column(Float, default=0.0)
    eta_minutes: Mapped[float] = mapped_column(Float, default=0.0)
    route_coords: Mapped[list] = mapped_column(JSON, default=list)
    assigned_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    reached_scene_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    picked_up_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    reached_hospital_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


# 15. HospitalRequests
class HospitalRequest(Base):
    __tablename__ = "hospital_requests"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    hospital_id: Mapped[str] = mapped_column(ForeignKey("hospitals.id"), nullable=False, index=True)
    patient_ref: Mapped[str] = mapped_column(String(50), nullable=False)
    severity: Mapped[str] = mapped_column(String(30), default="Moderate")
    status: Mapped[str] = mapped_column(String(30), default="pending", index=True)  # pending, accepted, declined, overridden, arrived
    recommendation_rank: Mapped[int] = mapped_column(Integer, default=1)
    recommendation_reason: Mapped[str] = mapped_column(Text, default="")
    eta_minutes: Mapped[float] = mapped_column(Float, default=10.0)
    distance_km: Mapped[float] = mapped_column(Float, default=5.0)
    is_override: Mapped[bool] = mapped_column(Boolean, default=False)
    rejection_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    requested_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)
    responded_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)


# 16. Notifications
class Notification(Base):
    __tablename__ = "notifications"
    __table_args__ = (Index("ix_notifications_read_created", "is_read", "created_at"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    target_role: Mapped[Optional[str]] = mapped_column(String(50), nullable=True, index=True)
    incident_id: Mapped[Optional[str]] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True)
    event_type: Mapped[str] = mapped_column(String(60), nullable=False)
    priority: Mapped[str] = mapped_column(String(20), default="info")  # critical, high, warning, info, success
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    is_mock_external: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


# 17. AuditLogs
class AuditLog(Base):
    __tablename__ = "audit_logs"
    __table_args__ = (Index("ix_audit_created_action", "created_at", "action"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    actor_user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id"), nullable=True)
    actor_email: Mapped[str] = mapped_column(String(255), default="system@resqnova.local")
    actor_role: Mapped[str] = mapped_column(String(50), default="system")
    action: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    entity_type: Mapped[str] = mapped_column(String(60), default="system")
    entity_id: Mapped[Optional[str]] = mapped_column(String(60), nullable=True)
    details: Mapped[dict] = mapped_column(JSON, default=dict)
    ip_address: Mapped[str] = mapped_column(String(64), default="127.0.0.1")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


# 18. IncidentStatusHistory
class IncidentStatusHistory(Base):
    __tablename__ = "incident_status_history"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    incident_id: Mapped[str] = mapped_column(ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True)
    from_status: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    to_status: Mapped[str] = mapped_column(String(40), nullable=False)
    actor_name: Mapped[str] = mapped_column(String(120), default="System")
    note: Mapped[str] = mapped_column(Text, default="")
    is_synthetic: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    incident: Mapped["Incident"] = relationship(back_populates="status_history")


# 19. SimulationSessions
class SimulationSession(Base):
    __tablename__ = "simulation_sessions"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=_uuid)
    session_code: Mapped[str] = mapped_column(String(50), unique=True, nullable=False, index=True)
    scenario_name: Mapped[str] = mapped_column(String(150), nullable=False)
    status: Mapped[str] = mapped_column(String(30), default="idle")  # idle, running, paused, completed, reset
    current_step: Mapped[int] = mapped_column(Integer, default=0)
    total_steps: Mapped[int] = mapped_column(Integer, default=20)
    playback_speed: Mapped[float] = mapped_column(Float, default=1.0)
    internet_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    sms_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    nearby_devices_count: Mapped[int] = mapped_column(Integer, default=3)
    incident_id: Mapped[Optional[str]] = mapped_column(ForeignKey("incidents.id", ondelete="SET NULL"), nullable=True)
    state_json: Mapped[dict] = mapped_column(JSON, default=dict)
    started_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)
