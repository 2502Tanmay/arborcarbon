# DEVELOPMENT_PROGRESS

## Stack decision (documented deviation)
The requested stack (Spring Boot / MySQL / React+Vite) could not be compiled or run in the build sandbox (no Maven, MySQL or internet).
To deliver something **verified and runnable**, the platform was built on Python 3 standard library (REST backend, SQLite) + a no-build browser SPA
(Leaflet from CDN, charts drawn as SVG). The 15-table design, JWT auth, roles, REST resources and 8-step workflow follow the spec.
`database/schema.sql` + `seed_species.sql` keep the **MySQL 8** version of the schema for a future Spring Boot migration (written, not executed).

## Status
| Item | Status | Evidence |
|---|---|---|
| Auth (JWT, PBKDF2, lockout after 5 fails), register (Viewer) | DONE, tested | test_e2e 01 |
| Roles + org isolation on every endpoint | DONE, tested | test_e2e 02, 05 |
| Organizations / Users / Projects / surveyor assignment | DONE, tested | test_e2e 11, UI 3 |
| Tree lifecycle draft->submit->approve/reject, assessments history | DONE, tested | test_e2e 03, 04 |
| Photos upload/retrieve + OpenCV quality check | DONE, tested | test_e2e 06, UI 1 |
| AI species via PlantNet client | DONE; tested against a **mock** PlantNet only | test_e2e 07 - NOT verified against the live PlantNet API |
| AI unavailable -> honest 503 (no fabricated predictions) | DONE, tested | test_e2e 08 |
| Carbon/biomass/age (reproducible, params stored) | DONE, tested | 9 unit tests + e2e 03 |
| Dashboard (all from DB), GIS GeoJSON, inventory search/sort/paginate | DONE, tested | e2e 10, UI 1 |
| Reports PDF/XLSX/CSV x 7 types | DONE; files validated with openpyxl/poppler | e2e 10, UI 1 |
| 8-step wizard, all pages, light/dark theme, role-based nav | DONE, tested in headless Chromium | UI 1-3 |
| Leaflet map rendering / marker clustering / OSM tiles / location search | Logic tested with a stub; **real rendering not verified** (no internet in sandbox) | - |
| Port-5173 separate frontend (CORS) | Written, not browser-tested | - |

## Not done / limitations (honest list)
- Trained species/health/age model *infrastructure* is implemented (PyTorch models, FastAPI endpoints, training scripts) but **no weights are shipped**: they need a labelled photo dataset. Species ID therefore still depends on PlantNet (key required) and health falls back to the transparent checklist rule until `models/health.pt` exists.
- Species wood densities and growth rates are approximate/assumed; annual sequestration uses a simple growth assumption - calibrate with local data.
- Removal & replacement recommendations are a transparent rule-based triage (`/recommendations`), not a trained risk model; an arborist must confirm removals on site.
- SQLite suits a demo / small deployment; very large multi-user deployments should move to MySQL/PostgreSQL.
- Single-process server without TLS: put behind HTTPS reverse proxy for real deployment; set UTC_JWT_SECRET; change default admin password.
- Not tested on Windows / in Chrome-Firefox-Safari other than headless Chromium on Linux.

## Test log (delivery)
unit 9/9 | API e2e 12/12 | browser UI 3/3 | demo seed OK (30 trees: 30 trees, 10 species, 16.42 t C on dashboard).
