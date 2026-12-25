# ResQ-Nova — Final Project Report (`FINAL_REPORT.md`)

**Project:** ResQ-Nova — *Intelligent, Offline-First Emergency Response Ecosystem*  
**Hackathon:** Road Safety Hackathon 2027 · IIT Madras  
**Team Nova Minds:** Jeevan Kumar D, Naveen SK

---

## 1. Executive Summary

ResQ-Nova delivers a working full-stack web demonstration, real-time backend API, normalized 19-table database, reproducible machine learning pipeline, Docker/MQTT infrastructure, and native Android Kotlin/Jetpack Compose prototype demonstrating the complete road-crash emergency lifecycle across fictional Chennai corridors.

## 2. Feature Classification Matrix (Honest Disclosure)

| Feature Area | Status | Notes |
|---|---|---|
| Landing page (14 sections + interactive SVG preview) | **Implemented** | Uses cited PDF statistics; pilot targets clearly labelled |
| JWT auth, scrypt hashing, RBAC (5 roles), dev-only demo login | **Implemented & Tested** | Disabled when `APP_ENV=production` |
| 19-table relational DB (UUID PKs, FKs, indexes) | **Implemented & Tested** | SQLite local fallback default; PostgreSQL/PostGIS ready |
| Chennai seed data (20 riders, 10 hospitals, 15 ambulances, 50 historical + 5 active) | **Implemented & Tested** | Fictional demo records with safe reset endpoint |
| Incident lifecycle + idempotency deduplication | **Implemented & Tested** | Verified in `pytest` |
| Ambulance dispatch + concurrency conflict guard (`409`) | **Implemented & Tested** | Blocks double assignment of busy ambulance |
| Capability-filtered hospital recommendation + accept/decline fallback | **Implemented & Tested** | Filters trauma/ED/ICU/specialists BEFORE ETA ranking |
| Offline-first 3-level relay (Fernet encryption, HMAC-SHA256, TTL, max hops) | **Implemented (Simulated Transport)** | Browser visualizer simulates P2P hops & mock SMS |
| Real-time WebSocket hub + notification bell | **Implemented** | Reconnects automatically |
| MQTT / Mosquitto adapter | **Implemented w/ Fallback** | Uses graceful in-process fallback when broker offline |
| OSRM routing engine | **Fallback Active** | Local curved corridor interpolation by default (no external calls required) |
| Crash ML pipeline (3 models, session-grouped split) | **Experimental (Synthetic Data)** | Pure-NumPy MLP selected (`test_f1_macro=0.9687` on synthetic set) |
| Native Android app (Kotlin/Compose/Room/Nearby/TFLite) | **Source Implemented (Hardware Required)** | Requires Android Studio / Gradle & 2+ physical phones for field relay test |
| 112 / 108 ERSS, SMS gateway, family & bystander alerts | **Simulated (Mock Only)** | Safety guard blocks real emergency calls/messages |

## 3. Machine Learning Evaluation (Actual Synthetic Results)

Dataset: `3,270` synthetic IMU + GPS window summaries across `1,090` unique sessions (`2,289` train / `489` val / `492` test, strictly grouped by `session_id` to prevent data leakage).

| Model | Val Macro F1 | Test Accuracy | Test Precision | Test Recall | Test Macro F1 |
|---|---:|---:|---:|---:|---:|
| NearestCentroid-Baseline | 91.13% | 94.11% | 93.33% | 95.74% | 94.08% |
| SoftmaxLogReg-v1 | 85.83% | 89.02% | 87.59% | 88.80% | 87.80% |
| **LightweightMLP-14-32-16-5 (Selected)** | **96.33%** | **97.36%** | **96.66%** | **97.13%** | **96.87%** |

**Environment Note:** Upstream TensorFlow wheels are unavailable on Python 3.14 and `scikit-learn` Cython DLLs (`_argkmin`) were blocked by Windows Application Control on this machine. The pipeline therefore trains all 3 models cleanly in pure NumPy and exports compact JSON neural-network weights (`machine-learning/models/crash_severity_model.json`) ready for backend inference and Python 3.11/3.12 TFLite conversion.

## 4. Known Limitations

1. Synthetic sensor distributions do not capture full real-world crash physics, helmet/bag damping, or device mount variability.
2. Real multi-phone P2P forwarding via Google Nearby Connections requires physical Android devices with Bluetooth/Wi-Fi permissions.
3. No Gradle SDK / Android emulator or Mosquitto broker daemon was executed locally on this host.
4. No live government (112/108) or hospital API integration is active.
