# Implementation Plan - AI-Based Urban Tree and Carbon Assessment Platform
> NOTE: the delivered build uses Python stdlib + SQLite + browser SPA instead of Spring Boot/MySQL/React (see DEVELOPMENT_PROGRESS.md). Sections below describe the original plan and the references.

## 1. What the references say
**Poster (primary):** 8-step workflow: photo -> computer vision -> species ID (PlantNet) -> measurements (height, DBH, crown) ->
allometric model -> biomass/carbon -> GIS map -> sustainability dashboard. Expected outputs: total trees, species diversity,
carbon stored, annual sequestration. Stack: Python/OpenCV/PlantNet/ML, Java/Spring Boot/MySQL, React/Leaflet/OpenStreetMap.

**Screenshots (13, prototype "ArborCarbon AI", Pune):** 7-step survey (Location -> Photos -> Girth & DBH -> AI Species -> Tree Health ->
Removal -> Review); fixed 3 m photo protocol with 4 photos (front, trunk, leaf/flower, surroundings) and an OpenCV quality check;
girth measured at 1.37 m, DBH = girth/pi (125 cm -> 39.79 cm); AI species card with confidence + alternatives + surveyor confirmation;
health scale; visible-condition checklist; removal justification with replacement-species recommendations (Neem/Karanj/Amaltas) scored
on suitability, carbon offset, biodiversity, urban compatibility; dashboard with KPI cards (trees, tonnes C, CO2e/yr), species bar chart, donut charts.

## 2. Decisions and assumptions
| # | Decision |
|---|----------|
| A1 | Photo set = 4 images (full, trunk, leaf/canopy, surroundings) per screenshots; spec's 3 are the required minimum. |
| A2 | Survey wizard keeps spec's 8 steps and adds an optional "Removal & Replacement" panel inside Step 8 (from screenshots). |
| A3 | Biomass: Chave 2014 Eq.7 (pan-tropical) + root:shoot 0.26 + carbon fraction 0.47 (IPCC). All values flagged ESTIMATE. |
| A4 | Species wood density / growth rates in seed data are approximate/assumed; admin-editable; must be verified before publication. |
| A5 | Every value carries provenance: MANUAL / AI_PREDICTED / VERIFIED / ESTIMATED. |
| A6 | Species ID: PlantNet API (key via env `PLANTNET_API_KEY`) -> else local trained model if present in `models/` -> else the service returns `503 MODEL_UNAVAILABLE` with a clear message. No fabricated predictions. |
| A7 | Health AI: only OpenCV image-quality + simple colour-based indicators ("rule-based, not a trained model") until a labelled dataset is supplied; surveyor's checklist is authoritative. |
| A8 | Images stored on local disk (`backend uploads/`), paths in MySQL. Org isolation enforced in service layer by `organization_id`. |
| A9 | Auth: JWT (HS256, secret from env), BCrypt passwords. Self-registration creates VIEWER only; higher roles assigned by Admin/Manager. |
| A10 | Reports: PDF (OpenPDF), XLSX (Apache POI), CSV; each includes method + data-quality section. |

## 3. Architecture
React(5173) --REST/JWT--> Spring Boot(8080) --JPA--> MySQL(3306);  Spring Boot --HTTP--> FastAPI(8001) (+ PlantNet).
Backend packages: config, security, auth, user, organization, project, tree, image, measurement, health, ai, carbon, gis, report, audit, common.
Carbon is computed in ONE place (Python `allometry.py`); Spring calls `/carbon/estimate` and stores the result with its parameters
so every number is reproducible from `carbon_assessments.parameters_json`.

## 4. Roles x permissions (enforced with `@PreAuthorize` + org-scoped queries)
ADMIN: everything. ORG_MANAGER: own org projects/users(surveyor)/trees/approvals/reports. SURVEYOR: create/edit own DRAFT trees in assigned projects, submit.
VIEWER: read APPROVED trees, map, dashboards, reports of own org.

## 5. Phases and exit criteria
P1 skeleton+DB+science core (this delivery) | P2 Spring entities/repos/security | P3 auth+roles | P4 React shell+dashboard |
P5 projects+tree wizard | P6 uploads+AI | P7 measurements+health | P8 carbon wiring | P9 GIS | P10 analytics+reports | P11 E2E tests | P12 docs.
Each phase exits only when it compiles and its tests pass; results logged in DEVELOPMENT_PROGRESS.md.
