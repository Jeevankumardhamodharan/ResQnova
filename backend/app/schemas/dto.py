"""Pydantic v2 request/response DTO schemas for ResQ-Nova."""
from __future__ import annotations

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


# --- Auth ---
class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=4, max_length=128)


class RegisterRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    full_name: str = Field(..., min_length=2, max_length=150)
    phone: Optional[str] = Field(None, max_length=30)
    password: str = Field(..., min_length=6, max_length=128)
    role: str = Field(default="rider")


class DemoLoginRequest(BaseModel):
    role: str = Field(..., description="rider | dispatcher | ambulance_driver | hospital_admin | system_admin")


class RefreshRequest(BaseModel):
    refresh_token: str


# --- Incidents ---
class SensorInput(BaseModel):
    accel_x: float = 0.0
    accel_y: float = 0.0
    accel_z: float = 9.81
    gyro_x: float = 0.0
    gyro_y: float = 0.0
    gyro_z: float = 0.0
    accel_magnitude: Optional[float] = None
    sudden_deceleration: float = 0.0
    impact_magnitude_g: Optional[float] = None
    gps_speed_kmh: float = 0.0
    speed_variation: float = 0.0
    orientation_change_deg: float = 0.0
    device_tilt_deg: float = 0.0
    post_impact_inactivity_sec: float = 0.0


class IncidentCreateRequest(BaseModel):
    title: Optional[str] = None
    description: str = ""
    location_name: str = Field(..., min_length=2, max_length=200)
    corridor: str = "OMR Corridor"
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    severity: Optional[str] = None
    alert_source: str = "On-Device ML (Simulated)"
    transmission_method: str = "Internet (FastAPI/MQTT)"
    relay_hops: int = Field(default=0, ge=0, le=10)
    idempotency_key: Optional[str] = None
    sensor_data: Optional[SensorInput] = None
    internet_available: bool = True
    sms_available: bool = True


class IncidentStatusUpdateRequest(BaseModel):
    status: str
    note: str = ""


class IncidentCancelRequest(BaseModel):
    reason: str = "Rider confirmed safe within 20-second countdown."


class IncidentResolveRequest(BaseModel):
    summary_note: str = "Patient transferred to trauma care team and incident closed."


# --- Ambulances ---
class AmbulanceAssignRequest(BaseModel):
    incident_id: str
    ambulance_id: Optional[str] = None  # If None, auto-select nearest available


class AmbulanceLocationRequest(BaseModel):
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)


class AmbulanceStatusRequest(BaseModel):
    status: str
    note: str = ""


class AmbulanceCreateRequest(BaseModel):
    vehicle_code: str = Field(..., min_length=3, max_length=40)
    registration_number: str = Field(..., min_length=4, max_length=40)
    ambulance_type: str = "ALS"
    driver_name: str = Field(..., min_length=2, max_length=120)
    driver_phone: str = ""
    station_name: str = "Chennai Base"
    latitude: float = 12.9716
    longitude: float = 80.2432
    equipment_list: List[str] = Field(default_factory=lambda: ["Oxygen", "Trauma Kit", "Spine Board"])


# --- Hospitals ---
class HospitalRecommendRequest(BaseModel):
    latitude: float
    longitude: float
    severity: str = "Severe"
    exclude_hospital_ids: List[str] = Field(default_factory=list)


class HospitalAvailabilityUpdateRequest(BaseModel):
    ed_status: Optional[str] = None
    available_beds: Optional[int] = Field(default=None, ge=0)
    icu_available: Optional[int] = Field(default=None, ge=0)
    ventilators_available: Optional[int] = Field(default=None, ge=0)
    trauma_team_ready: Optional[bool] = None
    neurologist_on_call: Optional[bool] = None
    orthopedist_on_call: Optional[bool] = None
    specialists_summary: Optional[str] = None


class HospitalPreAlertRequest(BaseModel):
    incident_id: str
    hospital_id: str
    recommendation_rank: int = 1
    recommendation_reason: str = ""
    is_override: bool = False


class HospitalDecisionRequest(BaseModel):
    request_id: str
    rejection_reason: Optional[str] = None


# --- Relay ---
class RelayPacketRequest(BaseModel):
    packet_id: Optional[str] = None
    incident_id: Optional[str] = None
    latitude: float = 12.9010
    longitude: float = 80.2279
    severity: str = "Severe"
    internet_available: bool = False
    sms_available: bool = False
    relay_chain: List[str] = Field(
        default_factory=lambda: [
            "Accident Device",
            "Nearby Device A",
            "Nearby Device B",
            "Connected Device C",
            "Emergency Server",
        ]
    )
    max_hops: int = Field(default=5, ge=1, le=8)
    ttl_seconds: int = Field(default=3600, ge=10, le=86400)


class RelayForwardRequest(BaseModel):
    packet_id: str
    from_node: str
    to_node: str
    hop_number: int = Field(default=1, ge=1, le=10)
    latency_ms: int = Field(default=140, ge=10, le=5000)


class RelayAckRequest(BaseModel):
    packet_id: str
    notes: str = "Server verified HMAC signature and queued dispatcher notification."


# --- Simulation ---
class SimulationUpdateRequest(BaseModel):
    scenario_name: Optional[str] = None
    status: Optional[str] = None
    current_step: Optional[int] = Field(default=None, ge=0, le=20)
    playback_speed: Optional[float] = Field(default=None, ge=0.25, le=4.0)
    internet_enabled: Optional[bool] = None
    sms_enabled: Optional[bool] = None
    nearby_devices_count: Optional[int] = Field(default=None, ge=0, le=8)
    incident_id: Optional[str] = None
    state_json: Optional[Dict[str, Any]] = None


# --- Notifications ---
class NotificationMarkReadRequest(BaseModel):
    notification_ids: Optional[List[str]] = None
    mark_all: bool = False
