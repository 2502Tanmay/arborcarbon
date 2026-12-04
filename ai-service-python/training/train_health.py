"""Train the tree-health classifier.

Dataset layout - folder names must be the platform's condition labels:

    data/health/HEALTHY/*.jpg
    data/health/MODERATE/*.jpg
    data/health/UNHEALTHY/*.jpg
    data/health/CRITICAL/*.jpg

    python -m training.train_health --data data/health --epochs 20 --out models/health.pt

Labels should come from approved field assessments (the `tree_health_assessments`
table) so the model learns the same scale the surveyors use.
"""
import argparse

from training import common


def main() -> None:
    parser = argparse.ArgumentParser(description="Train the ArborCarbon health classifier")
    parser.add_argument("--data", required=True, help="ImageFolder directory (HEALTHY/MODERATE/UNHEALTHY/CRITICAL)")
    parser.add_argument("--out", default=None, help="Output .pt path (default models/health.pt)")
    parser.add_argument("--epochs", type=int, default=20)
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
    args = parser.parse_args()
    common.run_classification(args, "health")


if __name__ == "__main__":
    main()
