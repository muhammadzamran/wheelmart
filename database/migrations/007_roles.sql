-- ============================================================================
-- WheelMart — Migration 007: Roles & extended admin users
--
-- ADDITIVE ONLY.
--
-- SCOPE NOTE: roles are labels plus an assignment. There is deliberately no
-- permission matrix, no per-page access control and no role hierarchy —
-- `super_admin` remains the only privileged tier, enforced by the existing
-- requireSuperAdmin middleware via the legacy `admins.role` column.
--
-- The legacy `admins.role` ENUM is KEPT and kept in sync with `role_id`, so
-- authentication, sessions and requireSuperAdmin continue working unchanged.
--
-- No "USE <database>" — the runner connects using DB_NAME.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. roles
--
-- is_system marks roles the application protects from deletion/deactivation
-- (only Super Admin). Everything else is fully editable, and unlimited extra
-- roles can be created from the admin panel.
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

-- Seed the nine default roles (idempotent — re-running changes nothing and
-- preserves any edits already made to these rows).
INSERT INTO roles (name, slug, description, is_system)
SELECT * FROM (
  SELECT 'Super Admin' AS n, 'super_admin' AS s, 'Full access to every part of the admin panel.' AS d, 1 AS y UNION ALL
  SELECT 'Admin', 'admin', 'General administrator.', 0 UNION ALL
  SELECT 'Manager', 'manager', 'Oversees day-to-day operations.', 0 UNION ALL
  SELECT 'Sales Manager', 'sales-manager', 'Leads the sales team.', 0 UNION ALL
  SELECT 'Sales Executive', 'sales-executive', 'Handles customer sales and enquiries.', 0 UNION ALL
  SELECT 'Employee', 'employee', 'General staff member.', 0 UNION ALL
  SELECT 'Inventory Manager', 'inventory-manager', 'Manages vehicle stock and listings.', 0 UNION ALL
  SELECT 'Customer Support', 'customer-support', 'Responds to customer messages and enquiries.', 0 UNION ALL
  SELECT 'Marketing Manager', 'marketing-manager', 'Handles promotion and featured listings.', 0
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM roles);

-- ----------------------------------------------------------------------------
-- 2. admins: profile fields, status, last login and the role link
--
-- ON DELETE RESTRICT: the database itself refuses to delete a role that is
-- still assigned to an admin, backing up the application-level check.
-- ----------------------------------------------------------------------------

ALTER TABLE admins
  ADD COLUMN full_name     VARCHAR(80)  NULL AFTER name,
  ADD COLUMN email         VARCHAR(120) NULL AFTER full_name,
  ADD COLUMN phone         VARCHAR(30)  NULL AFTER email,
  ADD COLUMN photo         VARCHAR(255) NULL AFTER phone,
  ADD COLUMN status        ENUM('active', 'inactive') NOT NULL DEFAULT 'active' AFTER photo,
  ADD COLUMN last_login_at TIMESTAMP    NULL DEFAULT NULL AFTER status,
  ADD COLUMN role_id       INT UNSIGNED NULL AFTER role;

-- Backfill full_name from the existing name column.
UPDATE admins SET full_name = name WHERE full_name IS NULL;

-- Link every existing admin to the matching seeded role.
UPDATE admins a
  JOIN roles r ON r.slug = a.role
   SET a.role_id = r.id
 WHERE a.role_id IS NULL;

-- Anything unmatched falls back to the generic Admin role.
UPDATE admins
   SET role_id = (SELECT id FROM roles WHERE slug = 'admin' LIMIT 1)
 WHERE role_id IS NULL;

ALTER TABLE admins
  ADD CONSTRAINT fk_admins_role
  FOREIGN KEY (role_id) REFERENCES roles (id)
  ON DELETE RESTRICT;
