# ArborCarbon Platform - Migration Summary

## Architecture Overview

| Component | Legacy Stack | New Target Stack |
|---|---|---|
| **Backend** | Python REST API (http.server) | **Java 17 + Spring Boot 3.2.0** |
| **Database** | SQLite 3 | **MySQL 8** (JPA / Hibernate) |
| **Frontend** | Vanilla JS Browser SPA | **React 18 + Vite** |
| **AI Integration** | Python script | **Direct PlantNet API Client + AI Proxy** |
| **API Key Used** | - | `2b1085cbDhV2coqoViv1sOvfe` |

---

## 1. Spring Boot Backend (`backend-spring/`)

- **Entities (15 tables + enums)**:
  - `Role` (`roles`) - ADMIN, ORG_MANAGER, SURVEYOR, VIEWER
  - `Organization` (`organizations`)
  - `User` (`users`) - BCrypt password hashing, organization association
  - `Project` (`projects`) - Target tree counts, coordinates, statuses
  - `SurveyorAssignment` (`surveyor_assignments`) - Multi-tenant surveyor project mapping
  - `TreeSpecies` (`tree_species`) - Wood density, DBH growth rates, native flags
  - `Tree` (`trees`) - Status lifecycle (DRAFT -> SUBMITTED -> APPROVED / REJECTED)
  - `TreeLocation` (`tree_locations`) - Lat/Lng coordinates, accuracy, source
  - `TreeImage` (`tree_images`) - Stored photos, content types, quality status
  - `TreeMeasurement` (`tree_measurements`) - Height, DBH, Girth, Canopy width, Age
  - `TreeHealthAssessment` (`tree_health_assessments`) - Leaf, branch, trunk conditions, pest/disease
  - `AiPrediction` (`ai_predictions`) - Engine, model version, confidence, alternatives JSON
  - `CarbonAssessment` (`carbon_assessments`) - AGB, BGB, Total biomass, Carbon (kg), CO2e (kg), Annual CO2e
  - `Report` (`reports`) - Audit of generated PDF, XLSX, and CSV reports
  - `AuditLog` (`audit_logs`) - System actions and entity audit trail
  - `Setting` (`settings`) - Allometric root:shoot ratio (0.26) and carbon fraction (0.47)

- **Security**:
  - JWT token-based authentication (HS256)
  - Role-based authorization (`@PreAuthorize`)
  - Organization data isolation on all endpoints
  - Rate limiting on failed login attempts

- **Allometric Carbon Science**:
  - Pan-tropical model (Chave et al. 2014, Eq. 7): $AGB = 0.0673 \times (\rho \times DBH^2 \times H)^{0.976}$
  - Below-ground biomass: $BGB = AGB \times 0.26$
  - Carbon stored: $C = Biomass \times 0.47$
  - Carbon dioxide equivalent: $CO_2e = C \times \frac{44}{12}$
  - Annual sequestration estimated via DBH increment growth factor

- **AI Integration**:
  - Integrated with the PlantNet REST API using API Key: `2b1085cbDhV2coqoViv1sOvfe`
  - Multipart image payload construction and species identification
  - Rule-based transparent health scoring

---

## 2. React + Vite Frontend (`frontend-react/`)

- Modern React with hooks, Context API (`AuthContext`), and React Router v6
- **Pages**:
  - `Dashboard`: KPIs, distribution bar charts, health breakdown, environmental insights
  - `Projects`: Project cards and tables, CRUD modals, surveyor assignments
  - `TreeRegistration`: Full 8-step wizard (Project -> Photos -> AI Species -> Measurements -> Health -> Carbon -> Location -> Review)
  - `TreeInventory`: Searchable, sortable, paginated tree register with multi-criteria filters
  - `TreeDetails`: Complete view of all histories (measurements, health, carbon, images, AI) with review workflows (Approve/Reject)
  - `GisMap`: Spatial view of all tree coordinates with health indicators
  - `CarbonAnalytics`: Breakdown of biomass, carbon storage, and annual sequestration by species
  - `Reports`: On-demand generation and download of PDF, Excel (XLSX), and CSV reports
  - `Users` & `Organizations`: Administration and role management
  - `Settings`: Password change, allometric parameter tuning, AI status
  - `AiIdentification`: Dedicated photo-based species identification tool
  - `TreeAssessment`: Fast input form for ongoing field surveys on existing trees

---

## 3. How to Run

### Option A: Using the batch launcher
Double-click `start-all.bat` (or run it in PowerShell/CMD).

### Option B: Running individually

1. **Start Backend**:
   ```bash
   cd backend-spring
   mvn spring-boot:run
   ```
   Backend starts on: `http://localhost:8080`

2. **Start Frontend**:
   ```bash
   cd frontend-react
   npm run dev
   ```
   Frontend starts on: `http://localhost:5173`

### Default Credentials
- **Admin**: `admin@utc.local` / `Admin@123`
