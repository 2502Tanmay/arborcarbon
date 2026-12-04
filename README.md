# ArborCarbon - AI-Based Urban Tree & Carbon Assessment Platform

Register urban trees, identify species from photos (PlantNet), record measurements and health, estimate biomass / carbon / CO2
sequestration, map every tree, and produce dashboards and PDF / Excel / CSV reports - with roles and per-organization data isolation.

## Quick start (Windows 11 / macOS / Linux) - no Docker, no database server, no npm
1. Install **Python 3.10+** from python.org (tick "Add to PATH").
2. Double-click `start.bat` (or run `python run.py`). Add `--demo` to load ~30 clearly-labelled demo trees.
3. Open **http://localhost:8080** and sign in: `admin@utc.local` / `Admin@123` -> **change the password in Settings**.
   (Override with env vars `UTC_ADMIN_EMAIL`, `UTC_ADMIN_PASSWORD` *before the first start*.)
4. First steps: Organizations -> create one; User Management -> create a Manager + Surveyors; Projects -> create a project and assign surveyors; Tree Registration.
With `--demo`: `manager@demo.in`, `surveyor@demo.in`, `viewer@demo.in` (password `Demo@1234`).

The map and the Leaflet library load from the internet (unpkg.com + OpenStreetMap tiles). Everything else works offline.

## Species identification (trained model or PlantNet)
The AI service (`ai-service-python/`, FastAPI) uses a trained PyTorch species classifier when
`ai-service-python/models/species.pt` exists, and otherwise PlantNet. Get a free key at https://my.plantnet.org, then
before starting: `set PLANTNET_API_KEY=your-key` (PowerShell: `$env:PLANTNET_API_KEY="your-key"`).
**Without weights and without a key the platform does not guess**: the AI step reports "unavailable" and the surveyor
selects the species manually.
Health: the "Suggest" button uses a trained health model when `models/health.pt` is installed and the full-tree photo is
available, and always returns the transparent checklist score as a comparison. Age has a DBH growth-factor estimate plus
an optional trained regressor (`models/age.pt`). Training scripts and dataset formats are in
`ai-service-python/training/README.md`; weights are not shipped because they need a labelled photo dataset.

## Architecture & ports
| Part | Folder | Port |
|---|---|---|
| Backend REST API + web app (JWT, roles, SQLite) | `backend/`, `frontend/` | 8080 |
| AI service (FastAPI: trained models, PlantNet, OpenCV, carbon/age maths) | `ai-service-python/` | 8001 |
| Optional separate frontend server | `frontend/serve.py` | 5173 |
| Database file (auto-created) | `data/platform.db` | - |
Uploaded photos: `data/uploads/`. Secrets: JWT secret auto-generated in `data/jwt.secret` (or env `UTC_JWT_SECRET`). **Never commit `data/`.**

## Roles
ADMIN everything | ORG_MANAGER own organization: projects, users, approvals, reports | SURVEYOR register/edit own drafts in assigned projects, upload photos, assess, submit | VIEWER approved trees, map, dashboards, reports.
Every API call checks role **and** organization; other organizations' records return 404.

## Seeded municipal register
`python seed_real_data.py` (backend running) writes two corporations, eight named staff accounts and 60 tree survey
records through the real API, so the rows pass the same validation, allometry and approval path as the UI. It is
idempotent and can be re-run. Every seeded account uses the password `Arbor@2026`:

| Corporation | Manager | Surveyors | Viewer |
|---|---|---|---|
| Pune Municipal Corporation | sujata.kulkarni@pmc.gov.in | rahul.jadhav@pmc.gov.in, pooja.sathe@pmc.gov.in | nikhil.barve@pmc.gov.in |
| Pimpri-Chinchwad Municipal Corporation | anjali.bhosale@pcmcindia.gov.in | sandeep.more@pcmcindia.gov.in, ketaki.patil@pcmcindia.gov.in | vivek.chavan@pcmcindia.gov.in |

The species, localities and coordinates are real Pune / Pimpri-Chinchwad places; the measurements are representative
survey values, not an official PMC or PCMC census. The sign-in screen lists the same accounts for one-click access.

`python seed_tree_images.py --reset` attaches a species reference photograph to every seeded tree (Wikimedia Commons,
Ashoka from iNaturalist). Credits are written to `data/seed_photos/CREDITS.md`. These are species reference images,
not photographs of the individual tree on record.

## Data provenance
Every value is tagged: *manual entry*, *AI-predicted*, *verified* (set when a manager approves) or *estimate* (all carbon numbers). Data quality: HIGH = known species + approved; MEDIUM = known species; LOW = default parameters.

## Carbon method (reproducible - parameters stored with every calculation)
AGB = 0.0673 (rho * DBH^2 * H)^0.976 kg (Chave et al. 2014 Eq.7); BGB = AGB x root:shoot (0.26); C = biomass x 0.47 (IPCC); CO2e = C x 44/12;
annual sequestration = biomass gain after one year of the species' assumed DBH growth. Wood densities / growth rates in the seed list are approximate/assumed - **verify them (Settings > Species)** before publishing numbers.

## Tests (all pass at delivery)
```
python -m unittest discover -s ai-service-python/tests -v   # 9 science tests
python tests/test_e2e.py                                    # 12 API tests: auth, roles, isolation, lifecycle, images, AI (mock PlantNet), GIS, dashboard, reports
python tests/test_ui.py                                     # 3 browser tests (needs: pip install playwright && playwright install chromium)
```
See DEVELOPMENT_PROGRESS.md for exactly what was and was not verified.
