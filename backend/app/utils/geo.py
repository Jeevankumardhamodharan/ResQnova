"""Geospatial helpers: Haversine distance, estimated road distance/time, and route interpolation."""
from __future__ import annotations

import math
from typing import List, Tuple

import httpx

from app.core.config import settings


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(r * c, 2)


def estimate_road_distance_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    # Urban/corridor winding factor vs straight-line distance
    straight = haversine_km(lat1, lon1, lat2, lon2)
    return round(max(0.4, straight * 1.28), 2)


def estimate_eta_minutes(distance_km: float, avg_speed_kmh: float = 42.0) -> float:
    return round(max(2.0, (distance_km / avg_speed_kmh) * 60.0), 1)


def interpolate_route(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
    steps: int = 18,
) -> List[List[float]]:
    """Generate a smooth gently-curved local fallback route polyline ([[lat, lng], ...])."""
    points: List[List[float]] = []
    # Add subtle lateral curvature so routes look road-like rather than rigid laser lines
    mid_offset_lat = (lon2 - lon1) * 0.08
    mid_offset_lon = -(lat2 - lat1) * 0.08
    for i in range(steps + 1):
        t = i / steps
        curve = math.sin(math.pi * t)
        lat = lat1 + (lat2 - lat1) * t + mid_offset_lat * curve
        lon = lon1 + (lon2 - lon1) * t + mid_offset_lon * curve
        points.append([round(lat, 6), round(lon, 6)])
    return points


def get_route_with_fallback(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
) -> Tuple[List[List[float]], float, float, str]:
    """Return (coords, distance_km, eta_min, source). Uses OSRM if explicitly enabled and reachable."""
    if settings.ENABLE_EXTERNAL_OSRM:
        try:
            url = f"{settings.OSRM_BASE_URL}/route/v1/driving/{lon1},{lat1};{lon2},{lat2}?overview=full&geometries=geojson"
            with httpx.Client(timeout=3.5) as client:
                resp = client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    routes = data.get("routes") or []
                    if routes:
                        r = routes[0]
                        coords = [[pt[1], pt[0]] for pt in r["geometry"]["coordinates"]]
                        dist_km = round(r["distance"] / 1000.0, 2)
                        eta_min = round(max(1.5, r["duration"] / 60.0), 1)
                        return coords, dist_km, eta_min, "OSRM"
        except Exception:
            pass

    dist_km = estimate_road_distance_km(lat1, lon1, lat2, lon2)
    eta_min = estimate_eta_minutes(dist_km)
    coords = interpolate_route(lat1, lon1, lat2, lon2)
    return coords, dist_km, eta_min, "local-fallback"
