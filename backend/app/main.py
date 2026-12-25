"""ResQ-Nova FastAPI Application Entrypoint."""
from __future__ import annotations

import logging
import time
from collections import defaultdict, deque
from contextlib import asynccontextmanager

from pathlib import Path
from fastapi import FastAPI, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from app.api import (
    analytics,
    ambulances,
    auth,
    hospitals,
    incidents,
    ml,
    relay,
    simulation,
    system,
)
from app.core.config import settings
from app.database.session import Base, SessionLocal, engine
from app.messaging.mqtt_adapter import mqtt_adapter
from app.services.seed_service import seed_database
from app.websocket.manager import ws_manager

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("resqnova")

# Simple in-memory per-IP sliding window rate limiter
_rate_buckets: dict[str, deque[float]] = defaultdict(deque)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    logger.info("Initializing ResQ-Nova database schema...")
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if settings.DEMO_MODE:
            seed_result = seed_database(db)
            logger.info("Seed check complete: %s", seed_result)
    finally:
        db.close()
    mqtt_adapter.connect()
    yield
    logger.info("Shutting down ResQ-Nova API.")


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description=(
        "Intelligent, offline-first emergency response prototype for Road Safety Hackathon 2027 "
        "(IIT Madras — Team Nova Minds). **Safety Notice:** All data, SMS gateways, and 112/108 "
        "integrations in this prototype are simulated."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list + ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def security_and_rate_limit_middleware(request: Request, call_next):
    # Skip rate limit for health/docs/websocket
    path = request.url.path
    if not path.startswith(("/health", "/docs", "/openapi.json", "/ws")):
        client_ip = request.client.host if request.client else "unknown"
        now = time.time()
        bucket = _rate_buckets[client_ip]
        while bucket and now - bucket[0] > 60.0:
            bucket.popleft()
        if len(bucket) >= settings.RATE_LIMIT_REQUESTS_PER_MINUTE:
            return JSONResponse(status_code=429, content={"detail": "Rate limit exceeded. Please retry shortly."})
        bucket.append(now)

    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["X-ResQ-Nova-Mode"] = "demo-prototype"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal error occurred. Check backend logs for details."},
    )


# Register modular API routers under /api
app.include_router(auth.router, prefix="/api")
app.include_router(incidents.router, prefix="/api")
app.include_router(ambulances.router, prefix="/api")
app.include_router(hospitals.router, prefix="/api")
app.include_router(relay.router, prefix="/api")
app.include_router(ml.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")
app.include_router(simulation.router, prefix="/api")
app.include_router(system.router, prefix="/api")


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "demo_mode": settings.DEMO_MODE,
        "websocket_clients": ws_manager.active_count,
    }


@app.get("/", include_in_schema=False)
def root():
    index_file = Path(__file__).resolve().parents[2] / "frontend" / "dist" / "index.html"
    if index_file.is_file():
        return FileResponse(str(index_file))
    return {
        "project": "ResQ-Nova",
        "tagline": "Detect the crash. Relay the alert. Route to the right trauma centre.",
        "team": "Nova Minds (Jeevan Kumar D, Naveen SK)",
        "docs": "/docs",
        "health": "/health",
    }


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        await websocket.send_json({"type": "connected", "payload": {"message": "ResQ-Nova live stream active"}})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_json({"type": "pong"})
    except WebSocketDisconnect:
        await ws_manager.disconnect(websocket)
    except Exception:
        await ws_manager.disconnect(websocket)


# Unified single-service SPA serving for Render / Railway / Cloud Run deployments
_FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if _FRONTEND_DIST.is_dir():
    _assets_dir = _FRONTEND_DIST / "assets"
    if _assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(_assets_dir)), name="assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_spa(full_path: str):
        if full_path.startswith(("api/", "docs", "redoc", "openapi.json", "health", "ws")):
            return JSONResponse(status_code=404, content={"detail": "Not found"})
        candidate = _FRONTEND_DIST / full_path
        if full_path and candidate.is_file():
            return FileResponse(str(candidate))
        return FileResponse(str(_FRONTEND_DIST / "index.html"))
