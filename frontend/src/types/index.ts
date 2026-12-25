export interface User {
  id: string;
  email: string;
  full_name: string;
  phone?: string;
  role: 'rider' | 'dispatcher' | 'ambulance_driver' | 'hospital_admin' | 'system_admin';
  role_display: string;
  hospital_id?: string | null;
  is_demo: boolean;
}

export interface Incident {
  id: string;
  incident_code: string;
  title: string;
  description: string;
  location_name: string;
  corridor: string;
  latitude: number;
  longitude: number;
  severity: 'Minor' | 'Moderate' | 'Severe' | 'Critical' | string;
  severity_score: number;
  status: string;
  is_active: boolean;
  alert_source: string;
  transmission_method: string;
  relay_hops: number;
  assigned_ambulance_id?: string | null;
  assigned_ambulance?: {
    id: string;
    vehicle_code: string;
    ambulance_type: string;
    driver_name: string;
    status: string;
    latitude: number;
    longitude: number;
  } | null;
  eta_minutes?: number | null;
  route_coords?: [number, number][];
  selected_hospital_id?: string | null;
  selected_hospital?: {
    id: string;
    hospital_code: string;
    name: string;
    trauma_level: string;
    latitude: number;
    longitude: number;
  } | null;
  detected_at?: string;
  alert_generated_at?: string;
  dispatched_at?: string;
  hospital_accepted_at?: string;
  hospital_arrived_at?: string;
  resolved_at?: string;
  crash_to_dispatch_sec?: number | null;
  is_synthetic_timing: boolean;
  created_at?: string;
  sensor_summary?: any;
  alerts?: any[];
  relay_events?: any[];
  timeline?: any[];
  hospital_requests?: any[];
}

export interface Ambulance {
  id: string;
  vehicle_code: string;
  registration_number: string;
  ambulance_type: string;
  driver_name: string;
  driver_phone: string;
  station_name: string;
  latitude: number;
  longitude: number;
  status: string;
  equipment_list: string[];
  active_incident_id?: string | null;
  active_incident_code?: string;
  active_incident_location?: string;
  active_incident_severity?: string;
  eta_minutes?: number;
  distance_km?: number;
  route_coords?: [number, number][];
  updated_at?: string;
}

export interface Hospital {
  id: string;
  hospital_code: string;
  name: string;
  address: string;
  corridor: string;
  latitude: number;
  longitude: number;
  trauma_level: string;
  has_ct_mri: boolean;
  has_neurosurgery: boolean;
  has_orthopedics: boolean;
  has_cardiac_trauma: boolean;
  has_blood_bank: boolean;
  contact_phone_mock: string;
  ed_status: string;
  available_beds: number;
  total_beds: number;
  icu_available: number;
  icu_total: number;
  ventilators_available: number;
  trauma_team_ready: boolean;
  neurologist_on_call: boolean;
  orthopedist_on_call: boolean;
  specialists_summary: string;
  availability_updated_at?: string;
  is_synthetic_data: boolean;
}

export interface HospitalRecommendation {
  hospital_id: string;
  hospital_code: string;
  name: string;
  corridor: string;
  distance_km: number;
  eta_minutes: number;
  trauma_level: string;
  ed_status: string;
  available_beds: number;
  icu_available: number;
  specialists_summary: string;
  trauma_team_ready: boolean;
  is_eligible: boolean;
  is_top_three: boolean;
  score: number;
  recommendation_rank: number | null;
  recommendation_reason: string;
  availability_updated_at: string;
  freshness_minutes: number;
}

export interface NotificationItem {
  id: string;
  target_role?: string;
  incident_id?: string;
  event_type: string;
  priority: string;
  title: string;
  message: string;
  is_read: boolean;
  is_mock_external: boolean;
  created_at?: string;
}

export interface DashboardAnalytics {
  kpis: {
    active_emergencies: number;
    critical_incidents: number;
    available_ambulances: number;
    total_ambulances: number;
    trauma_ready_hospitals: number;
    total_hospitals: number;
    avg_dispatch_seconds: number;
    resolved_incidents: number;
    total_incidents: number;
    cancelled_false_alarms: number;
  };
  metrics: {
    avg_hospital_arrival_minutes: number;
    golden_hour_arrival_pct_synthetic: number;
    offline_relay_success_pct: number;
    false_alarm_cancellation_pct: number;
    ambulance_utilization_pct: number;
    hospital_acceptance_pct: number;
    total_alerts: number;
    total_relay_events: number;
  };
  pilot_targets_separate: {
    note: string;
    target_crash_to_dispatch_sec: number;
    target_golden_hour_pct: number;
    baseline_golden_hour_pct_india: number;
    india_road_deaths_2024: number;
    deaths_per_100_crashes_2024: number;
    caller_locate_drill_min: number;
  };
  severity_distribution: { name: string; value: number }[];
  channel_distribution: { name: string; value: number }[];
  trends: { date: string; total: number; critical: number; resolved: number }[];
  hotspots: { corridor: string; incidents: number }[];
}
