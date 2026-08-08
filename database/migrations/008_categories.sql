-- ============================================================================
-- WheelMart — Migration 008: Category management fields
--
-- ADDITIVE ONLY. Adds the columns needed for the Admin → Categories section.
--
--   is_active   — inactive categories stay in the admin panel but are hidden
--                 from the public category list/filter
--   description — optional short note shown in the admin table
--   sort_order  — reserved for future ordering; defaults keep current order
--
-- PRESERVED DELIBERATELY:
--   · existing category ids, names and slugs are untouched
--   · the vehicles.category_id foreign key is NOT modified
--   · every existing category defaults to is_active = 1, so the public site
--     behaves exactly as before this migration ran
--
-- No "USE <database>" — the runner connects using DB_NAME.
-- ============================================================================

ALTER TABLE categories
  ADD COLUMN description VARCHAR(255) NULL AFTER slug,
  ADD COLUMN is_active   TINYINT(1)   NOT NULL DEFAULT 1 AFTER description,
  ADD COLUMN sort_order  SMALLINT     NOT NULL DEFAULT 0 AFTER is_active;

-- Index for the public "active categories" lookup.
CREATE INDEX idx_categories_active ON categories (is_active, name);
