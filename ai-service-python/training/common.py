"""Shared training utilities for the species, health and age models.

Run from ai-service-python/:
    python -m training.train_species --data data/species --epochs 20
"""
from __future__ import annotations

import json
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import models  # noqa: E402


def set_seed(seed: int) -> None:
    models.require_torch()
    import torch

    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def pick_device(prefer: str | None = None):
    models.require_torch()
    import torch

    if prefer:
        return torch.device(prefer)
    if torch.cuda.is_available():
        return torch.device("cuda")
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        return torch.device("mps")
    return torch.device("cpu")


def class_index_split(dataset_size: int, val_split: float, seed: int):
    models.require_torch()
    import torch

    generator = torch.Generator().manual_seed(seed)
    permutation = torch.randperm(dataset_size, generator=generator).tolist()
    n_val = max(1, int(dataset_size * val_split))
    return permutation[n_val:], permutation[:n_val]


def run_classification(args, task: str) -> dict:
    """Train a classifier on an ImageFolder dataset and save models/<task>.pt."""
    models.require_torch()
    import torch
    from torch import nn
    from torch.utils.data import DataLoader, Subset
    from torchvision import datasets

    set_seed(args.seed)
    device = pick_device(args.device)

    train_source = datasets.ImageFolder(args.data, transform=models.train_transform(args.image_size))
    eval_source = datasets.ImageFolder(args.data, transform=models.image_transform(args.image_size))
    classes = train_source.classes
    if len(classes) < 2:
        raise SystemExit(f"{args.data} must contain at least two class folders, found {classes}")

    train_idx, val_idx = class_index_split(len(train_source), args.val_split, args.seed)
    train_loader = DataLoader(Subset(train_source, train_idx), batch_size=args.batch_size, shuffle=True, num_workers=args.workers)
    val_loader = DataLoader(Subset(eval_source, val_idx), batch_size=args.batch_size, shuffle=False, num_workers=args.workers)

    model = models.build_model(task, len(classes), args.backbone, pretrained=not args.no_pretrained).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, args.epochs))

    best_accuracy = -1.0
    best_state = None
    history = []
    for epoch in range(1, args.epochs + 1):
        model.train()
        running_loss, seen = 0.0, 0
        for images, labels in train_loader:
            images, labels = images.to(device), labels.to(device)
            optimizer.zero_grad()
            loss = criterion(model(images), labels)
            loss.backward()
            optimizer.step()
            running_loss += float(loss.item()) * labels.size(0)
            seen += labels.size(0)
        scheduler.step()

        accuracy, val_loss = evaluate_classifier(model, val_loader, criterion, device)
        train_loss = running_loss / max(1, seen)
        history.append({"epoch": epoch, "train_loss": round(train_loss, 4),
                        "val_loss": round(val_loss, 4), "val_accuracy": round(accuracy, 4)})
        print(f"[{task}] epoch {epoch}/{args.epochs} train_loss={train_loss:.4f} "
              f"val_loss={val_loss:.4f} val_acc={accuracy:.3f}")

        if accuracy > best_accuracy:
            best_accuracy = accuracy
            best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict(best_state)

    out = Path(args.out or Path(__file__).resolve().parent.parent / "models" / f"{task}.pt")
    models.save_bundle(
        str(out),
        model.cpu(),
        task=task,
        classes=classes,
        backbone=args.backbone,
        image_size=args.image_size,
        version=args.version,
        metrics={"val_accuracy": round(best_accuracy, 4), "history": history,
                 "train_size": len(train_idx), "val_size": len(val_idx)},
    )
    print(f"[{task}] saved {out} (classes={len(classes)}, best val accuracy={best_accuracy:.3f})")
    print("Restart the AI service (or POST /models/reload) to pick up the new weights.")
    return {"model": str(out), "classes": classes, "val_accuracy": best_accuracy, "history": history}


def evaluate_classifier(model, loader, criterion, device):
    model.eval()
    correct, total, total_loss = 0, 0, 0.0
    import torch

    with torch.no_grad():
        for images, labels in loader:
            images, labels = images.to(device), labels.to(device)
            logits = model(images)
            total_loss += float(criterion(logits, labels).item()) * labels.size(0)
            correct += int((logits.argmax(dim=1) == labels).sum().item())
            total += labels.size(0)
    return correct / max(1, total), total_loss / max(1, total)


def write_metrics(metrics: dict, path: str | None) -> None:
    if not path:
        return
    Path(path).write_text(json.dumps(metrics, indent=2), encoding="utf-8")
