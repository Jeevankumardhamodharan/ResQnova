# ResQ-Nova — 2-Minute Demo Script, Judge Guide & Q&A

**Team Nova Minds:** Jeevan Kumar D · Naveen SK  
**Event:** Road Safety Hackathon 2027 — IIT Madras

---

## 2-Minute Hackathon Demonstration Script

| Time | Screen | What to Show & Say |
|---|---|---|
| **0:00–0:20** | Landing Page (`/`) | *"India lost 1,77,175 lives on roads in 2024, and only ~20% reach care in the golden hour. ResQ-Nova fixes the first minutes: Detect, Confirm, Relay, Route."* Click hero stages (Riding → Detect → Relay → Route). |
| **0:20–0:40** | Command Centre (`/app`) | Click **Launch Dashboard**. Point to 6 dynamic KPI cards, Chennai corridor map (65%), incoming alert queue (35%), and live IST clock + WebSocket pill. |
| **0:40–1:05** | Offline Relay Visualizer (`/app/relay`) | Toggle **Internet OFF** & **Cellular OFF**. Click **Transmit Alert Packet**. Show the encrypted packet hopping **Accident Device → Nearby A → Nearby B → Connected C → Server** with HMAC-SHA256 verification. |
| **1:05–1:30** | Rider Mobile Simulator (`/app/rider`) | Trigger **Simulate Severe Crash** to show the **20-second circular confirmation countdown**. Tap **"I Am Safe"** to cancel a false alarm, or **"Send SOS Now"** to push a live alert to the dashboard. |
| **1:30–1:55** | Accident Simulator (`/app/simulator`) | Click **Run Complete Emergency Demo** at `2x–4x` speed. Explain how all 20 steps persist real records into SQLite: ML classification → offline relay → ambulance assign → hospital pre-alert & accept → resolve. |
| **1:55–2:00** | Hospitals & ML (`/app/hospitals`, `/app/crash-detection`) | Highlight **eligibility-first hospital ranking** (top 3 with clear reasons) and **honest synthetic ML metrics** (`LightweightMLP-14-32-16-5`). |

---

## Expected Judge Q&A

1. **Q: How is this different from existing crash detection apps (iPhone/Pixel Crash Detection)?**  
   *A:* Those rely on single-device cellular/satellite connectivity and do not coordinate trauma-centre capacity. ResQ-Nova adds **offline phone-to-phone mesh relay**, **SMS fallback**, and **capability-filtered hospital pre-alerts** with zero new hardware.

2. **Q: Why didn’t you just pick the nearest hospital?**  
   *A:* Taking a critical head-trauma victim to a clinic without CT/neurosurgery or an available ICU bed wastes golden-hour minutes. Our engine **filters by required capabilities and ED status first**, then ranks eligible hospitals by ETA, headroom, and freshness.

3. **Q: Are your ML accuracy numbers real?**  
   *A:* Every metric shown in `/app/crash-detection` is computed live from our reproducible synthetic dataset (`3,270` samples, `1,090` ride sessions, zero session leakage across train/val/test). We explicitly label them as **synthetic prototype estimates**, not real-world crash accuracy.

4. **Q: What prevents fake or duplicate emergency spam?**  
   *A:* Every alert carries an `idempotency_key` and `packet_id` deduplication guard, HMAC-SHA256 signature verification, Fernet payload encryption, TTL expiry, and a max hop limit (`5`).

5. **Q: How do you handle privacy and medical data?**  
   *A:* On-device inference keeps raw motion streams local; nearby relay nodes only forward encrypted envelopes; riders opt in to location sharing and nearby relay; real medical records and 112/108 endpoints are never used in the prototype.

---

## Future Enhancements & Known Limitations

- **Real Crash Dataset Collection:** Partner with fleets/universities and instrumented test rigs to validate and retrain models on real-world IMU crash traces.
- **Physical Android Field Trial:** Run 3+ Android devices with Google Nearby Connections API on a 100 km Tamil Nadu highway corridor to measure real BLE/Wi-Fi relay latency and battery drain.
- **TFLite Quantization:** Export the neural network to `.tflite` INT8 on a Python 3.11/3.12 build pipeline and bundle inside `android/app/src/main/assets/`.
- **Authorized 112/108 ERSS & Hospital APIs:** Replace mock SMS and hospital capacity adapters only after formal government/hospital MOU authorization.
- **Database Migration to Managed PostGIS:** Activate the included `docker-compose.yml` PostgreSQL + PostGIS service for multi-district spatial indexing.
