"""PlantNet species identification (optional external service)."""
from __future__ import annotations

import base64
import json
import os
import urllib.error
import urllib.parse
import urllib.request
import uuid

PLANTNET_URL = os.environ.get("PLANTNET_URL", "https://my-api.plantnet.org/v2/identify/all")
ORGANS = {"leaf", "flower", "fruit", "bark", "habit", "auto"}


def configured() -> bool:
    return bool(os.environ.get("PLANTNET_API_KEY"))


def identify(images: list[dict], key: str) -> dict:
    boundary = "----utc" + uuid.uuid4().hex
    body = b""
    for im in images:
        organ = im.get("organ", "auto")
        organ = organ if organ in ORGANS else "auto"
        raw = base64.b64decode(im["data_base64"])
        body += (
            f'--{boundary}\r\nContent-Disposition: form-data; name="organs"\r\n\r\n{organ}\r\n'
        ).encode()
        body += (
            f'--{boundary}\r\nContent-Disposition: form-data; name="images"; filename="{uuid.uuid4().hex}.jpg"\r\n'
            "Content-Type: image/jpeg\r\n\r\n"
        ).encode() + raw + b"\r\n"
    body += f"--{boundary}--\r\n".encode()
    query = urllib.parse.urlencode({"api-key": key, "nb-results": 5, "lang": "en"})
    request = urllib.request.Request(
        f"{PLANTNET_URL}?{query}",
        data=body,
        headers={"Content-Type": f"multipart/form-data; boundary={boundary}"},
    )
    with urllib.request.urlopen(request, timeout=40) as response:
        data = json.loads(response.read())
    results = []
    for item in data.get("results", [])[:5]:
        species = item.get("species", {})
        results.append(
            {
                "scientific_name": species.get("scientificNameWithoutAuthor")
                or species.get("scientificName"),
                "common_name": (species.get("commonNames") or [None])[0],
                "family": (species.get("family") or {}).get("scientificNameWithoutAuthor"),
                "confidence": round(float(item.get("score", 0)) * 100, 2),
            }
        )
    return {
        "engine": "plantnet",
        "model_version": data.get("version", "plantnet-v2"),
        "top": results[0] if results else None,
        "alternatives": results[1:],
        "ai_generated": True,
    }
