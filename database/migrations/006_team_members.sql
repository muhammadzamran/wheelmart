-- ============================================================================
-- WheelMart — Migration 006: Team members management
--
-- ADDITIVE ONLY. Replaces hardcoded team content with a managed table so the
-- admin can add, edit, reorder, hide and delete members.
--
--   sort_order  — controls display order on the public About page (low first)
--   is_active   — inactive members stay in the admin panel but are hidden
--                 publicly, so nobody has to be deleted to remove them
--   photo       — path under /uploads/team/, managed by the existing
--                 multer upload system
--
-- No "USE <database>" — the runner connects using DB_NAME.
-- ============================================================================

CREATE TABLE IF NOT EXISTS team_members (
  id          INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name        VARCHAR(80)   NOT NULL,
  position    VARCHAR(80)   NOT NULL,
  bio         VARCHAR(600)  NULL,
  email       VARCHAR(120)  NULL,
  phone       VARCHAR(30)   NULL,
  linkedin_url VARCHAR(255) NULL,
  github_url  VARCHAR(255)  NULL,
  photo       VARCHAR(255)  NULL,
  sort_order  SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  is_active   TINYINT(1)    NOT NULL DEFAULT 1,
  created_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                            ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_team_active_order (is_active, sort_order)
) ENGINE = InnoDB;
