# ResQ-Nova

> **"Detect the crash. Relay the alert. Route to the right trauma centre."**

**Road Safety Hackathon 2027 — IIT Madras**  
**Team:** Nova Minds (**Jeevan Kumar D**, **Naveen SK**)  
**Theme:** Emergency Care that Saves Crash Victims

ResQ-Nova is an intelligent, **offline-first**, AI-powered emergency response ecosystem prototype covering the complete lifecycle from smartphone crash detection through encrypted phone-to-phone relay, ambulance dispatch, and capability-filtered trauma hospital routing.

> **Safety & Prototype Notice:** This is a research and hackathon prototype. All hospital capacities, patient records, SMS gateways, and 112/108 ERSS interactions use safe **mock adapters and fictional Chennai demonstration data**. It never calls real emergency services or sends live SMS messages.

---

## Key Features

- **Public Landing Page:** Interactive 4-stage animated SVG crash-to-hospital preview, cited Indian road lethality trends (MoRTH 2024/2025, Oxford Human Rights Hub 2025, ThePrint 2026), pilot targets clearly separated from measurements, FAQ, and Team Nova Minds section.
- **Emergency Command Centre (`/app`):** 6 dynamic KPI cards, ~65% interactive Chennai corridor map (React Leaflet + OSM with offline SVG vector corridor fallback), ~35% incoming emergency alert queue, quick ambulance dispatch, and live WebSocket notifications.
- **Offline-First 3-Level Relay Visualizer (`/app/relay`):** Interactive simulation of Level 1 (Internet/MQTT), Level 2 (Simulated SMS fallback), and Level 3 (Encrypted P2P Nearby relay) with Fernet encryption, HMAC-SHA256 signing, TTL, max hop limits, deduplication, and add/remove device controls.
- **Rider Mobile App Simulator (`/app/rider`):** Simulated Android ride monitoring with live speed/duration/distance, manual SOS, and full-screen **20-second circular confirmation countdown** ("I Am Safe" / "Send SOS Now").
- **Accident Simulation Centre (`/app/simulator`):** 15 predefined crash and non-crash scenarios, interactive sensor sliders, live accelerometer/gyroscope/speed charts, real backend ML inference, and **"Run Complete Emergency Demo"** (20-step accelerated sequence persisting real DB records).
- **Smart Hospital Recommendation Engine (`/app/hospitals`):** Strictly filters by trauma level, ED status, ICU beds, and specialists **before** ranking eligible hospitals by ETA, headroom, and freshness. Supports pre-alerts, accept/decline (with automatic alternatives), manual overrides, and live capacity updates.
- **Ambulance Dispatch & Driver Console (`/app/ambulances`):** Nearest-available selection, concurrency lock blocking double assignment (HTTP `409`), and mobile-optimized 8-stage driver workflow.
- **AI Crash Detection & Metrics (`/app/crash-detection`):** Pure-NumPy ML pipeline comparing 3 models on a leakage-free session-grouped synthetic dataset with real confusion matrix and hard-negative false-positive evaluation.
- **Analytics & Reporting (`/app/analytics`):** Dynamic trends, severity breakdown, corridor hotspots, channel distribution, separate pilot targets, CSV export, and printable PDF view.
- **Native Android Prototype (`android/`):** Kotlin + Jetpack Compose project with Foreground Sensor Service, Room offline queue, Google Nearby Connections P2P manager, and TFLite wrapper.

---

## Technology Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Lucide React, Recharts, React Router, Zustand, Axios, Leaflet / React Leaflet, Vitest
- **Backend:** Python 3.14, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, Cryptography (Fernet + HMAC-SHA256), Scrypt, WebSockets, MQTT adapter (Mosquitto ready + in-process fallback), Alembic, Pytest
- **Database:** SQLite local fallback (zero-setup default) + PostgreSQL / PostGIS via `docker-compose.yml`
- **ML Pipeline:** Pure NumPy + Pandas (trains Nearest Centroid, Softmax Logistic Regression, and Lightweight MLP `14→32→16→5` neural network)
- **Android:** Kotlin, Jetpack Compose, SensorManager, Room, Google Nearby Connections API, TensorFlow Lite wrapper

---

## Quick Start on Windows (PowerShell)

```powershell
# From the resq-nova folder:
.\scripts\start-demo.ps1
```

Or start manually in two PowerShell terminals:

```powershell
# Terminal 1 — Backend API (http://localhost:8000 | Swagger: /docs)
cd resq-nova\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2 — Frontend Web App (http://localhost:5173)
cd resq-nova\frontend
npm run dev
```

### Demo Login Credentials (Development Mode Only)

Password for all demo accounts: `DemoPassword@2027` (or use the **one-click role buttons** on `/login`).

| Role | Email |
|---|---|
| Emergency Dispatcher | `dispatcher@resqnova.demo` |
| Rider (Mobile Sim) | `rider@resqnova.demo` |
| Ambulance Driver | `driver@resqnova.demo` |
| Hospital Admin | `hospital@resqnova.demo` |
| System Administrator | `admin@resqnova.demo` |

> Demo authentication is automatically disabled when `APP_ENV=production`.

---

## Verification & Test Commands

```powershell
# Backend automated API tests (pytest)
resq-nova\backend\.venv\Scripts\python.exe -m pytest resq-nova\backend\tests\test_api.py -v

# Retrain & evaluate synthetic ML pipeline
resq-nova\backend\.venv\Scripts\python.exe resq-nova\machine-learning\training\train_models.py

# Frontend unit tests (Vitest)
npm --prefix resq-nova\frontend run test

# Frontend TypeScript check & production build
npm --prefix resq-nova\frontend run build
```

---

## Folder Structure

```text
resq-nova/
  frontend/           React + TypeScript + Vite web application
  backend/            FastAPI API, SQLAlchemy 19-table schema, WebSockets, MQTT adapter, pytest
  machine-learning/   Synthetic IMU+GPS dataset generator, pure-NumPy trainer, metrics & model JSON
  android/            Native Kotlin + Jetpack Compose prototype source
  infrastructure/     Dockerfiles & Mosquitto MQTT configuration
  docs/               Mermaid diagrams, 2-minute demo script, judge Q&A
  scripts/            Windows start-demo.ps1 & seed-data.py
  docker-compose.yml  PostgreSQL+PostGIS, Mosquitto, backend, frontend orchestration
```
