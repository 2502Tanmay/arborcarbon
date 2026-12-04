-- AI-Based Urban Tree and Carbon Assessment Platform  |  MySQL 8
-- Run: mysql -u root -p < database/schema.sql
CREATE DATABASE IF NOT EXISTS urban_tree_carbon CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE urban_tree_carbon;

CREATE TABLE roles (
  id TINYINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name ENUM('ADMIN','ORG_MANAGER','SURVEYOR','VIEWER') NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE organizations (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(200) NOT NULL UNIQUE,
  city VARCHAR(100), contact_email VARCHAR(150),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE users (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  organization_id BIGINT NULL,                       -- NULL only for platform ADMIN
  role_id TINYINT UNSIGNED NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(100) NOT NULL,               -- BCrypt
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_users_org  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_users_role FOREIGN KEY (role_id) REFERENCES roles(id),
  INDEX idx_users_org (organization_id)
) ENGINE=InnoDB;

CREATE TABLE projects (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  organization_id BIGINT NOT NULL,
  name VARCHAR(200) NOT NULL,
  description TEXT, city VARCHAR(100), area VARCHAR(150),
  center_lat DECIMAL(9,6), center_lng DECIMAL(9,6),
  target_tree_count INT UNSIGNED,
  status ENUM('PLANNED','ACTIVE','COMPLETED','ARCHIVED') NOT NULL DEFAULT 'ACTIVE',
  created_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_proj_org  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_proj_user FOREIGN KEY (created_by) REFERENCES users(id),
  UNIQUE KEY uq_proj_org_name (organization_id, name)
) ENGINE=InnoDB;

CREATE TABLE surveyor_assignments (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  project_id BIGINT NOT NULL, surveyor_id BIGINT NOT NULL,
  assigned_by BIGINT NOT NULL,
  assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sa_proj FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  CONSTRAINT fk_sa_user FOREIGN KEY (surveyor_id) REFERENCES users(id),
  CONSTRAINT fk_sa_by   FOREIGN KEY (assigned_by) REFERENCES users(id),
  UNIQUE KEY uq_sa (project_id, surveyor_id)
) ENGINE=InnoDB;

-- Species reference data: wood density (carbon calc) and growth rate (age calc)
CREATE TABLE tree_species (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  scientific_name VARCHAR(200) NOT NULL UNIQUE,
  common_name VARCHAR(150),
  family VARCHAR(100),
  wood_density_g_cm3 DECIMAL(4,3) NOT NULL DEFAULT 0.600,
  dbh_growth_cm_per_year DECIMAL(4,2) NOT NULL DEFAULT 1.00,
  is_native BOOLEAN,
  reference_note VARCHAR(255),
  INDEX idx_species_common (common_name)
) ENGINE=InnoDB;

CREATE TABLE trees (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_code VARCHAR(30) NOT NULL UNIQUE,            -- e.g. UTC-2026-000123
  organization_id BIGINT NOT NULL,                  -- denormalised for isolation filters
  project_id BIGINT NOT NULL,
  species_id BIGINT NULL,
  species_source ENUM('AI_PREDICTED','MANUAL','VERIFIED') NOT NULL DEFAULT 'MANUAL',
  status ENUM('DRAFT','SUBMITTED','APPROVED','REJECTED') NOT NULL DEFAULT 'DRAFT',
  city VARCHAR(100), area VARCHAR(150), location_text VARCHAR(255),
  registered_by BIGINT NOT NULL,
  approved_by BIGINT NULL, approved_at TIMESTAMP NULL, review_comment VARCHAR(500),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_tree_org  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_tree_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_tree_sp   FOREIGN KEY (species_id) REFERENCES tree_species(id),
  CONSTRAINT fk_tree_reg  FOREIGN KEY (registered_by) REFERENCES users(id),
  CONSTRAINT fk_tree_app  FOREIGN KEY (approved_by) REFERENCES users(id),
  INDEX idx_tree_org_status (organization_id, status),
  INDEX idx_tree_project (project_id), INDEX idx_tree_species (species_id)
) ENGINE=InnoDB;

CREATE TABLE tree_locations (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_id BIGINT NOT NULL UNIQUE,
  latitude DECIMAL(9,6) NOT NULL, longitude DECIMAL(9,6) NOT NULL,
  gps_accuracy_m DECIMAL(6,1),
  source ENUM('DEVICE_GPS','MAP_PICK','MANUAL') NOT NULL DEFAULT 'MAP_PICK',
  CONSTRAINT fk_loc_tree FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE,
  CONSTRAINT chk_lat CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT chk_lng CHECK (longitude BETWEEN -180 AND 180),
  INDEX idx_loc_coords (latitude, longitude)
) ENGINE=InnoDB;

CREATE TABLE tree_images (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_id BIGINT NOT NULL,
  image_type ENUM('FULL_TREE','TRUNK_BARK','LEAVES_CANOPY','SURROUNDINGS') NOT NULL,
  file_path VARCHAR(500) NOT NULL, content_type VARCHAR(60), size_bytes INT UNSIGNED,
  quality_status ENUM('PASSED','WARNING','FAILED','UNCHECKED') NOT NULL DEFAULT 'UNCHECKED',
  quality_detail VARCHAR(255),
  uploaded_by BIGINT NOT NULL,
  uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_img_tree FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE,
  CONSTRAINT fk_img_user FOREIGN KEY (uploaded_by) REFERENCES users(id),
  INDEX idx_img_tree (tree_id)
) ENGINE=InnoDB;

CREATE TABLE tree_measurements (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_id BIGINT NOT NULL,
  height_m DECIMAL(5,2) NOT NULL, girth_cm DECIMAL(7,2), dbh_cm DECIMAL(6,2) NOT NULL,
  canopy_width_m DECIMAL(5,2),
  age_years DECIMAL(5,1), age_source ENUM('KNOWN','ESTIMATED'),
  multi_stem BOOLEAN NOT NULL DEFAULT FALSE,
  measured_on DATE NOT NULL,
  data_source ENUM('MANUAL','AI_PREDICTED','VERIFIED') NOT NULL DEFAULT 'MANUAL',
  measured_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_meas_tree FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE,
  CONSTRAINT fk_meas_user FOREIGN KEY (measured_by) REFERENCES users(id),
  CONSTRAINT chk_meas CHECK (height_m > 0 AND dbh_cm > 0),
  INDEX idx_meas_tree_date (tree_id, measured_on)
) ENGINE=InnoDB;

CREATE TABLE tree_health_assessments (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_id BIGINT NOT NULL,
  leaf_condition ENUM('GOOD','FAIR','POOR') NOT NULL,
  branch_condition ENUM('GOOD','FAIR','POOR') NOT NULL,
  trunk_condition ENUM('GOOD','FAIR','POOR') NOT NULL,
  pest_damage BOOLEAN NOT NULL DEFAULT FALSE,
  disease_symptoms BOOLEAN NOT NULL DEFAULT FALSE,
  notes VARCHAR(1000),
  overall_condition ENUM('HEALTHY','MODERATE','UNHEALTHY','CRITICAL') NOT NULL,
  data_source ENUM('MANUAL','AI_PREDICTED','VERIFIED') NOT NULL DEFAULT 'MANUAL',
  assessed_by BIGINT NOT NULL,
  assessed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ha_tree FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE,
  CONSTRAINT fk_ha_user FOREIGN KEY (assessed_by) REFERENCES users(id),
  INDEX idx_ha_tree (tree_id, assessed_at)
) ENGINE=InnoDB;

CREATE TABLE ai_predictions (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_id BIGINT NULL, image_id BIGINT NULL,
  prediction_type ENUM('SPECIES','HEALTH','AGE') NOT NULL,
  engine VARCHAR(60) NOT NULL,                       -- 'plantnet' | 'local-model' | 'rule-based'
  model_version VARCHAR(60),
  top_label VARCHAR(200), confidence DECIMAL(5,2),   -- percent
  alternatives_json JSON, raw_response_json JSON,
  accepted_by_user BOOLEAN NULL,
  created_by BIGINT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ai_tree  FOREIGN KEY (tree_id)  REFERENCES trees(id) ON DELETE CASCADE,
  CONSTRAINT fk_ai_image FOREIGN KEY (image_id) REFERENCES tree_images(id) ON DELETE SET NULL,
  CONSTRAINT fk_ai_user  FOREIGN KEY (created_by) REFERENCES users(id),
  INDEX idx_ai_tree (tree_id, prediction_type)
) ENGINE=InnoDB;

CREATE TABLE carbon_assessments (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  tree_id BIGINT NOT NULL,
  measurement_id BIGINT NOT NULL,
  method VARCHAR(80) NOT NULL,                       -- e.g. 'Chave2014-eq4'
  wood_density_used DECIMAL(4,3) NOT NULL,
  agb_kg DECIMAL(12,3) NOT NULL, bgb_kg DECIMAL(12,3) NOT NULL, total_biomass_kg DECIMAL(12,3) NOT NULL,
  carbon_kg DECIMAL(12,3) NOT NULL, co2e_kg DECIMAL(12,3) NOT NULL,
  annual_co2e_kg DECIMAL(10,3) NOT NULL,
  parameters_json JSON NOT NULL,                     -- carbon fraction, root:shoot, growth, caveats
  data_quality ENUM('HIGH','MEDIUM','LOW') NOT NULL,
  calculated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ca_tree FOREIGN KEY (tree_id) REFERENCES trees(id) ON DELETE CASCADE,
  CONSTRAINT fk_ca_meas FOREIGN KEY (measurement_id) REFERENCES tree_measurements(id) ON DELETE CASCADE,
  INDEX idx_ca_tree (tree_id, calculated_at)
) ENGINE=InnoDB;

CREATE TABLE reports (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  organization_id BIGINT NULL, project_id BIGINT NULL,
  report_type ENUM('INVENTORY','SPECIES_DIVERSITY','HEALTH','BIOMASS','CARBON_STORAGE','ANNUAL_SEQUESTRATION','PROJECT_PERFORMANCE') NOT NULL,
  format ENUM('PDF','XLSX','CSV') NOT NULL,
  file_path VARCHAR(500), generated_by BIGINT NOT NULL,
  generated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rep_org  FOREIGN KEY (organization_id) REFERENCES organizations(id),
  CONSTRAINT fk_rep_proj FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_rep_user FOREIGN KEY (generated_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE audit_logs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NULL, action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60), entity_id BIGINT, detail VARCHAR(500), ip_address VARCHAR(45),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_audit_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_audit_entity (entity_type, entity_id), INDEX idx_audit_time (created_at)
) ENGINE=InnoDB;

INSERT INTO roles(name) VALUES ('ADMIN'),('ORG_MANAGER'),('SURVEYOR'),('VIEWER');
