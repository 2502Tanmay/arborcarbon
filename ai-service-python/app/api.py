"""FastAPI application for the ArborCarbon AI service (port 8001).

Endpoints
  GET  /health                      service + model availability
  GET  /models                      trained model registry
  POST /species                     trained species CNN, then PlantNet, else 503
  POST /health-assessment           trained health CNN (503 when not installed)
  POST /age-estimate                trained age regressor (503 when not installed)
  POST /quality                     OpenCV blur/exposure/resolution check
  POST /measurements                calibrated photo measurements (3 m protocol)
  POST /carbon                      Chave 2014 carbon estimate
  POST /age                         DBH growth-factor age estimate

No prediction is ever fabricated: without trained weights or a PlantNet key the
model endpoints return 503 MODEL_UNAVAILABLE.
"""
from __future__ import annotations

import os
import urllib.error
from contextlib import asynccontextmanager

from fastapi import Body, FastAPI, HTTPException
from fastapi.responses import JSONResponse

from app import allometry, imaging, inference, models, plantnet


@asynccontextmanager
async def lifespan(_: FastAPI):
    inference.reload_models()
    yield


app = FastAPI(
    title="ArborCarbon AI service",
    version="2.0.0",
    description="Species, health and age models plus image quality, photo measurements and allometry.",
    lifespan=lifespan,
)


def _unavailable(message: str) -> JSONResponse:
    return JSONResponse(status_code=503, content={"error": "MODEL_UNAVAILABLE", "message": message})


@app.get("/health")
def health():
    status = inference.status()
    return {
        "status": "UP",
        "opencv": imaging.opencv_available(),
        "plantnet_configured": plantnet.configured(),
        "torch": status["torch_available"],
        "models": status["models"],
    }


@app.get("/models")
def model_status():
    return inference.status()


@app.post("/models/reload")
def reload_models():
    return inference.reload_models()


@app.post("/species")
def identify_species(payload: dict = Body(...)):
    images = payload.get("images") or []
    if not images:
        raise HTTPException(status_code=400, detail="images are required")

    if inference.available("species"):
        try:
            return inference.predict_species(images)
        except models.ModelUnavailable as exc:
            if not plantnet.configured():
                return _unavailable(str(exc))
        except Exception as exc:  # decoding/model failure: fall back only if PlantNet is configured
            if not plantnet.configured():
                return _unavailable(f"Trained species model failed: {exc}")

    if plantnet.configured():
        try:
            return plantnet.identify(images, os.environ["PLANTNET_API_KEY"])
        except urllib.error.HTTPError as exc:
            return JSONResponse(
                status_code=502,
                content={"error": "PLANTNET_ERROR", "message": f"PlantNet returned HTTP {exc.code}"},
            )
        except Exception as exc:
            return JSONResponse(
                status_code=502,
                content={"error": "PLANTNET_UNREACHABLE", "message": str(exc)},
            )

    return _unavailable(
        "No species model is configured. Add a trained models/species.pt, or set PLANTNET_API_KEY "
        "(free key from my.plantnet.org). Enter the species manually."
    )


@app.post("/health-assessment")
def health_assessment(payload: dict = Body(...)):
    image = payload.get("data_base64")
    if not image:
        raise HTTPException(status_code=400, detail="data_base64 is required")
    if not inference.available("health"):
        return _unavailable(
            "No trained health model is installed. Add models/health.pt (see training/README.md); "
            "the backend falls back to the transparent checklist rule."
        )
    try:
        return inference.predict_health(image)
    except models.ModelUnavailable as exc:
        return _unavailable(str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not score the image: {exc}")


@app.post("/age-estimate")
def age_estimate(payload: dict = Body(...)):
    image = payload.get("data_base64")
    if not image:
        raise HTTPException(status_code=400, detail="data_base64 is required")
    if not inference.available("age"):
        return _unavailable(
            "No trained age model is installed. Add models/age.pt (see training/README.md); "
            "the DBH growth-factor estimate remains available at POST /age."
        )
    try:
        return inference.predict_age(image)
    except models.ModelUnavailable as exc:
        return _unavailable(str(exc))
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Could not score the image: {exc}")


@app.post("/quality")
def image_quality(payload: dict = Body(...)):
    data = payload.get("data_base64")
    if not data:
        raise HTTPException(status_code=400, detail="data_base64 is required")
    return imaging.quality(data)


@app.post("/measurements")
def photo_measurements(payload: dict = Body(...)):
    try:
        return imaging.estimate_photo_measurements(payload)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except RuntimeError as exc:
        return JSONResponse(
            status_code=503,
            content={"error": "AI_MEASUREMENT_SERVICE_UNAVAILABLE", "message": str(exc)},
        )


@app.post("/carbon")
def carbon(payload: dict = Body(...)):
    try:
        result = allometry.estimate_carbon(
            float(payload["dbh_cm"]),
            float(payload["height_m"]),
            payload.get("wood_density"),
            payload.get("annual_dbh_increment_cm"),
            float(payload.get("root_shoot", allometry.DEFAULT_ROOT_SHOOT)),
            float(payload.get("carbon_fraction", allometry.DEFAULT_CARBON_FRACTION)),
            bool(payload.get("species_known", True)),
            bool(payload.get("measurements_verified", False)),
        )
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    return result.to_dict()


@app.post("/age")
def age_from_dbh(payload: dict = Body(...)):
    try:
        return allometry.estimate_age(
            float(payload["dbh_cm"]), payload.get("annual_dbh_increment_cm")
        )
    except (KeyError, ValueError) as exc:
        raise HTTPException(status_code=400, detail=str(exc))
