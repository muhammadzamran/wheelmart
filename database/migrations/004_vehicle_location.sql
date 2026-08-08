-- ============================================================================
-- WheelMart — Migration 004: Vehicle location & registration details
--
-- ADDITIVE ONLY. Adds worldwide location support plus registration details
-- and a features list to the vehicles table.
--
--   country           — e.g. "Pakistan", "United Arab Emirates"
--   city              — e.g. "Lahore" (free text so custom cities work)
--   registration_year — the year the vehicle was registered (≠ model year)
--   registered_in     — province/state, e.g. "Punjab"
--   features          — newline-separated list of features
--
-- The older `city_location` / `registration_city` columns from migration 002
-- are intentionally LEFT IN PLACE so existing data is never lost. The model
-- falls back to them when the new columns are empty.
--
-- No "USE <database>" — the runner connects using DB_NAME.
-- ============================================================================

ALTER TABLE vehicles
  ADD COLUMN country           VARCHAR(80)  NULL AFTER assembly_type,
  ADD COLUMN city              VARCHAR(80)  NULL AFTER country,
  ADD COLUMN registration_year SMALLINT UNSIGNED NULL AFTER city,
  ADD COLUMN registered_in     VARCHAR(80)  NULL AFTER registration_year,
  ADD COLUMN features          TEXT         NULL AFTER about_vehicle;

-- Backfill the new city column from the legacy one so existing vehicles keep
-- showing a location immediately after the migration. Only fills blanks.
UPDATE vehicles
   SET city = city_location
 WHERE (city IS NULL OR city = '')
   AND city_location IS NOT NULL
   AND city_location <> '';

-- Same for the province/state field.
UPDATE vehicles
   SET registered_in = registration_city
 WHERE (registered_in IS NULL OR registered_in = '')
   AND registration_city IS NOT NULL
   AND registration_city <> '';
