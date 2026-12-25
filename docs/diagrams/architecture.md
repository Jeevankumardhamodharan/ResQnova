# ResQ-Nova System Diagrams

## 1. System Architecture Diagram

```mermaid
flowchart LR
  subgraph EDGE["Rider Smartphone (Android / Simulator)"]
    S["IMU + GPS Sensors"] --> ML["On-Device ML Severity"]
    ML --> C["20s Confirmation Prompt"]
  end

  subgraph TX["3-Level Resilient Transport"]
    L1["L1: Internet (HTTPS / MQTT)"]
    L2["L2: SMS Fallback (Mock 112)"]
    L3["L3: Encrypted Nearby P2P Relay"]
  end

  subgraph CLOUD["ResQ-Nova Backend (FastAPI)"]
    API["REST API + RBAC + HMAC Verify"]
    WS["WebSocket Live Hub"]
    DB[("SQLite / PostgreSQL + PostGIS")]
    HE["Hospital Recommendation Engine"]
    AD["Ambulance Dispatch Guard"]
  end

  subgraph UI["Command & Stakeholder Portals"]
    CC["Emergency Command Centre"]
    AMB["Ambulance Driver Console"]
    HOSP["Hospital Pre-Alert Portal"]
  end

  C -->|Online| L1 --> API
  C -->|Data Down| L2 --> API
  C -->|No Signal| L3 --> API
  API --> DB
  API --> HE
  API --> AD
  API --> WS
  WS --> CC
  WS --> AMB
  WS --> HOSP
```

## 2. Emergency Response Lifecycle Flowchart

```mermaid
flowchart TD
  A["Crash Detection (IMU + GPS + ML)"] --> B{"20s Countdown"}
  B -->|I Am Safe| X["Cancel & Log False Alarm"]
  B -->|No Response / SOS Now| C["Generate Signed Encrypted Alert"]
  C --> D{"Connectivity?"}
  D -->|Internet| E["Level 1: FastAPI / MQTT"]
  D -->|Cellular Only| F["Level 2: Mock SMS Gateway"]
  D -->|Dead Zone| G["Level 3: Nearby Phone Relay"]
  E --> H["Emergency Command Centre"]
  F --> H
  G --> H
  H --> I["Assign Nearest Available Ambulance"]
  H --> J["Filter & Rank Trauma-Ready Hospitals"]
  J --> K["Send Hospital Pre-Alert"]
  K -->|Declined| J
  K -->|Accepted| L["Live Ambulance Tracking & ETA"]
  L --> M["Hospital Arrival & Resolution"]
```

## 3. Entity Relationship Diagram (Core 19 Tables)

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  USERS ||--o| RIDERS : profile
  RIDERS ||--o{ EMERGENCY_CONTACTS : has
  RIDERS ||--o{ DEVICES : owns
  RIDERS ||--o{ RIDES : tracks
  INCIDENTS ||--o| SENSOR_SUMMARIES : summarizes
  INCIDENTS ||--o{ EMERGENCY_ALERTS : emits
  INCIDENTS ||--o{ RELAY_EVENTS : forwards
  INCIDENTS ||--o{ INCIDENT_STATUS_HISTORY : logs
  INCIDENTS ||--o{ AMBULANCE_ASSIGNMENTS : dispatches
  AMBULANCES ||--o{ AMBULANCE_ASSIGNMENTS : assigned_to
  HOSPITALS ||--|| HOSPITAL_AVAILABILITY : reports
  INCIDENTS ||--o{ HOSPITAL_REQUESTS : requests
  HOSPITALS ||--o{ HOSPITAL_REQUESTS : receives
```

## 4. Data Flow Diagram (DFD)

```mermaid
flowchart LR
  Rider["Rider / Simulator"] -->|Sensor Window| Predict["/api/ml/predict"]
  Predict -->|Severity Estimate| Alert["/api/incidents (Dedup + HMAC)"]
  Alert -->|Level 3 Dead Zone| Relay["/api/relay/submit"]
  Alert -->|WebSocket Broadcast| Dash["Dispatcher Dashboard"]
  Dash -->|Nearest Unit| Dispatch["/api/ambulances/assign"]
  Dash -->|Capability Filter| Rec["/api/hospitals/recommend"]
  Rec -->|Pre-Alert| Pre["/api/hospitals/pre-alert"]
  Pre -->|Accept/Decline| HospUI["Hospital Portal"]
  Dispatch -->|8-Stage Workflow| AmbUI["Ambulance Driver Portal"]
  Alert --> Analytics["/api/analytics/dashboard + CSV"]
```
