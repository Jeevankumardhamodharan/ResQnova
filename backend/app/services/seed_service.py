"""Consistent fictional Chennai seed data for ResQ-Nova prototype demonstration."""
from __future__ import annotations

import random
from datetime import datetime, timedelta, timezone
from typing import Dict

from sqlalchemy.orm import Session

from app.core.security import hash_password, sign_emergency_payload
from app.models.entities import (
    Ambulance,
    AmbulanceAssignment,
    AuditLog,
    Device,
    EmergencyAlert,
    EmergencyContact,
    Hospital,
    HospitalAvailability,
    HospitalRequest,
    Incident,
    IncidentStatusHistory,
    Notification,
    RelayEvent,
    Ride,
    Rider,
    Role,
    SensorSummary,
    SimulationSession,
    User,
)
from app.utils.geo import estimate_eta_minutes, estimate_road_distance_km, interpolate_route

CHENNAI_CORRIDORS = [
    ("OMR IT Expressway — Sholinganallur", "OMR Corridor", 12.9010, 80.2279),
    ("OMR — Navalur Junction", "OMR Corridor", 12.8469, 80.2265),
    ("OMR — Thoraipakkam", "OMR Corridor", 12.9382, 80.2367),
    ("ECR — Thiruvanmiyur", "ECR Corridor", 12.9830, 80.2594),
    ("ECR — Kovalam Highway", "ECR Corridor", 12.7897, 80.2504),
    ("ECR — Akkarai Bend", "ECR Corridor", 12.9041, 80.2498),
    ("Tambaram GST Flyover", "Tambaram / GST", 12.9249, 80.1000),
    ("Chromepet — GST Road", "Tambaram / GST", 12.9516, 80.1462),
    ("Guindy Kathipara Interchange", "Guindy Hub", 13.0067, 80.2030),
    ("Velachery Bypass Road", "Guindy Hub", 12.9815, 80.2180),
    ("Sriperumbudur NH-48 Blackspot", "Chennai-Bengaluru NH-48", 12.9675, 79.9419),
    ("Poonamallee High Road — NH-48", "Chennai-Bengaluru NH-48", 13.0473, 80.0945),
    ("Porur Toll Junction", "Chennai-Bengaluru NH-48", 13.0382, 80.1565),
    ("Kanchipuram Approach — NH-48", "Chennai-Bengaluru NH-48", 12.8902, 79.7760),
    ("Perungalathur Signal", "Tambaram / GST", 12.9052, 80.0938),
]

DEMO_HOSPITALS = [
    ("HOSP-01", "Madras Metropolitan Trauma Centre (Demo)", "OMR Corridor", "Sholinganallur Main Rd, OMR", 12.9125, 80.2286, "Level 1", True, True, True, True, True, "Accepting", 18, 60, 6, 16, 5, True, True, True, "Trauma, Neuro, Ortho, Cardiac"),
    ("HOSP-02", "Coromandel Emergency & Neuro Institute (Demo)", "Guindy Hub", "Mount Rd, Guindy", 13.0098, 80.2121, "Level 1", True, True, True, True, True, "Accepting", 14, 55, 5, 14, 4, True, True, True, "Trauma, Neuro, Ortho"),
    ("HOSP-03", "Bayfront Medical Trauma Hub (Demo)", "ECR Corridor", "East Coast Rd, Thiruvanmiyur", 12.9762, 80.2602, "Level 1", True, True, True, False, True, "Limited", 6, 42, 2, 10, 2, True, True, True, "Trauma, Neuro, Ortho"),
    ("HOSP-04", "South Chennai Apex Hospital (Demo)", "Tambaram / GST", "GST Road, Tambaram", 12.9288, 80.1180, "Level 2", True, False, True, False, True, "Accepting", 22, 48, 4, 10, 3, True, False, True, "Trauma, Ortho, General Surgery"),
    ("HOSP-05", "NH-48 Corridor Trauma & Critical Care (Demo)", "Chennai-Bengaluru NH-48", "Sriperumbudur Bypass", 12.9742, 79.9610, "Level 1", True, True, True, False, True, "Accepting", 11, 45, 4, 12, 3, True, True, True, "Trauma, Neuro, Vascular"),
    ("HOSP-06", "Pallava Care Multi-Speciality (Demo)", "Tambaram / GST", "Chromepet Main Rd", 12.9554, 80.1415, "Level 2", True, False, True, True, True, "Accepting", 15, 40, 3, 8, 2, True, False, True, "Ortho, Cardiac, ED"),
    ("HOSP-07", "Poonamallee Highway Medical (Demo)", "Chennai-Bengaluru NH-48", "NH-48, Poonamallee", 13.0510, 80.1040, "Level 2", True, True, True, False, True, "Limited", 5, 36, 1, 8, 1, True, True, False, "Trauma, Neuro"),
    ("HOSP-08", "Kelambakkam Coastal Clinic (Demo)", "OMR Corridor", "Old Mahabalipuram Rd, Kelambakkam", 12.7905, 80.2202, "Level 3", False, False, True, False, False, "Accepting", 9, 24, 0, 2, 0, False, False, True, "Stabilization, Ortho"),
    ("HOSP-09", "Porur Integrated Trauma Wing (Demo)", "Chennai-Bengaluru NH-48", "Mount Poonamallee Rd, Porur", 13.0332, 80.1591, "Level 1", True, True, True, True, True, "Diverting", 2, 65, 0, 18, 0, False, True, True, "ED Currently Diverting"),
    ("HOSP-10", "Adyar Riverfront General Hospital (Demo)", "ECR Corridor", "Sardar Patel Rd, Adyar", 13.0012, 80.2565, "General", False, False, True, False, True, "Accepting", 16, 38, 1, 4, 1, False, False, True, "General ED, Minor Trauma"),
]

DRIVER_NAMES = [
    "Karthik Raja", "Senthil Murugan", "Prakash Vel", "Arun Balaji", "Manikandan S",
    "Dinesh Kumar", "Saravanan R", "Vigneshwaran T", "Muthu Krishnan", "Suresh Babu",
    "Gopi Nathan", "Balamurugan P", "Harishankar V", "Rajesh Kannan", "Selvamani D",
]

RIDER_NAMES = [
    "Arjun Krishnan", "Priya Darshini", "Vikram Sundar", "Meenakshi R", "Rohan Nair",
    "Divya Bharathi", "Surya Prakash", "Ananya Subramanian", "Deepak Mohan", "Kavya Ramesh",
    "Nitin Jayaram", "Shruti Venkatesh", "Ashwin Kumar", "Lakshmi Narayanan", "Harini S",
    "Siddharth Menon", "Revathi P", "Gautham Raj", "Swetha Balasubramanian", "Manoj Vijay",
]

DEMO_ACCOUNTS = [
    ("dispatcher@resqnova.demo", "Meera Shankar (Dispatcher)", "dispatcher", "+91-98400-10001", None),
    ("rider@resqnova.demo", "Arjun Krishnan (Rider)", "rider", "+91-98400-10002", None),
    ("driver@resqnova.demo", "Karthik Raja (Ambulance Driver)", "ambulance_driver", "+91-98400-10003", None),
    ("hospital@resqnova.demo", "Dr. Anandhi Rao (Hospital Admin)", "hospital_admin", "+91-98400-10004", "HOSP-01"),
    ("admin@resqnova.demo", "Jeevan Kumar (System Admin)", "system_admin", "+91-98400-10005", None),
]

DEMO_PASSWORD = "DemoPassword@2027"


def seed_database(db: Session, force_reset_demo: bool = False) -> Dict[str, int]:
    """Idempotent seed of realistic fictional Chennai emergency ecosystem data."""
    if force_reset_demo:
        # Clear demo data in FK-safe order
        db.query(SimulationSession).delete()
        db.query(IncidentStatusHistory).delete()
        db.query(AuditLog).delete()
        db.query(Notification).delete()
        db.query(HospitalRequest).delete()
        db.query(AmbulanceAssignment).delete()
        db.query(RelayEvent).delete()
        db.query(EmergencyAlert).delete()
        db.query(SensorSummary).delete()
        db.query(Incident).filter(Incident.is_demo == True).delete()
        db.query(Ride).filter(Ride.is_demo == True).delete()
        db.query(Device).filter(Device.is_demo == True).delete()
        db.query(EmergencyContact).delete()
        db.query(Rider).filter(Rider.is_demo == True).delete()
        db.query(Ambulance).filter(Ambulance.is_demo == True).delete()
        db.query(HospitalAvailability).delete()
        db.query(Hospital).filter(Hospital.is_demo == True).delete()
        db.query(User).filter(User.is_demo == True).delete()
        db.commit()

    # Always ensure roles exist
    role_specs = [
        ("rider", "Rider", "Two-wheeler rider using mobile crash protection & SOS."),
        ("dispatcher", "Emergency Dispatcher", "Command centre operator managing alerts, ambulances & hospital routing."),
        ("ambulance_driver", "Ambulance Driver", "Field responder executing route navigation and patient transport."),
        ("hospital_admin", "Hospital Administrator", "Trauma centre coordinator managing ED/ICU capacity and pre-alerts."),
        ("system_admin", "System Administrator", "Platform administrator overseeing security, users, audit logs & demo data."),
    ]
    roles: Dict[str, Role] = {}
    for name, display, desc in role_specs:
        r = db.query(Role).filter(Role.name == name).first()
        if not r:
            r = Role(name=name, display_name=display, description=desc)
            db.add(r)
            db.flush()
        roles[name] = r

    # Skip if already seeded
    if db.query(Hospital).count() >= 10 and db.query(Incident).count() >= 50:
        return {"status": 0, "already_seeded": 1}

    rng = random.Random(2027)
    now = datetime.now(timezone.utc)

    # 1. Seed Hospitals + Availability
    hospitals: Dict[str, Hospital] = {}
    for spec in DEMO_HOSPITALS:
        (
            code, name, corridor, addr, lat, lng, level,
            ct, neuro, ortho, cardiac, blood,
            ed_status, beds, total_beds, icu, total_icu, vents,
            trauma_rdy, neuro_call, ortho_call, summary,
        ) = spec
        h = Hospital(
            hospital_code=code,
            name=name,
            corridor=corridor,
            address=addr,
            latitude=lat,
            longitude=lng,
            trauma_level=level,
            has_ct_mri=ct,
            has_neurosurgery=neuro,
            has_orthopedics=ortho,
            has_cardiac_trauma=cardiac,
            has_blood_bank=blood,
            contact_phone_mock=f"044-2999-{code[-2:]}00 (DEMO)",
            is_demo=True,
        )
        db.add(h)
        db.flush()
        avail = HospitalAvailability(
            hospital_id=h.id,
            ed_status=ed_status,
            available_beds=beds,
            total_beds=total_beds,
            icu_available=icu,
            icu_total=total_icu,
            ventilators_available=vents,
            trauma_team_ready=trauma_rdy,
            neurologist_on_call=neuro_call,
            orthopedist_on_call=ortho_call,
            specialists_summary=summary,
            updated_at=now - timedelta(minutes=rng.randint(1, 14)),
        )
        db.add(avail)
        hospitals[code] = h

    # 2. Seed Demo Users
    demo_pw_hash = hash_password(DEMO_PASSWORD)
    users_by_role: Dict[str, User] = {}
    for email, full_name, role_name, phone, hosp_code in DEMO_ACCOUNTS:
        u = User(
            email=email,
            full_name=full_name,
            phone=phone,
            password_hash=demo_pw_hash,
            role_id=roles[role_name].id,
            hospital_id=hospitals[hosp_code].id if hosp_code else None,
            is_active=True,
            is_demo=True,
        )
        db.add(u)
        db.flush()
        users_by_role[role_name] = u

    # 3. Seed 20 Riders + Emergency Contacts + Devices + Rides
    blood_groups = ["O+", "A+", "B+", "AB+", "O-", "B-"]
    riders: list[Rider] = []
    devices: list[Device] = []
    for idx, name in enumerate(RIDER_NAMES, start=1):
        corridor_loc = CHENNAI_CORRIDORS[(idx - 1) % len(CHENNAI_CORRIDORS)]
        rider = Rider(
            user_id=users_by_role["rider"].id if idx == 1 else None,
            rider_code=f"RDR-{idx:03d}",
            full_name=name,
            phone=f"+91-98410-{20000 + idx}",
            vehicle_number=f"TN-07-RN-{1000 + idx * 17}",
            vehicle_type="Motorcycle" if idx % 4 != 0 else "Scooter",
            blood_group=blood_groups[idx % len(blood_groups)],
            medical_notes_restricted="Demo profile: No known allergies" if idx % 3 else "Demo profile: Mild asthma",
            consent_location_sharing=True,
            consent_nearby_relay=True,
            is_demo=True,
        )
        db.add(rider)
        db.flush()
        riders.append(rider)

        db.add(
            EmergencyContact(
                rider_id=rider.id,
                name=f"{name.split()[0]}'s Family Contact",
                relationship_label="Parent" if idx % 2 else "Spouse",
                phone=f"+91-94440-{30000 + idx}",
                notify_sms=True,
                is_primary=True,
            )
        )
        dev = Device(
            device_code=f"DEV-RN-{idx:03d}",
            rider_id=rider.id,
            device_name=f"Android Phone #{idx:02d} (Simulated)",
            device_role="rider" if idx <= 12 else "relay_peer",
            platform="Android (Simulated)",
            os_version=rng.choice(["Android 13", "Android 14", "Android 15"]),
            battery_level=rng.randint(34, 98),
            internet_available=idx % 5 != 0,
            cellular_available=idx % 7 != 0,
            nearby_enabled=True,
            latitude=corridor_loc[2] + rng.uniform(-0.015, 0.015),
            longitude=corridor_loc[3] + rng.uniform(-0.015, 0.015),
            last_seen_at=now - timedelta(seconds=rng.randint(5, 180)),
            is_demo=True,
        )
        db.add(dev)
        db.flush()
        devices.append(dev)

        db.add(
            Ride(
                rider_id=rider.id,
                device_id=dev.id,
                status="active" if idx <= 4 else "completed",
                started_at=now - timedelta(minutes=rng.randint(15, 240)),
                ended_at=None if idx <= 4 else now - timedelta(minutes=rng.randint(5, 60)),
                distance_km=round(rng.uniform(4.2, 34.8), 1),
                avg_speed_kmh=round(rng.uniform(32, 64), 1),
                max_speed_kmh=round(rng.uniform(52, 88), 1),
                start_location=corridor_loc[0],
                start_lat=corridor_loc[2],
                start_lng=corridor_loc[3],
                is_demo=True,
            )
        )

    # Extra dedicated nearby relay nodes for visualizer
    relay_nodes = [
        ("RELAY-NODE-A", "Nearby Device A (Commuter)", 12.9055, 80.2281, False, False),
        ("RELAY-NODE-B", "Nearby Device B (Delivery Rider)", 12.9098, 80.2294, False, True),
        ("RELAY-NODE-C", "Connected Device C (Car Commuter)", 12.9140, 80.2308, True, True),
    ]
    for code, label, lat, lng, net, cell in relay_nodes:
        db.add(
            Device(
                device_code=code,
                device_name=label,
                device_role="relay_peer",
                platform="Android Nearby (Simulated)",
                battery_level=rng.randint(58, 94),
                internet_available=net,
                cellular_available=cell,
                nearby_enabled=True,
                latitude=lat,
                longitude=lng,
                last_seen_at=now,
                is_demo=True,
            )
        )

    # 4. Seed 15 Ambulances across Chennai corridors
    amb_stations = [
        ("Sholinganallur Depot", 12.8992, 80.2261, "ALS"),
        ("Thoraipakkam Post", 12.9410, 80.2345, "ALS"),
        ("Thiruvanmiyur Station", 12.9858, 80.2610, "Trauma Van"),
        ("Guindy Fire & Amb Base", 13.0085, 80.2055, "ALS"),
        ("Tambaram West Base", 12.9272, 80.1052, "ALS"),
        ("Chromepet Standby", 12.9501, 80.1419, "BLS"),
        ("Sriperumbudur NH-48 Post", 12.9688, 79.9510, "Trauma Van"),
        ("Poonamallee Highway Base", 13.0462, 80.1008, "ALS"),
        ("Porur Flyover Standby", 13.0398, 80.1538, "BLS"),
        ("Velachery MRTS Hub", 12.9792, 80.2212, "ALS"),
        ("Navalur Toll Plaza", 12.8492, 80.2280, "ALS"),
        ("Kovalam ECR Outpost", 12.7960, 80.2491, "BLS"),
        ("Perungalathur Junction", 12.9070, 80.0972, "BLS"),
        ("Adyar Signal Standby", 13.0040, 80.2528, "ALS"),
        ("Kanchipuram NH-48 Unit", 12.8940, 79.7950, "Trauma Van"),
    ]
    ambulances: list[Ambulance] = []
    for idx, (station, lat, lng, atype) in enumerate(amb_stations, start=1):
        equip = ["Defibrillator", "Oxygen", "Spine Board", "Trauma Kit", "Ventilator"] if atype != "BLS" else ["Oxygen", "First Aid", "Spine Board"]
        amb = Ambulance(
            vehicle_code=f"AMB-{idx:02d}",
            registration_number=f"TN-01-G-{4100 + idx}",
            ambulance_type=atype,
            driver_name=DRIVER_NAMES[idx - 1],
            driver_phone=f"+91-94450-{40000 + idx}",
            driver_user_id=users_by_role["ambulance_driver"].id if idx == 1 else None,
            station_name=station,
            latitude=lat,
            longitude=lng,
            status="Available",
            equipment_list=equip,
            active_incident_id=None,
            is_demo=True,
        )
        db.add(amb)
        db.flush()
        ambulances.append(amb)

    # 5. Seed 50 Historical Incidents (past 30 days)
    severities = ["Minor", "Moderate", "Severe", "Critical"]
    sev_weights = [0.22, 0.34, 0.28, 0.16]
    channels = [
        ("Internet (FastAPI/MQTT)", 1, 0),
        ("Internet (FastAPI/MQTT)", 1, 0),
        ("SMS Fallback (Simulated)", 2, 0),
        ("Offline Nearby Relay (Simulated)", 3, 2),
        ("Offline Nearby Relay (Simulated)", 3, 3),
    ]
    hosp_list = list(hospitals.values())

    for idx in range(1, 51):
        loc_name, corridor, lat, lng = rng.choice(CHENNAI_CORRIDORS)
        lat += rng.uniform(-0.012, 0.012)
        lng += rng.uniform(-0.012, 0.012)
        sev = rng.choices(severities, weights=sev_weights, k=1)[0]
        channel, level, hops = rng.choice(channels)
        rider = rng.choice(riders)
        dev = devices[riders.index(rider)]
        days_ago = rng.randint(1, 29)
        det_time = now - timedelta(days=days_ago, hours=rng.randint(0, 22), minutes=rng.randint(0, 59))
        is_cancelled = idx % 10 == 0
        dispatch_sec = rng.randint(28, 95) if not is_cancelled else 0
        arrival_min = rng.randint(18, 68)
        hosp = rng.choice(hosp_list[:7])
        amb = rng.choice(ambulances)

        inc = Incident(
            incident_code=f"INC-H{idx:04d}",
            idempotency_key=f"seed-hist-{idx:04d}",
            rider_id=rider.id,
            device_id=dev.id,
            title=f"{sev} impact detected — {loc_name}",
            description="Historical synthetic incident record seeded for analytics and reporting.",
            location_name=loc_name,
            corridor=corridor,
            latitude=round(lat, 6),
            longitude=round(lng, 6),
            severity=sev,
            severity_score={"Minor": 0.28, "Moderate": 0.56, "Severe": 0.78, "Critical": 0.94}[sev],
            status="cancelled_safe" if is_cancelled else "resolved",
            alert_source="On-Device ML (Simulated)",
            transmission_method=channel,
            relay_hops=hops,
            assigned_ambulance_id=None if is_cancelled else amb.id,
            selected_hospital_id=None if is_cancelled else hosp.id,
            detected_at=det_time,
            alert_generated_at=det_time + timedelta(seconds=20),
            dispatched_at=None if is_cancelled else det_time + timedelta(seconds=dispatch_sec),
            hospital_accepted_at=None if is_cancelled else det_time + timedelta(seconds=dispatch_sec + 45),
            hospital_arrived_at=None if is_cancelled else det_time + timedelta(minutes=arrival_min),
            resolved_at=None if is_cancelled else det_time + timedelta(minutes=arrival_min + 12),
            is_synthetic_timing=True,
            is_demo=True,
            created_at=det_time,
        )
        db.add(inc)
        db.flush()

        impact_g = {"Minor": 3.1, "Moderate": 4.9, "Severe": 6.8, "Critical": 9.2}[sev] + rng.uniform(-0.4, 0.5)
        db.add(
            SensorSummary(
                incident_id=inc.id,
                accel_x=round(rng.uniform(-impact_g * 5, impact_g * 5), 2),
                accel_y=round(rng.uniform(-impact_g * 4, impact_g * 4), 2),
                accel_z=round(rng.uniform(2.0, 14.0), 2),
                accel_magnitude=round(impact_g * 9.81, 2),
                gyro_x=round(rng.uniform(-180, 180), 1),
                gyro_y=round(rng.uniform(-220, 220), 1),
                gyro_z=round(rng.uniform(-140, 140), 1),
                impact_magnitude_g=round(impact_g, 2),
                sudden_deceleration=round(impact_g * 4.2, 2),
                gps_speed_kmh=round(rng.uniform(28, 86), 1),
                speed_variation=round(rng.uniform(22, 65), 1),
                orientation_change_deg=round(rng.uniform(35, 165), 1),
                device_tilt_deg=round(rng.uniform(42, 88), 1),
                post_impact_inactivity_sec=round(rng.uniform(3, 45), 1),
                ml_model_name="RandomForest-v1",
                ml_confidence=round(rng.uniform(0.74, 0.96), 2),
                predicted_class=f"Potential {sev} Crash",
                is_experimental_estimate=True,
                captured_at=det_time,
            )
        )

        pkt_id = f"PKT-H{idx:04d}"
        payload = {"incident_code": inc.incident_code, "lat": inc.latitude, "lng": inc.longitude, "severity": sev}
        db.add(
            EmergencyAlert(
                alert_code=f"ALT-H{idx:04d}",
                incident_id=inc.id,
                packet_id=pkt_id,
                transmission_level=level,
                channel=channel,
                payload_json=payload,
                signature_hmac=sign_emergency_payload(payload),
                signature_verified=True,
                delivery_status="acknowledged" if not is_cancelled else "duplicate_ignored",
                hop_count=hops,
                family_notified_mock=not is_cancelled,
                bystanders_notified_mock=not is_cancelled and sev in ("Severe", "Critical"),
                created_at=det_time + timedelta(seconds=20),
                acknowledged_at=det_time + timedelta(seconds=28),
            )
        )
        if hops > 0:
            for hop in range(1, hops + 1):
                db.add(
                    RelayEvent(
                        incident_id=inc.id,
                        packet_id=pkt_id,
                        from_node="Accident Device" if hop == 1 else f"Nearby Device {chr(63 + hop)}",
                        to_node=f"Nearby Device {chr(64 + hop)}" if hop < hops else "Emergency Server",
                        hop_number=hop,
                        transport="Nearby Connections (Simulated)",
                        status="delivered" if hop == hops else "forwarded",
                        latency_ms=rng.randint(85, 320),
                        notes="Historical synthetic relay hop",
                        is_simulated=True,
                        created_at=det_time + timedelta(seconds=20 + hop * 2),
                    )
                )

    # 6. Seed 5 Active Incidents across Chennai corridors
    active_specs = [
        ("INC-2027-0101", "Critical", "Sriperumbudur NH-48 Blackspot", "Chennai-Bengaluru NH-48", 12.9675, 79.9419, "Offline Nearby Relay (Simulated)", 3, "en_route", ambulances[6], hospitals["HOSP-05"], 9.4),
        ("INC-2027-0102", "Severe", "OMR IT Expressway — Sholinganallur", "OMR Corridor", 12.9010, 80.2279, "Offline Nearby Relay (Simulated)", 2, "alerted", None, None, 7.1),
        ("INC-2027-0103", "Moderate", "Tambaram GST Flyover", "Tambaram / GST", 12.9249, 80.1000, "SMS Fallback (Simulated)", 0, "dispatched", ambulances[4], hospitals["HOSP-04"], 4.8),
        ("INC-2027-0104", "Severe", "ECR — Akkarai Bend", "ECR Corridor", 12.9041, 80.2498, "Internet (FastAPI/MQTT)", 0, "en_route_hospital", ambulances[0], hospitals["HOSP-01"], 6.6),
        ("INC-2027-0105", "Minor", "Guindy Kathipara Interchange", "Guindy Hub", 13.0067, 80.2030, "Internet (FastAPI/MQTT)", 0, "alerted", None, None, 3.2),
    ]
    for i, (code, sev, loc, corr, lat, lng, channel, hops, status, amb, hosp, gforce) in enumerate(active_specs):
        rider = riders[i]
        dev = devices[i]
        det_time = now - timedelta(minutes=12 - i * 2)
        inc = Incident(
            incident_code=code,
            idempotency_key=f"seed-active-{code}",
            rider_id=rider.id,
            device_id=dev.id,
            title=f"{sev} crash alert — {loc}",
            description="Active demonstration incident awaiting/in emergency response lifecycle.",
            location_name=loc,
            corridor=corr,
            latitude=lat,
            longitude=lng,
            severity=sev,
            severity_score={"Minor": 0.31, "Moderate": 0.58, "Severe": 0.81, "Critical": 0.95}[sev],
            status=status,
            alert_source="On-Device ML (Simulated)",
            transmission_method=channel,
            relay_hops=hops,
            assigned_ambulance_id=amb.id if amb else None,
            selected_hospital_id=hosp.id if hosp else None,
            detected_at=det_time,
            alert_generated_at=det_time + timedelta(seconds=20),
            dispatched_at=(det_time + timedelta(seconds=42)) if amb else None,
            hospital_accepted_at=(det_time + timedelta(seconds=95)) if hosp else None,
            is_synthetic_timing=True,
            is_demo=True,
            created_at=det_time,
        )
        db.add(inc)
        db.flush()

        db.add(
            SensorSummary(
                incident_id=inc.id,
                accel_x=round(gforce * 5.2, 2),
                accel_y=round(-gforce * 3.1, 2),
                accel_z=4.2,
                accel_magnitude=round(gforce * 9.81, 2),
                gyro_x=145.2,
                gyro_y=-192.4,
                gyro_z=68.0,
                impact_magnitude_g=gforce,
                sudden_deceleration=round(gforce * 4.5, 2),
                gps_speed_kmh=68.0 if sev in ("Critical", "Severe") else 42.0,
                speed_variation=54.0,
                orientation_change_deg=118.0,
                device_tilt_deg=76.5,
                post_impact_inactivity_sec=22.4,
                ml_model_name="RandomForest-v1",
                ml_confidence=0.91 if sev in ("Critical", "Severe") else 0.83,
                predicted_class=f"Potential {sev} Crash",
                is_experimental_estimate=True,
                captured_at=det_time,
            )
        )

        pkt_id = f"PKT-{code}"
        payload = {"incident_code": code, "lat": lat, "lng": lng, "severity": sev}
        db.add(
            EmergencyAlert(
                alert_code=f"ALT-{code}",
                incident_id=inc.id,
                packet_id=pkt_id,
                transmission_level=3 if "Relay" in channel else (2 if "SMS" in channel else 1),
                channel=channel,
                payload_json=payload,
                signature_hmac=sign_emergency_payload(payload),
                signature_verified=True,
                delivery_status="acknowledged",
                hop_count=hops,
                family_notified_mock=True,
                bystanders_notified_mock=sev in ("Critical", "Severe"),
                created_at=det_time + timedelta(seconds=20),
                acknowledged_at=det_time + timedelta(seconds=25),
            )
        )

        if hops > 0:
            hop_nodes = ["Accident Device", "Nearby Device A", "Nearby Device B", "Connected Device C", "Emergency Server"]
            for h_idx in range(1, min(hops + 1, len(hop_nodes))):
                db.add(
                    RelayEvent(
                        incident_id=inc.id,
                        packet_id=pkt_id,
                        from_node=hop_nodes[h_idx - 1],
                        to_node=hop_nodes[h_idx] if h_idx < hops else "Emergency Server",
                        hop_number=h_idx,
                        transport="Nearby Connections (Simulated)",
                        status="delivered" if h_idx == hops else "forwarded",
                        latency_ms=145 + h_idx * 42,
                        notes=f"Hop {h_idx} relay transfer (simulated offline mesh)",
                        is_simulated=True,
                        created_at=det_time + timedelta(seconds=20 + h_idx * 3),
                    )
                )

        db.add(
            IncidentStatusHistory(
                incident_id=inc.id,
                from_status=None,
                to_status="detected",
                actor_name="On-Device ML (Simulated)",
                note=f"Impact {gforce}g classified as Potential {sev} Crash.",
                created_at=det_time,
            )
        )
        db.add(
            IncidentStatusHistory(
                incident_id=inc.id,
                from_status="detected",
                to_status="alerted",
                actor_name="ResQ-Nova Relay Engine",
                note=f"Alert transmitted via {channel}.",
                created_at=det_time + timedelta(seconds=20),
            )
        )

        if amb:
            amb.status = "En Route" if status == "en_route" else ("En Route to Hospital" if status == "en_route_hospital" else "Assigned")
            amb.active_incident_id = inc.id
            dist = estimate_road_distance_km(amb.latitude, amb.longitude, lat, lng)
            eta = estimate_eta_minutes(dist)
            route = interpolate_route(amb.latitude, amb.longitude, lat, lng)
            db.add(
                AmbulanceAssignment(
                    incident_id=inc.id,
                    ambulance_id=amb.id,
                    assigned_by_user_id=users_by_role["dispatcher"].id,
                    status=amb.status,
                    distance_km=dist,
                    eta_minutes=eta,
                    route_coords=route,
                    assigned_at=det_time + timedelta(seconds=42),
                )
            )
            db.add(
                IncidentStatusHistory(
                    incident_id=inc.id,
                    from_status="alerted",
                    to_status=status,
                    actor_name="Meera Shankar (Dispatcher)",
                    note=f"Assigned {amb.vehicle_code} ({amb.ambulance_type}); ETA ~{eta:.0f} min.",
                    created_at=det_time + timedelta(seconds=42),
                )
            )

        if hosp:
            db.add(
                HospitalRequest(
                    incident_id=inc.id,
                    hospital_id=hosp.id,
                    patient_ref=f"PT-{code[-4:]}",
                    severity=sev,
                    status="accepted",
                    recommendation_rank=1,
                    recommendation_reason=f"{hosp.trauma_level} trauma-ready with ICU beds and specialist standby.",
                    eta_minutes=11.2,
                    distance_km=7.4,
                    requested_at=det_time + timedelta(seconds=55),
                    responded_at=det_time + timedelta(seconds=95),
                )
            )

        db.add(
            Notification(
                target_role="dispatcher",
                incident_id=inc.id,
                event_type="emergency_alert_received",
                priority="critical" if sev == "Critical" else ("high" if sev == "Severe" else "warning"),
                title=f"{sev} Crash Alert — {code}",
                message=f"{loc} via {channel}. Immediate triage recommended.",
                is_read=i >= 3,
                created_at=det_time + timedelta(seconds=21),
            )
        )

    # Extra pending hospital pre-alert for hospital dashboard demo
    inc_omr = db.query(Incident).filter(Incident.incident_code == "INC-2027-0102").first()
    if inc_omr:
        db.add(
            HospitalRequest(
                incident_id=inc_omr.id,
                hospital_id=hospitals["HOSP-01"].id,
                patient_ref="PT-0102",
                severity="Severe",
                status="pending",
                recommendation_rank=1,
                recommendation_reason="Level 1 trauma-ready · ~4 min ETA (1.8 km) · 6 ICU / 18 beds · neurologist on call",
                eta_minutes=4.0,
                distance_km=1.8,
                requested_at=now - timedelta(minutes=6),
            )
        )
        db.add(
            Notification(
                target_role="hospital_admin",
                incident_id=inc_omr.id,
                event_type="hospital_pre_alert",
                priority="high",
                title="Incoming Severe Trauma Pre-Alert (PT-0102)",
                message="OMR IT Expressway — Sholinganallur. Please confirm ED & ICU readiness.",
                is_read=False,
                created_at=now - timedelta(minutes=6),
            )
        )

    # Seed Audit Logs
    audit_entries = [
        ("system.seed_initialized", "system", "demo-seed", {"hospitals": 10, "ambulances": 15, "riders": 20, "historical": 50, "active": 5}),
        ("relay.packet_verified", "emergency_alert", "PKT-INC-2027-0101", {"hops": 3, "hmac_verified": True}),
        ("ambulance.assigned", "ambulance", "AMB-07", {"incident_code": "INC-2027-0101"}),
        ("hospital.pre_alert_accepted", "hospital", "HOSP-05", {"patient_ref": "PT-0101"}),
    ]
    for action, etype, eid, details in audit_entries:
        db.add(
            AuditLog(
                actor_user_id=users_by_role["system_admin"].id,
                actor_email="admin@resqnova.demo",
                actor_role="system_admin",
                action=action,
                entity_type=etype,
                entity_id=eid,
                details=details,
                created_at=now - timedelta(minutes=5),
            )
        )

    db.add(
        SimulationSession(
            session_code="SIM-DEMO-MAIN",
            scenario_name="Severe highway collision without internet",
            status="idle",
            current_step=0,
            total_steps=20,
            playback_speed=1.0,
            internet_enabled=False,
            sms_enabled=False,
            nearby_devices_count=3,
            state_json={"ready": True},
        )
    )

    db.commit()
    return {
        "hospitals": 10,
        "ambulances": 15,
        "riders": 20,
        "historical_incidents": 50,
        "active_incidents": 5,
        "users": len(DEMO_ACCOUNTS),
    }
