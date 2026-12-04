"""Image quality checks and photo-based tree measurements (OpenCV).

OpenCV/numpy are optional: when they are not installed the quality check reports
UNCHECKED and measurements raise a clear error instead of inventing values.
"""
from __future__ import annotations

import base64

from app import allometry

try:
    import cv2
    import numpy as np
except Exception:  # pragma: no cover - exercised only without OpenCV
    cv2 = None
    np = None


def opencv_available() -> bool:
    return cv2 is not None


def quality(data_base64: str) -> dict:
    if cv2 is None:
        return {"status": "UNCHECKED", "detail": "OpenCV not installed in AI service"}
    arr = np.frombuffer(base64.b64decode(data_base64), np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return {"status": "FAILED", "detail": "File is not a readable image"}
    g = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    blur = float(cv2.Laplacian(g, cv2.CV_64F).var())
    bright = float(g.mean())
    h, w = g.shape
    issues, status = [], "PASSED"
    if blur < 40:
        issues.append("very blurry")
        status = "FAILED"
    elif blur < 100:
        issues.append("slightly blurry")
        status = "WARNING"
    if bright < 50 or bright > 210:
        issues.append("poor exposure")
        status = "FAILED" if status == "FAILED" else "WARNING"
    if min(h, w) < 480:
        issues.append("low resolution")
        status = "FAILED" if status == "FAILED" else "WARNING"
    return {
        "status": status,
        "detail": ", ".join(issues) or "Image quality is good",
        "metrics": {"sharpness": round(blur, 1), "brightness": round(bright, 1), "width": w, "height": h},
    }


def _decode_image(data_base64: str):
    if cv2 is None:
        raise RuntimeError(
            "OpenCV is not installed. Install ai-service-python requirements before using photo measurements."
        )
    raw = base64.b64decode(data_base64)
    arr = np.frombuffer(raw, np.uint8)
    image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("One uploaded photograph could not be decoded")
    return image


def _green_tree_bounds(image):
    # HSV vegetation mask; this is an image-processing estimate, not a trained detector.
    hsv = cv2.cvtColor(image, cv2.COLOR_BGR2HSV)
    mask = cv2.inRange(hsv, np.array([25, 35, 25]), np.array([100, 255, 255]))
    kernel = np.ones((5, 5), np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_CLOSE, kernel, iterations=2)
    count, labels, stats, _ = cv2.connectedComponentsWithStats(mask, 8)
    if count <= 1:
        raise ValueError("Could not detect a clear green canopy. Upload a well-lit full-tree photograph.")
    candidates = stats[1:]
    idx = int(np.argmax(candidates[:, cv2.CC_STAT_AREA])) + 1
    x, y, w, h, area = stats[idx]
    if area < image.shape[0] * image.shape[1] * 0.005:
        raise ValueError("Tree canopy detection confidence is too low")
    return x, y, w, h


def estimate_photo_measurements(data: dict) -> dict:
    if cv2 is None:
        raise RuntimeError("OpenCV is not installed in the Python AI service")
    full_b64 = data.get("full_tree_image")
    trunk_b64 = data.get("trunk_image")
    reference_cm = float(data.get("reference_height_cm") or 0)
    reference_px = float(data.get("reference_height_px") or 0)
    trunk_reference_px = float(data.get("trunk_reference_height_px") or 0)
    if not full_b64 or not trunk_b64:
        raise ValueError("Upload both FULL_TREE and TRUNK_BARK photographs")
    if reference_cm <= 0 or reference_px <= 0 or trunk_reference_px <= 0:
        raise ValueError(
            "A visible reference object is required. Enter its real height (cm) and measured image height (pixels)."
        )

    full = _decode_image(full_b64)
    trunk = _decode_image(trunk_b64)
    _, canopy_y, canopy_px, _ = _green_tree_bounds(full)
    full_cm_per_px = reference_cm / reference_px
    trunk_cm_per_px = reference_cm / trunk_reference_px
    # The full-tree image must include the tree base/ground, captured with the 3 m protocol.
    tree_px = full.shape[0] - canopy_y
    height_m = (tree_px * full_cm_per_px) / 100.0
    canopy_m = (canopy_px * full_cm_per_px) / 100.0

    hsv = cv2.cvtColor(trunk, cv2.COLOR_BGR2HSV)
    brown = cv2.inRange(hsv, np.array([0, 35, 20]), np.array([35, 255, 210]))
    h, w = brown.shape
    roi = brown[int(h * 0.15):int(h * 0.90), int(w * 0.15):int(w * 0.85)]
    contours, _ = cv2.findContours(roi, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        raise ValueError("Could not isolate the trunk in the trunk photograph. Use a clear front-facing trunk image.")
    contour = max(contours, key=cv2.contourArea)
    _, _, trunk_width_px, trunk_height_px = cv2.boundingRect(contour)
    if trunk_width_px < 3 or trunk_height_px < 10:
        raise ValueError("Trunk detection confidence is too low")
    diameter_cm = trunk_width_px * trunk_cm_per_px
    girth_cm = diameter_cm * 3.141592653589793
    dbh_cm = girth_cm / 3.141592653589793
    age = allometry.estimate_age(dbh_cm)
    return {
        "measurements": {
            "height_m": round(height_m, 2),
            "girth_cm": round(girth_cm, 2),
            "dbh_cm": round(dbh_cm, 2),
            "canopy_width_m": round(canopy_m, 2),
            "age_years": age["age_years"],
        },
        "age_estimate": age,
        "engine": "opencv-calibrated-geometry + allometry",
        "confidence": "LOW",
        "requires_review": True,
        "notes": [
            "Dimensions are image-based estimates and require field verification.",
            "Use the same known-size reference object in both photographs; enter its pixel height separately for each image.",
            "The full-tree photograph must include the tree base and ground (3 m photo protocol).",
            "Trunk girth is approximated from the visible trunk width assuming a roughly circular cross-section.",
            "Age uses the existing default DBH growth assumption and is not directly visible in a photograph.",
        ],
    }
