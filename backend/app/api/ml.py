"""Machine Learning crash severity inference & real evaluation metrics routes."""
from fastapi import APIRouter

from app.schemas.dto import SensorInput
from app.services.ml_service import ml_service

router = APIRouter(prefix="/ml", tags=["Machine Learning"])


@router.post("/predict")
def predict_crash(payload: SensorInput):
    return ml_service.predict(payload.model_dump(exclude_none=True))


@router.get("/info")
def model_info():
    return ml_service.get_info()


@router.get("/metrics")
def model_metrics():
    return ml_service.get_metrics()
