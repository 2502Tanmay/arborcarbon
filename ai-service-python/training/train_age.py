"""Train the tree-age regressor.

Dataset: a CSV manifest with image paths and known ages, plus the images:

    data/age/manifest.csv
    image,age_years
    images/tree_001.jpg,12
    images/tree_002.jpg,35

    python -m training.train_age --manifest data/age/manifest.csv --epochs 25 --out models/age.pt

Targets are normalised with the training mean/std, stored in the bundle so the
service can return years. Image-only age regression is weak: keep it as a
secondary estimate and prefer surveyed ages / the DBH growth-factor method.
"""
import argparse
import csv
from pathlib import Path

from training import common


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the ArborCarbon tree-age regressor")
    parser.add_argument("--manifest", required=True, help="CSV with columns image,age_years")
    parser.add_argument("--out", default=None, help="Output .pt path (default models/age.pt)")
    parser.add_argument("--epochs", type=int, default=25)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--val-split", type=float, default=0.2)
    parser.add_argument("--image-size", type=int, default=224)
    parser.add_argument("--backbone", default="mobilenet_v3_small", choices=["mobilenet_v3_small", "resnet18"])
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--version", default="1.0.0")
    parser.add_argument("--device", default=None)
    parser.add_argument("--no-pretrained", action="store_true")
    parser.add_argument("--metrics-out", default=None, help="Optional path for a JSON metrics report")
    args = parser.parse_args()
    metrics = train_age(args)
    common.write_metrics(metrics, args.metrics_out)


def train_age(args) -> dict:
    from app import models

    models.require_torch()
    import torch
    from torch import nn
    from torch.utils.data import DataLoader, Dataset, Subset
    from PIL import Image

    common.set_seed(args.seed)
    device = common.pick_device(args.device)
    manifest = Path(args.manifest)
    base = manifest.parent

    rows = []
    with manifest.open(newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            image = row.get("image") or row.get("path")
            age = row.get("age_years") or row.get("age")
            if not image or age in (None, ""):
                continue
            path = Path(image)
            rows.append((path if path.is_absolute() else base / path, float(age)))
    if len(rows) < 10:
        raise SystemExit("Need at least 10 labelled images to train the age regressor")

    ages = [age for _, age in rows]
    mean = sum(ages) / len(ages)
    variance = sum((a - mean) ** 2 for a in ages) / len(ages)
    std = max(1e-6, variance ** 0.5)

    class AgeDataset(Dataset):
        def __init__(self, items, transform):
            self.items = items
            self.transform = transform

        def __len__(self):
            return len(self.items)

        def __getitem__(self, index):
            path, age = self.items[index]
            image = Image.open(path).convert("RGB")
            return self.transform(image), torch.tensor((age - mean) / std, dtype=torch.float32)

    train_source = AgeDataset(rows, models.train_transform(args.image_size))
    eval_source = AgeDataset(rows, models.image_transform(args.image_size))
    train_idx, val_idx = common.class_index_split(len(rows), args.val_split, args.seed)
    train_loader = DataLoader(Subset(train_source, train_idx), batch_size=args.batch_size, shuffle=True, num_workers=args.workers)
    val_loader = DataLoader(Subset(eval_source, val_idx), batch_size=args.batch_size, shuffle=False, num_workers=args.workers)

    model = models.build_model("age", 0, args.backbone, pretrained=not args.no_pretrained).to(device)
    criterion = nn.SmoothL1Loss()
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(1, args.epochs))

    best_mae, best_state, history = float("inf"), None, []
    for epoch in range(1, args.epochs + 1):
        model.train()
        total, seen = 0.0, 0
        for images, targets in train_loader:
            images = images.to(device)
            targets = targets.to(device).unsqueeze(1)
            optimizer.zero_grad()
            loss = criterion(model(images), targets)
            loss.backward()
            optimizer.step()
            total += float(loss.item()) * targets.size(0)
            seen += targets.size(0)
        scheduler.step()

        mae, val_loss = evaluate_age(model, val_loader, criterion, device, mean, std)
        history.append({"epoch": epoch, "train_loss": round(total / max(1, seen), 4),
                        "val_loss": round(val_loss, 4), "mae_years": round(mae, 2)})
        print(f"[age] epoch {epoch}/{args.epochs} train_loss={total / max(1, seen):.4f} "
              f"val_loss={val_loss:.4f} MAE={mae:.2f} years")

        if mae < best_mae:
            best_mae = mae
            best_state = {k: v.detach().cpu().clone() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict(best_state)

    out = Path(args.out or Path(__file__).resolve().parent.parent / "models" / "age.pt")
    models.save_bundle(
        str(out), model.cpu(), task="age", classes=[], backbone=args.backbone,
        image_size=args.image_size, version=args.version,
        target_mean=mean, target_std=std,
        metrics={"mae_years": round(best_mae, 2), "history": history,
                 "train_size": len(train_idx), "val_size": len(val_idx)},
    )
    print(f"[age] saved {out} (MAE {best_mae:.2f} years)")
    print("Restart the AI service (or POST /models/reload) to pick up the new weights.")
    return {"model": str(out), "mae_years": best_mae, "history": history}


def evaluate_age(model, loader, criterion, device, mean, std):
    model.eval()
    total_abs, total_loss, total = 0.0, 0.0, 0
    import torch

    with torch.no_grad():
        for images, targets in loader:
            images = images.to(device)
            targets = targets.to(device).unsqueeze(1)
            predictions = model(images)
            total_loss += float(criterion(predictions, targets).item()) * targets.size(0)
            years_pred = predictions.squeeze(1) * std + mean
            years_true = targets.squeeze(1) * std + mean
            total_abs += float((years_pred - years_true).abs().sum().item())
            total += targets.size(0)
    return total_abs / max(1, total), total_loss / max(1, total)


if __name__ == "__main__":
    main()
