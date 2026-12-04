"""Train the species classifier.

Dataset layout (torchvision ImageFolder) - one folder per scientific species name:

    data/species/Azadirachta indica/*.jpg
    data/species/Ficus religiosa/*.jpg
    ...

    python -m training.train_species --data data/species --epochs 20 --out models/species.pt

The saved bundle records its class list, so predictions return the exact folder
name (use scientific names to match the platform's species table).
"""
import argparse

from training import common


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the ArborCarbon species classifier")
    parser.add_argument("--data", required=True, help="ImageFolder directory (one sub-folder per species)")
    parser.add_argument("--out", default=None, help="Output .pt path (default models/species.pt)")
    parser.add_argument("--epochs", type=int, default=20)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument("--lr", type=float, default=3e-4)
    parser.add_argument("--val-split", type=float, default=0.2)
    parser.add_argument("--image-size", type=int, default=224)
    parser.add_argument("--backbone", default="mobilenet_v3_small", choices=["mobilenet_v3_small", "resnet18"])
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--version", default="1.0.0")
    parser.add_argument("--device", default=None, help="cpu / cuda / mps (default: auto)")
    parser.add_argument("--no-pretrained", action="store_true", help="Do not start from ImageNet weights")
    args = parser.parse_args()
    common.run_classification(args, "species")


if __name__ == "__main__":
    main()
