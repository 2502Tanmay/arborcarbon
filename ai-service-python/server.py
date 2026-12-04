"""AI microservice entry point (FastAPI + uvicorn, default port 8001).

    python server.py                 # starts the API on 127.0.0.1:8001
    AI_PORT=8002 python server.py    # different port

Trained PyTorch weights are picked up from ./models (species.pt, health.pt,
age.pt). Without them the species endpoint uses PlantNet if PLANTNET_API_KEY is
set, and every model endpoint answers 503 MODEL_UNAVAILABLE - it never guesses.

Install runtime dependencies:  pip install -r requirements.txt
Enable trained models:        pip install -r requirements-models.txt
"""
import os
from pathlib import Path


def load_env_file(path):
    """Read KEY=VALUE lines into os.environ without overriding variables already set."""
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except OSError:
        return
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))


# PLANTNET_API_KEY and friends can live in ai-service-python/.env instead of the shell.
load_env_file(Path(__file__).with_name(".env"))

from app.api import app  # noqa: E402  (import after the environment is loaded)

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.environ.get("AI_HOST", "127.0.0.1"),
        port=int(os.environ.get("AI_PORT", 8001)),
        log_level=os.environ.get("AI_LOG_LEVEL", "info"),
    )
