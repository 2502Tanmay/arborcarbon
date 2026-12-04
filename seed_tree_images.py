"""Attach species reference photographs to the seeded trees.

Photos are hand-picked whole-tree shots from Wikimedia Commons (Wikipedia file pages;
Ashoka uses a flowering-branch photo because no whole-tree shot exists there). They are
reference photographs of the species, not photographs of the individual tree on record.
Credits are written to data/seed_photos/CREDITS.md.

Run with the backend running:
    python seed_tree_images.py            # uploads only trees without a FULL_TREE photo
    python seed_tree_images.py --reset    # replaces images on the seeded trees
"""
import base64
import html
import io
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

from PIL import Image, ImageOps

BASE = os.environ.get("UTC_URL", "http://127.0.0.1:8080")
UA = {"User-Agent": "ArborCarbon/1.0 (local urban-tree register; contact trees@example.org)"}
OUT_DIR = os.path.join("data", "seed_photos")
CREDITS = os.path.join(OUT_DIR, "CREDITS.md")

# Hand-picked after reviewing every candidate: whole trees, except Ashoka.
CURATED = {
    "Neem": ["File:Neem_Tree_in_Rajasthan,_India.jpg"],
    "Banyan": [
        "File:Great_banyan_tree_kol.jpg",
        "File:Banyantree.jpg",
        "File:Sarkaradevi_Temple_Ficus_Tree.jpg",
    ],
    "Peepal": ["File:Maha_Bodhi_tree_2.jpg", "File:Peepul_Tree_In_Wall.jpg"],
    "Karanj (Indian Beech)": ["File:Starr_080530-4642_Milletia_pinnata.jpg"],
    "Amaltas (Golden Shower)": [
        "File:Golden_shower_tree.jpg",
        "File:Cassia_fistula_(Golden_shower_tree)_in_Malappuram.jpg",
        "File:Cassia_fistula_at_Leisure_Valley_Chandigarh.jpg",
    ],
    "Ashoka": ["File:ASHOKa.jpg"],
    "Mango": ["File:Mangifera_indica_2z_.jpg", "File:Mango_tree_-_Dadaga.jpg"],
    "Tamarind": ["File:Tamarind_clara.jpg"],
    "Gulmohar": ["File:Royal_Poinciana.jpg"],
    "Jamun": ["File:Jamun_Gachhi.jpg", "File:Jaam_tree2.JPG"],
}
ASHOKA_LOCAL = "ashoka_717068425.jpg"  # iNaturalist, CC BY, flowering branches


def api(method, path, body=None, token=None):
    data = json.dumps(body).encode() if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = urllib.request.Request(BASE + path, method=method, data=data, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=90) as response:
            raw = response.read()
            return json.loads(raw) if raw else {}
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"{method} {path} -> {exc.code}: {exc.read().decode(errors='replace')[:300]}") from None


def fetch(url):
    return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=90).read()


def image_info(titles):
    result = {}
    for start in range(0, len(titles), 10):
        query = urllib.parse.urlencode({
            "action": "query",
            "format": "json",
            "prop": "imageinfo",
            "iiprop": "url|size|extmetadata",
            "titles": "|".join(titles[start:start + 10]),
        })
        data = json.loads(fetch("https://en.wikipedia.org/w/api.php?" + query))
        for page in data.get("query", {}).get("pages", {}).values():
            info = (page.get("imageinfo") or [None])[0]
            if not info:
                continue
            meta = info.get("extmetadata", {})
            entry = {
                "url": info.get("url"),
                "license": html.unescape(re.sub(r"<[^>]+>", "", meta.get("LicenseShortName", {}).get("value", ""))).strip(),
                "artist": html.unescape(re.sub(r"<[^>]+>", "", meta.get("Artist", {}).get("value", ""))).strip(),
                "page": info.get("descriptionurl") or ("https://commons.wikimedia.org/wiki/" + page["title"].replace(" ", "_")),
            }
            result[page["title"]] = entry
            result[page["title"].replace(" ", "_")] = entry
    return result


def prepare(common, titles):
    if not os.path.isdir(OUT_DIR):
        os.makedirs(OUT_DIR)
    if common == "Ashoka":
        return [(os.path.join(OUT_DIR, ASHOKA_LOCAL), {
            "license": "CC BY",
            "artist": "HM Emon (iNaturalist)",
            "page": "https://www.inaturalist.org/photos/717068425",
        })]
    info = image_info(titles)
    picked = []
    for title in titles:
        details = info.get(title) or info.get(title.replace("_", " "))
        if not details or not details.get("url"):
            print(f"    missing metadata for {title}")
            continue
        local = os.path.join(OUT_DIR, re.sub(r"[^A-Za-z0-9._-]+", "_", title.replace("File:", "")))
        if not os.path.exists(local):
            try:
                raw = fetch(details["url"])
                with Image.open(io.BytesIO(raw)) as original:
                    image = ImageOps.exif_transpose(original).convert("RGB")
                    image.thumbnail((1000, 1000), Image.LANCZOS)
                    image.save(local, "JPEG", quality=82, optimize=True)
                time.sleep(1.5)  # keep upload.wikimedia.org happy
            except Exception as exc:
                print(f"    skip {title}: {exc}")
                continue
        picked.append((local, details))
    return picked


def main():
    reset = "--reset" in sys.argv
    try:
        api("GET", "/api/health")
    except Exception as exc:
        print(f"Backend not reachable at {BASE}. Start it first.\n{exc}")
        return 1

    admin_token = api("POST", "/api/auth/login", {
        "email": "admin@utc.local",
        "password": os.environ.get("UTC_ADMIN_PASSWORD", "Admin@123"),
    })["token"]
    trees = [t for t in api("GET", "/api/trees?page=1&size=500", token=admin_token)["items"]
             if t.get("projectName") != "AB"]

    by_species = {}
    for tree in trees:
        by_species.setdefault(tree.get("commonName") or "", []).append(tree)

    credits = [
        "# Seed photograph credits",
        "",
        "Species reference photographs from Wikimedia Commons (Ashoka: iNaturalist).",
        "Each entry links to the source page, where the author and licence are recorded.",
        "These are species reference images, not photographs of the tree on record.",
        "",
    ]
    uploaded = removed = skipped = failed = 0

    for common, titles in CURATED.items():
        rows = by_species.get(common) or []
        if not rows:
            continue
        print(f"{common}: {len(rows)} tree(s)")
        photos = prepare(common, titles)
        if not photos:
            print(f"  ! no usable photograph for {common}")
            failed += len(rows)
            continue

        for position, tree in enumerate(rows):
            try:
                detail = api("GET", f"/api/trees/{tree['id']}", token=admin_token)
                existing = [im for im in detail.get("images") or [] if im.get("imageType") == "FULL_TREE"]
                if existing and not reset:
                    skipped += 1
                    continue
                for image in existing:
                    api("DELETE", f"/api/images/{image['id']}", token=admin_token)
                    removed += 1

                local, _ = photos[position % len(photos)]
                with open(local, "rb") as handle:
                    payload = base64.b64encode(handle.read()).decode()
                api("POST", f"/api/trees/{tree['id']}/images", {
                    "imageType": "FULL_TREE",
                    "data_base64": payload,
                }, token=admin_token)
                uploaded += 1
            except Exception as exc:
                failed += 1
                print(f"  ! {tree.get('treeCode')}: {exc}")

        credits.append(f"## {common}")
        for local, details in photos:
            credits.append(f"- `{os.path.basename(local)}` - {details['license'] or 'licence on file page'}, "
                           f"{details['artist'] or 'author on file page'} - {details['page']}")
        credits.append("")

    with open(CREDITS, "w", encoding="utf-8") as handle:
        handle.write("\n".join(credits))
    print(f"\nUploaded: {uploaded}, replaced: {removed}, skipped: {skipped}, failed: {failed}")
    print(f"Credits: {CREDITS}")
    return 0 if failed == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
