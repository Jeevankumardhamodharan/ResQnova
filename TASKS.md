# ResQ-Nova — Development Progress Checklist (`TASKS.md`)

**Project:** ResQ-Nova  
**Hackathon:** Road Safety Hackathon 2027 — IIT Madras  
**Team:** Nova Minds (Jeevan Kumar D, Naveen SK)

## Phase 1 — Requirement Analysis & Scaffolding
- [x] Read and analyze `ResQ-Nova Road Safety Hackathon 2027.pdf` (9 slides)
- [x] Inspect workspace and preserve existing files in `srmist/`
- [x] Create modular `resq-nova/` repository structure
- [x] Verify Node.js (`v26.13.0`), npm (`11.20.0`), uv (`0.11.22`), Python (`3.14.6`), Git (`2.54.0`)
- [x] Create `.env.example`, `.gitignore`, `docker-compose.yml`, and Mosquitto MQTT config

## Phase 2 — Backend, Database & Real-Time Engine (`backend/`)
- [x] Core config, security (Scrypt, JWT, HMAC-SHA256 signing, Fernet encryption, rate limiting)
- [x] SQLAlchemy database models (19 required tables, UUID PKs, FKs, indexes) — SQLite default + PostgreSQL/PostGIS config
- [x] Alembic migration configuration
- [x] Pydantic v2 request/response DTO schemas
- [x] Consistent fictional Chennai seed dataset (20 riders, 10 hospitals, 15 ambulances, 50 historical + 5 active incidents, relay devices)
- [x] Auth APIs (register, login, logout, me, refresh, dev-only demo login)
- [x] Incidents APIs (create w/ idempotency dedup, filter, detail, status transitions, cancel, resolve, timeline)
- [x] Ambulances APIs (list, available, nearest, atomic assign blocking concurrent double-booking, location, 8-stage workflow)
- [x] Hospitals APIs (list, availability, capability-filtered & ETA-ranked recommendation, accept/decline w/ alternatives)
- [x] Relay APIs (3-level: Online/MQTT, Mock SMS, Offline P2P w/ dedup, TTL, max hops, Fernet envelope, HMAC)
- [x] ML inference, info, and real evaluation metrics APIs
- [x] Analytics APIs (dynamic KPIs, trends, hotspots, channels, separate pilot targets, CSV export)
- [x] Simulation & safe demo-data reset APIs
- [x] WebSocket live hub & MQTT adapter w/ in-process fallback
- [x] Backend automated tests (`pytest`)

## Phase 3 — Machine Learning Pipeline (`machine-learning/`)
- [x] Reproducible synthetic dataset (`3,270` samples, `1,090` ride sessions, 5 classes + 6 non-crash scenarios)
- [x] Leakage-free session-grouped train/val/test split
- [x] Pure-NumPy trainer & evaluator comparing Nearest Centroid, Softmax LogReg, and Lightweight MLP (`14→32→16→5`)
- [x] Saved actual metrics (`machine-learning/evaluation/metrics.json`) & model weights (`machine-learning/models/crash_severity_model.json`)
- [x] Documented Windows Application Control block on scikit-learn Cython DLLs & Python 3.14 TF wheel availability

## Phase 4 — Design System & Frontend (`frontend/`)
- [x] React 18 + TypeScript + Vite + Tailwind CSS setup
- [x] Dark-first design system (`#0B1220`, `#172033`, `#2563EB`, `#EF4444`, `#10B981`, `#F59E0B`, `#06B6D4`) + light theme toggle
- [x] Original ResQ-Nova SVG logo (shield + pin + road + heartbeat)
- [x] Public Landing Page (14 sections, interactive SVG preview, cited PDF stats, pilot targets)
- [x] Auth pages (Login, Register, password toggle, dev-only 1-click demo login for all 5 roles)
- [x] Command Centre Layout (collapsible sidebar, top bar w/ IST clock, search, WS status, notifications, theme switch)
- [x] Overview Dashboard (6 dynamic KPIs, ~65% Leaflet map w/ offline grid fallback + ~35% incoming alerts, charts/table)
- [x] Live Emergency Map, Active Incidents & Detail modal, Ambulances & Driver Mobile Console, Hospitals & Admin Console
- [x] Offline Emergency Relay Visualizer (animated nodes A→B→C→Server→Dispatcher)
- [x] Rider Mobile Simulator (20s circular SVG confirmation countdown, I Am Safe, Send SOS Now)
- [x] Crash Detection ML page & Accident Simulation Centre (15 scenarios + 20-step Complete Emergency Demo)
- [x] Analytics & Reporting (CSV + print/PDF), Alert History, Audit Logs, User Management, Settings
- [x] Production build (`tsc --noEmit && vite build`) verified green
- [x] Vitest unit tests passing

## Phase 5 — Native Android Application (`android/`)
- [x] Kotlin + Jetpack Compose project & Gradle config
- [x] Foreground sensor monitoring service, Room offline queue, Google Nearby relay manager, TFLite wrapper
- [ ] Physical device field testing (requires Android Studio + 2+ physical phones)

## Phase 6 — Documentation & Deliverables
- [x] Mermaid diagrams (`docs/diagrams/architecture.md`)
- [x] 2-minute demo script & judge Q&A (`docs/DEMO_AND_JUDGES.md`)
- [x] `scripts/start-demo.ps1` & `scripts/seed-data.py`
- [x] `README.md`, `FINAL_REPORT.md`, `TASKS.md`
