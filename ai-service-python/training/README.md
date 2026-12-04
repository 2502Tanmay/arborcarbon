# Training the ArborCarbon models

Three optional PyTorch models can be trained from your own labelled photographs:

| Task | Script | Output | Endpoint |
|---|---|---|---|
| Species identification | `train_species.py` | `models/species.pt` | `POST /species` (used before PlantNet) |
| Health condition | `train_health.py` | `models/health.pt` | `POST /health-assessment` |
| Age (years) | `train_age.py` | `models/age.pt` | `POST /age-estimate` |

The AI service loads anything it finds in `models/` at startup (`POST /models/reload`
reloads without a restart). **Until weights exist those endpoints return
`503 MODEL_UNAVAILABLE`** - the service never invents a prediction. With no species
weights it falls back to PlantNet when `PLANTNET_API_KEY` is set.

## Install

```bash
cd ai-service-python
pip install -r requirements-models.txt
```

CPU-only training works; a GPU (`--device cuda`) is much faster.

## Datasets

Species and health use a torchvision `ImageFolder` layout, one folder per class:

```
data/species/Azadirachta indica/*.jpg
data/species/Ficus religiosa/*.jpg
data/health/HEALTHY/*.jpg
data/health/MODERATE/*.jpg
data/health/UNHEALTHY/*.jpg
data/health/CRITICAL/*.jpg
```

* Species folder names must be **scientific names** so predictions match the
  platform's `tree_species` table.
* Health folder names must be the platform's condition labels.
* Split by tree, not by photo: several photos of the same tree must not appear in
  both the training and validation split, or the reported accuracy is inflated.
  The scripts do a random split; create the folders from a tree-level split if you
  need a strict evaluation.

Age uses a CSV manifest (paths relative to the manifest file):

```csv
image,age_years
images/tree_001.jpg,12
images/tree_002.jpg,35
```

Age labels should come from known planting records, not from the platform's
allometric age estimate (that would only teach the model the growth assumption).

## Train

```bash
python -m training.train_species --data data/species --epochs 20
python -m training.train_health  --data data/health  --epochs 20
python -m training.train_age     --manifest data/age/manifest.csv --epochs 25
```

Useful flags: `--backbone resnet18`, `--image-size 224`, `--batch-size 32`,
`--lr 3e-4`, `--val-split 0.2`, `--seed 42`, `--version 2026.11`, `--out models/health.pt`.
Each run prints per-epoch loss/accuracy and stores the class list, normalisation
parameters and metrics inside the `.pt` bundle.

## Evaluate honestly

* Report activity-weighted metrics and the validation size, not just the best epoch.
* A classifier trained on fewer than a few hundred photos per class will be weak;
  the UI labels model output as an estimate and keeps manual species entry available.
* The model output never overwrites a surveyor's decision - it is a suggestion
  stored with its engine and model version.
