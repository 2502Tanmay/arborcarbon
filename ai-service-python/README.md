# AI Service (port 8001) — FastAPI + optional PyTorch

```bash
pip install -r requirements.txt          # API runtime
pip install -r requirements-models.txt   # + PyTorch for trained models
python server.py                         # http://127.0.0.1:8001/docs
```

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| GET | `/health` | service up, OpenCV, PlantNet key, trained-model availability |
| GET | `/models` | trained-model registry (classes, version, errors) |
| POST | `/models/reload` | re-scan `models/` without restarting |
| POST | `/species` | trained species CNN → PlantNet → `503 MODEL_UNAVAILABLE` |
| POST | `/health-assessment` | trained health CNN (503 when no weights) |
| POST | `/age-estimate` | trained age regressor (503 when no weights) |
| POST | `/quality` | OpenCV blur/exposure/resolution check |
| POST | `/measurements` | calibrated 3 m-protocol photo measurements |
| POST | `/carbon` | Chave 2014 biomass / carbon / CO₂e estimate |
| POST | `/age` | DBH growth-factor age estimate |

`app/allometry.py` is the single source of truth for the carbon/age maths and is
unit-tested. `app/models.py` defines the PyTorch architectures, `app/inference.py`
loads `models/species.pt`, `models/health.pt`, `models/age.pt`, and
`app/api.py` is the FastAPI app.

**No prediction is fabricated.** Without weights and without `PLANTNET_API_KEY`
the species endpoint returns 503 with a clear message, and the surveyor selects
the species manually. Health suggestions fall back to the transparent checklist
rule in the backend, which is labelled as rule-based, not a trained model.

## Training

See `training/README.md`. Weights are not shipped with the repository: they need
a labelled photo dataset. Place the resulting `.pt` files in `ai-service-python/models/`.

## Tests

```bash
python -m unittest discover -s tests -v     # allometry / science tests
```
