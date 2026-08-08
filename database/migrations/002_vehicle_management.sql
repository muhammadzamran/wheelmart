-- ============================================================================
-- WheelMart — Migration 002: Vehicle Management System
--
-- ADDITIVE ONLY. Existing rows and columns are never dropped or altered in a
-- destructive way, so running this against a populated database is safe.
--
-- Adds:
--   1. Extended specification columns on `vehicles`
--   2. `vehicle_images`      — multiple images per vehicle (1:N)
--   3. `vehicle_inspections` — WheelMart Inspection Report scores (1:1)
--   4. `vehicle_enquiries`   — "Send Us Message" leads per vehicle (1:N)
--   5. `phone` + `subject` on `contact_messages` (closes the gap left by the
--      contact-form frontend work in the previous phase)
--
-- Run via:  npm run db:migrate
-- ============================================================================

-- NOTE: intentionally no "USE <database>" statement. The migration runner
-- connects with the database from DB_NAME (.env), so this file applies to
-- whichever database is configured rather than a hardcoded name.

-- ----------------------------------------------------------------------------
-- 1. Extended vehicle specifications
--
-- All nullable: existing placeholder vehicles remain valid with these empty,
-- and the admin fills them in later from the vehicle form.
--
-- NOTE: these use plain ADD COLUMN (not IF NOT EXISTS, which MySQL 8 does not
-- support). The migration runner treats "duplicate column" errors as
-- already-applied and continues, so re-running this file is safe.
-- ----------------------------------------------------------------------------

ALTER TABLE vehicles
  ADD COLUMN engine             VARCHAR(80)      NULL AFTER transmission,
  ADD COLUMN engine_capacity_cc SMALLINT UNSIGNED NULL AFTER engine,
  ADD COLUMN registration_city  VARCHAR(60)      NULL AFTER engine_capacity_cc,
  ADD COLUMN city_location      VARCHAR(60)      NULL AFTER registration_city,
  ADD COLUMN color              VARCHAR(40)      NULL AFTER city_location,
  ADD COLUMN body_type          VARCHAR(40)      NULL AFTER color,
  ADD COLUMN assembly_type      ENUM('Local', 'Imported') NULL AFTER body_type,
  ADD COLUMN about_vehicle      TEXT             NULL AFTER description;

-- ----------------------------------------------------------------------------
-- 2. vehicle_images — multiple images per vehicle
--
-- `sort_order` drives gallery ordering (admin can reorder).
-- `is_cover` marks the single image used on vehicle cards. The application
-- guarantees at most one cover per vehicle.
--
-- ON DELETE CASCADE: deleting a vehicle removes its image rows automatically.
-- The controller deletes the physical files before removing the vehicle.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS vehicle_images (
  id         INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  vehicle_id INT UNSIGNED  NOT NULL,
  image_path VARCHAR(255)  NOT NULL,
  sort_order SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_cover   TINYINT(1)    NOT NULL DEFAULT 0,
  created_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vehicle_images_vehicle (vehicle_id, sort_order),
  KEY idx_vehicle_images_cover (vehicle_id, is_cover),
  CONSTRAINT fk_vehicle_images_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES vehicles (id)
    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- 3. vehicle_inspections — WheelMart Inspection Report
--
-- One row per vehicle (UNIQUE vehicle_id). Each score is a 0–100 percentage.
--
-- The Overall Rating is deliberately NOT stored: it is derived from these five
-- values at read time, so it can never drift out of sync with them.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS vehicle_inspections (
  id                  INT UNSIGNED NOT NULL AUTO_INCREMENT,
  vehicle_id          INT UNSIGNED NOT NULL,
  exterior_body       TINYINT UNSIGNED NOT NULL DEFAULT 0,
  engine_transmission TINYINT UNSIGNED NOT NULL DEFAULT 0,
  suspension_steering TINYINT UNSIGNED NOT NULL DEFAULT 0,
  interior            TINYINT UNSIGNED NOT NULL DEFAULT 0,
  ac_heater           TINYINT UNSIGNED NOT NULL DEFAULT 0,
  updated_at          TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                                   ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_vehicle_inspections_vehicle (vehicle_id),
  CONSTRAINT fk_vehicle_inspections_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES vehicles (id)
    ON DELETE CASCADE
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- 4. vehicle_enquiries — "Send Us Message" leads
--
-- ON DELETE SET NULL (not CASCADE): if a vehicle is sold and deleted, the
-- enquiry history is preserved for the admin's records. `vehicle_label` keeps
-- a human-readable snapshot so an orphaned enquiry still says which car it was
-- about.
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS vehicle_enquiries (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  vehicle_id    INT UNSIGNED  NULL,
  vehicle_label VARCHAR(160)  NULL,
  name          VARCHAR(80)   NOT NULL,
  email         VARCHAR(120)  NOT NULL,
  phone         VARCHAR(30)   NOT NULL,
  message       VARCHAR(500)  NOT NULL,
  status        ENUM('new', 'replied', 'closed') NOT NULL DEFAULT 'new',
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_enquiries_status (status, created_at),
  KEY idx_enquiries_vehicle (vehicle_id),
  CONSTRAINT fk_enquiries_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES vehicles (id)
    ON DELETE SET NULL
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- 5. contact_messages: phone + subject
--
-- The public contact form already collects these client-side; these columns
-- let the server persist them.
-- ----------------------------------------------------------------------------

ALTER TABLE contact_messages
  ADD COLUMN phone   VARCHAR(30)  NULL AFTER email,
  ADD COLUMN subject VARCHAR(120) NULL AFTER phone;
