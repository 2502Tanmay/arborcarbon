"""PyTorch model definitions shared by inference and the training scripts.

Three transfer-learning heads on a torchvision backbone:
  species  - multi-class classifier over tree species
  health   - multi-class classifier over the four survey conditions
  age      - single-output regressor (years)

PyTorch/torchvision are optional at runtime. Without them the service reports the
models as unavailable and falls back to PlantNet / the transparent checklist rule;
it never fabricates a prediction.
"""
from __future__ import annotations

import os
from dataclasses import dataclass, field

try:  # optional heavy dependencies
    import torch
    import torch.nn as nn
    from torchvision import models as tv_models
    from torchvision import transforms

    TORCH_AVAILABLE = True
    TORCH_IMPORT_ERROR = None
except Exception as exc:  # pragma: no cover - depends on the environment
    torch = None
    nn = None
    tv_models = None
    transforms = None
    TORCH_AVAILABLE = False
    TORCH_IMPORT_ERROR = str(exc)

TASKS = ("species", "health", "age")
DEFAULT_BACKBONE = "mobilenet_v3_small"
DEFAULT_IMAGE_SIZE = 224
IMAGENET_MEAN = [0.485, 0.456, 0.406]
IMAGENET_STD = [0.229, 0.224, 0.225]
SUPPORTED_BACKBONES = ("mobilenet_v3_small", "resnet18")


class ModelUnavailable(RuntimeError):
    """Raised when a trained model cannot be used; callers must not guess."""


def require_torch() -> None:
    if not TORCH_AVAILABLE:
        raise ModelUnavailable(
            "PyTorch/torchvision is not installed. Install requirements-models.txt to use trained models. "
            f"Import error: {TORCH_IMPORT_ERROR}"
        )


def build_backbone(name: str = DEFAULT_BACKBONE, pretrained: bool = False):
    """Return (feature_extractor, feature_dim) with the classifier removed."""
    require_torch()
    if name not in SUPPORTED_BACKBONES:
        raise ValueError(f"backbone must be one of {SUPPORTED_BACKBONES}, got {name}")
    weights = "DEFAULT" if pretrained else None
    if name == "mobilenet_v3_small":
        net = tv_models.mobilenet_v3_small(weights=weights)
        features = net.classifier[0].in_features
        net.classifier = nn.Identity()
    else:
        net = tv_models.resnet18(weights=weights)
        features = net.fc.in_features
        net.fc = nn.Identity()
    return net, features


def build_head(features: int, task: str, num_classes: int):
    require_torch()
    if task == "age":
        return nn.Sequential(nn.Dropout(0.2), nn.Linear(features, 1))
    if num_classes < 2:
        raise ValueError("classification models need at least two classes")
    return nn.Sequential(nn.Dropout(0.2), nn.Linear(features, num_classes))


def build_model(task: str, num_classes: int = 0, backbone: str = DEFAULT_BACKBONE, pretrained: bool = False):
    """Return a callable nn.Module for `task`."""
    require_torch()
    features, dim = build_backbone(backbone, pretrained)

    class Combined(nn.Module):
        def __init__(self):
            super().__init__()
            self.backbone = features
            self.head = build_head(dim, task, num_classes)

        def forward(self, x):
            return self.head(self.backbone(x))

    return Combined()


def image_transform(image_size: int = DEFAULT_IMAGE_SIZE):
    require_torch()
    return transforms.Compose(
        [
            transforms.Resize(int(image_size * 256 / 224)),
            transforms.CenterCrop(image_size),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ]
    )


def train_transform(image_size: int = DEFAULT_IMAGE_SIZE):
    """Augmented transform used by the training scripts only."""
    require_torch()
    return transforms.Compose(
        [
            transforms.RandomResizedCrop(image_size, scale=(0.65, 1.0)),
            transforms.RandomHorizontalFlip(),
            transforms.ColorJitter(brightness=0.2, contrast=0.2, saturation=0.2),
            transforms.ToTensor(),
            transforms.Normalize(mean=IMAGENET_MEAN, std=IMAGENET_STD),
        ]
    )


@dataclass
class Bundle:
    task: str
    model: object
    classes: list = field(default_factory=list)
    backbone: str = DEFAULT_BACKBONE
    image_size: int = DEFAULT_IMAGE_SIZE
    version: str = "1.0.0"
    target_mean: float = 0.0
    target_std: float = 1.0
    metrics: dict = field(default_factory=dict)
    path: str | None = None


def save_bundle(path: str, model, task: str, classes=None, backbone: str = DEFAULT_BACKBONE,
                image_size: int = DEFAULT_IMAGE_SIZE, version: str = "1.0.0",
                target_mean: float = 0.0, target_std: float = 1.0, metrics=None) -> None:
    require_torch()
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    torch.save(
        {
            "state_dict": model.state_dict(),
            "task": task,
            "classes": list(classes or []),
            "backbone": backbone,
            "image_size": image_size,
            "version": version,
            "target_mean": target_mean,
            "target_std": target_std,
            "metrics": metrics or {},
        },
        path,
    )


def load_bundle(path: str) -> Bundle:
    require_torch()
    blob = torch.load(path, map_location="cpu")
    task = blob.get("task")
    if task not in TASKS:
        raise ValueError(f"{path} is not a supported model bundle (task={task})")
    classes = blob.get("classes") or []
    model = build_model(task, len(classes), blob.get("backbone", DEFAULT_BACKBONE), pretrained=False)
    model.load_state_dict(blob["state_dict"])
    model.eval()
    return Bundle(
        task=task,
        model=model,
        classes=classes,
        backbone=blob.get("backbone", DEFAULT_BACKBONE),
        image_size=int(blob.get("image_size", DEFAULT_IMAGE_SIZE)),
        version=str(blob.get("version", "1.0.0")),
        target_mean=float(blob.get("target_mean", 0.0)),
        target_std=float(blob.get("target_std", 1.0)),
        metrics=blob.get("metrics") or {},
        path=path,
    )
