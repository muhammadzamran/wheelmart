-- ============================================================================
-- WheelMart — MySQL Schema
-- 4 related tables: admins · categories · vehicles · contact_messages
-- Relations: vehicles.category_id -> categories.id
--            vehicles.created_by  -> admins.id
-- Run via:  npm run db:init   (or manually: mysql -u root -p < schema.sql)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS wheelmart
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE wheelmart;

-- ----------------------------------------------------------------------------
-- admins: admin users (multi-admin, super_admin manages accounts)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admins (
  id            INT UNSIGNED     NOT NULL AUTO_INCREMENT,
  name          VARCHAR(80)      NOT NULL,
  username      VARCHAR(40)      NOT NULL,
  password_hash VARCHAR(255)     NOT NULL,
  role          ENUM('super_admin', 'admin') NOT NULL DEFAULT 'admin',
  full_name     VARCHAR(80)  NULL,
  email         VARCHAR(120) NULL,
  phone         VARCHAR(30)  NULL,
  photo         VARCHAR(255) NULL,
  status        ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
  last_login_at TIMESTAMP    NULL DEFAULT NULL,
  role_id       INT UNSIGNED NULL,
  created_at    TIMESTAMP        NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_admins_username (username)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- categories: vehicle categories (seeded from owner's list)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS categories (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name        VARCHAR(60)   NOT NULL,
  slug        VARCHAR(70)   NOT NULL,
  description VARCHAR(255)  NULL,
  is_active   TINYINT(1)    NOT NULL DEFAULT 1,
  sort_order  SMALLINT      NOT NULL DEFAULT 0,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name),
  UNIQUE KEY uq_categories_slug (slug)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- vehicles: marketplace listings
-- fuel/transmission include 'N/A' for bicycles etc.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicles (
  id           INT UNSIGNED   NOT NULL AUTO_INCREMENT,
  category_id  INT UNSIGNED   NULL,
  title        VARCHAR(120)   NOT NULL,
  brand        VARCHAR(60)    NOT NULL,
  model        VARCHAR(60)    NOT NULL,
  year         SMALLINT UNSIGNED NOT NULL,
  price        DECIMAL(12, 2) NOT NULL,
  fuel         ENUM('Petrol', 'Diesel', 'Hybrid', 'Electric', 'CNG', 'N/A')
               NOT NULL DEFAULT 'Petrol',
  transmission ENUM('Automatic', 'Manual', 'N/A')
               NOT NULL DEFAULT 'Manual',
  engine             VARCHAR(80)       NULL,
  engine_capacity_cc SMALLINT UNSIGNED NULL,
  registration_city  VARCHAR(60)       NULL,
  city_location      VARCHAR(60)       NULL,
  color              VARCHAR(40)       NULL,
  body_type          VARCHAR(40)       NULL,
  assembly_type      ENUM('Local', 'Imported') NULL,
  country            VARCHAR(80)       NULL,
  city               VARCHAR(80)       NULL,
  registration_year  SMALLINT UNSIGNED NULL,
  registered_in      VARCHAR(80)       NULL,
  mileage      INT UNSIGNED   NULL,
  description  TEXT           NULL,
  about_vehicle TEXT          NULL,
  features      TEXT          NULL,
  image        VARCHAR(255)   NULL,
  is_featured  TINYINT(1)     NOT NULL DEFAULT 0,
  status       ENUM('active', 'sold') NOT NULL DEFAULT 'active',
  created_by   INT UNSIGNED   NULL,
  created_at   TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_vehicles_category (category_id),
  KEY idx_vehicles_featured (is_featured, status),
  KEY idx_vehicles_search (title, brand, model),
  CONSTRAINT fk_vehicles_category
    FOREIGN KEY (category_id) REFERENCES categories (id)
    ON DELETE SET NULL,
  CONSTRAINT fk_vehicles_admin
    FOREIGN KEY (created_by) REFERENCES admins (id)
    ON DELETE SET NULL
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- sessions: express-mysql-session store (secure persistent sessions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  session_id VARCHAR(128) NOT NULL,
  expires    INT UNSIGNED NOT NULL,
  data       MEDIUMTEXT,
  PRIMARY KEY (session_id)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- contact_messages: inquiries from the public contact form
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS contact_messages (
  id         INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name       VARCHAR(80)   NOT NULL,
  email      VARCHAR(120)  NOT NULL,
  phone      VARCHAR(30)   NULL,
  subject    VARCHAR(120)  NULL,
  message    VARCHAR(500)  NOT NULL,
  status     ENUM('new','read','replied','resolved','closed') NOT NULL DEFAULT 'new',
  is_starred TINYINT(1)    NOT NULL DEFAULT 0,
  replied_at TIMESTAMP     NULL DEFAULT NULL,
  is_read    TINYINT(1)    NOT NULL DEFAULT 0,
  created_at TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_messages_read (is_read)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- vehicle_images: multiple images per vehicle (one flagged as cover)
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
-- vehicle_inspections: WheelMart Inspection Report scores (0-100 each).
-- Overall rating is derived at read time, never stored.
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
-- vehicle_enquiries: per-vehicle "Send Us Message" leads.
-- vehicle_id is SET NULL on delete so lead history survives; vehicle_label
-- keeps a readable snapshot of which vehicle it referred to.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vehicle_enquiries (
  id            INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  vehicle_id    INT UNSIGNED  NULL,
  vehicle_label VARCHAR(160)  NULL,
  name          VARCHAR(80)   NOT NULL,
  email         VARCHAR(120)  NOT NULL,
  phone         VARCHAR(30)   NOT NULL,
  message       VARCHAR(500)  NOT NULL,
  status        ENUM('new','read','replied','resolved','closed') NOT NULL DEFAULT 'new',
  is_starred    TINYINT(1)    NOT NULL DEFAULT 0,
  replied_at    TIMESTAMP     NULL DEFAULT NULL,
  created_at    TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_enquiries_status (status, created_at),
  KEY idx_enquiries_vehicle (vehicle_id),
  CONSTRAINT fk_enquiries_vehicle
    FOREIGN KEY (vehicle_id) REFERENCES vehicles (id)
    ON DELETE SET NULL
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- conversation_replies: shared reply thread for BOTH inboxes.
-- thread_type 'message' -> contact_messages.id, 'enquiry' -> vehicle_enquiries.id
-- email_status: pending (SMTP not configured) | sent | failed
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS conversation_replies (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  thread_type  ENUM('message', 'enquiry') NOT NULL,
  thread_id    INT UNSIGNED NOT NULL,
  admin_id     INT UNSIGNED NULL,
  body         TEXT         NOT NULL,
  email_status ENUM('pending', 'sent', 'failed') NOT NULL DEFAULT 'pending',
  error_note   VARCHAR(255) NULL,
  sent_at      TIMESTAMP    NULL DEFAULT NULL,
  created_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_replies_thread (thread_type, thread_id, created_at),
  CONSTRAINT fk_replies_admin
    FOREIGN KEY (admin_id) REFERENCES admins (id)
    ON DELETE SET NULL
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- team_members: managed team shown on the public About page.
-- sort_order controls display order; is_active hides a member publicly
-- without deleting them.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS team_members (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name         VARCHAR(80)   NOT NULL,
  position     VARCHAR(80)   NOT NULL,
  bio          VARCHAR(600)  NULL,
  email        VARCHAR(120)  NULL,
  phone        VARCHAR(30)   NULL,
  linkedin_url VARCHAR(255)  NULL,
  github_url   VARCHAR(255)  NULL,
  photo        VARCHAR(255)  NULL,
  sort_order   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_active    TINYINT(1)    NOT NULL DEFAULT 1,
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_team_active_order (is_active, sort_order)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- roles: assignable labels for admin users.
-- No permission data is attached by design — super_admin remains the only
-- privileged tier, enforced by requireSuperAdmin via admins.role.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name        VARCHAR(60)  NOT NULL,
  slug        VARCHAR(60)  NOT NULL,
  description VARCHAR(255) NULL,
  is_active   TINYINT(1)   NOT NULL DEFAULT 1,
  is_system   TINYINT(1)   NOT NULL DEFAULT 0,
  created_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
                           ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_roles_slug (slug)
) ENGINE = InnoDB;
