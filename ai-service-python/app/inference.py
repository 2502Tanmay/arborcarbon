"""Trained-model registry and predictions.

Weights are looked up in $AI_MODELS_DIR (default: ai-service-python/models) as
`species.pt`, `health.pt` and `age.pt`. Until a file exists that task stays
unavailable, and the API returns 503 instead of a made-up answer.
"""
from __future__ import annotations

import base64
import io
import os
from pathlib import Path

from app import models
from app.models import ModelUnavailable

try:
    from PIL import Image
except Exception:  # pragma: no cover
    Image = None

DEFAULT_MODELS_DIR = Path(__file__).resolve().parent.parent / "models"
_REGISTRY: dict[str, models.Bundle] = {}
_LOAD_ERRORS: dict[str, str] = {}


def models_dir() -> Path:
    return Path(os.environ.get("AI_MODELS_DIR") or DEFAULT_MODELS_DIR)


def reload_models() -> dict:
    """Load every bundle found on disk. Safe to call repeatedly."""
    _REGISTRY.clear()
    _LOAD_ERRORS.clear()
    if not models.TORCH_AVAILABLE:
        return status()
    directory = models_dir()
    for task in models.TASKS:
        path = directory / f"{task}.pt"
        if not path.exists():
            continue
        try:
            _REGISTRY[task] = models.load_bundle(str(path))
        except Exception as exc:  # corrupt/incompatible weights must not crash the service
            _LOAD_ERRORS[task] = str(exc)
    return status()


def status() -> dict:
    return {
        "torch_available": models.TORCH_AVAILABLE,
        "models_dir": str(models_dir()),
        "models": {
            task: {
                "available": task in _REGISTRY,
                "classes": len(_REGISTRY[task].classes) if task in _REGISTRY else 0,
                "version": _REGISTRY[task].version if task in _REGISTRY else None,
                "backbone": _REGISTRY[task].backbone if task in _REGISTRY else None,
                "error": _LOAD_ERRORS.get(task),
            }
            for task in models.TASKS
        },
    }


def available(task: str) -> bool:
    return task in _REGISTRY


def _bundle(task: str) -> models.Bundle:
    if task not in _REGISTRY:
        raise ModelUnavailable(
            f"No trained '{task}' model is installed. Add models/{task}.pt (see training/README.md)."
        )
    return _REGISTRY[task]


def _tensor(image_base64: str, bundle: models.Bundle):
    models.require_torch()
    if Image is None:
        raise ModelUnavailable("Pillow is required to decode images for the trained models")
    import torch

    raw = base64.b64decode(image_base64)
    image = Image.open(io.BytesIO(raw)).convert("RGB")
    transform = models.image_transform(bundle.image_size)
    return transform(image).unsqueeze(0), torch


def _softmax(bundle: models.Bundle, image_base64: str):
    tensor, torch = _tensor(image_base64, bundle)
    with torch.no_grad():
        logits = bundle.model(tensor)
    return torch.softmax(logits, dim=1).squeeze(0)


def predict_species(images: list[dict], top_k: int = 5) -> dict:
    """Average the class probabilities over all uploaded photographs."""
    bundle = _bundle("species")
    usable = [im for im in images if im.get("data_base64")]
    if not usable:
        raise ValueError("images are required")
    probs = None
    for image in usable:
        current = _softmax(bundle, image["data_base64"])
        probs = current if probs is None else probs + current
    probs = probs / len(usable)
    values, indices = probs.topk(min(top_k, len(bundle.classes)))
    results = []
    for score, index in zip(values.tolist(), indices.tolist()):
        label = bundle.classes[index]
        results.append(
            {
                "scientific_name": label,
                "common_name": None,
                "family": None,
                "confidence": round(float(score) * 100, 2),
            }
        )
    return {
        "engine": "trained-cnn",
        "model_version": f"species-{bundle.version}",
        "top": results[0] if results else None,
        "alternatives": results[1:],
        "ai_generated": True,
        "is_estimate": True,
        "note": "Trained image classifier output; confirm the species in the field.",
    }


def predict_health(image_base64: str) -> dict:
    bundle = _bundle("health")
    probs = _softmax(bundle, image_base64)
    values, indices = probs.max(dim=0)
    label = bundle.classes[int(indices)]
    probabilities = {
        bundle.classes[i]: round(float(p) * 100, 2) for i, p in enumerate(probs.tolist())
    }
    return {
        "suggestion": label,
        "confidence": round(float(values) * 100, 2),
        "probabilities": probabilities,
        "engine": "trained-cnn",
        "model_version": f"health-{bundle.version}",
        "ai_generated": True,
        "note": "Trained health model suggestion from the photograph - the surveyor's judgement is final.",
    }


def predict_age(image_base64: str) -> dict:
    bundle = _bundle("age")
    tensor, torch = _tensor(image_base64, bundle)
    with torch.no_grad():
        raw = float(bundle.model(tensor).squeeze().item())
    age = raw * bundle.target_std + bundle.target_mean
    age = max(0.0, min(age, 1000.0))
    return {
        "age_years": round(age, 1),
        "range_years": [round(age * 0.75, 1), round(age * 1.25, 1)],
        "engine": "trained-cnn-regressor",
        "model_version": f"age-{bundle.version}",
        "confidence": "LOW",
        "is_estimate": True,
        "note": "Image-based age regression is approximate; prefer a known field age or DBH growth when available.",
    }
