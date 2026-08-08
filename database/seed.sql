-- ============================================================================
-- WheelMart — Base seed data
-- Categories: owner's exact list. Vehicles: clearly-labelled PLACEHOLDERS
-- (owner replaces them manually after project completion).
-- The first super-admin is NOT here — database/init.js creates it with a
-- runtime bcrypt hash (passwords never live in SQL files).
-- ============================================================================

USE wheelmart;

-- ── Categories (owner-approved list) ────────────────────────────────────────
INSERT IGNORE INTO categories (name, slug) VALUES
  ('SUV',       'suv'),
  ('Sedan',     'sedan'),
  ('Hatchback', 'hatchback'),
  ('Bikes',     'bikes'),
  ('Bicycles',  'bicycles'),
  ('Pickup',    'pickup');

-- ── Placeholder vehicles (one per category; replace with real listings) ────
INSERT INTO vehicles
  (category_id, title, brand, model, year, price, fuel, transmission,
   mileage, description, image, is_featured, status, created_by)
SELECT c.id, v.title, v.brand, v.model, v.year, v.price, v.fuel, v.transmission,
       v.mileage,
       'Placeholder description — replace with the real vehicle details after project completion.',
       NULL, v.is_featured, 'active', NULL
FROM (
  SELECT 'SUV'       AS cat, 'Sample SUV 1'       AS title, 'Sample' AS brand, 'SUV'       AS model, 2023 AS year, 5500000.00 AS price, 'Petrol' AS fuel, 'Automatic' AS transmission, 15000 AS mileage, 1 AS is_featured UNION ALL
  SELECT 'Sedan',     'Sample Sedan 1',     'Sample', 'Sedan',     2022, 3800000.00, 'Petrol', 'Automatic', 28000, 1 UNION ALL
  SELECT 'Hatchback', 'Sample Hatchback 1', 'Sample', 'Hatchback', 2021, 2400000.00, 'Petrol', 'Manual',    41000, 0 UNION ALL
  SELECT 'Bikes',     'Sample Bike 1',      'Sample', 'Bike',      2023,  650000.00, 'Petrol', 'Manual',     9000, 0 UNION ALL
  SELECT 'Bicycles',  'Sample Bicycle 1',   'Sample', 'Bicycle',   2024,   45000.00, 'N/A',    'N/A',        NULL, 0 UNION ALL
  SELECT 'Pickup',    'Sample Pickup 1',    'Sample', 'Pickup',    2020, 4900000.00, 'Diesel', 'Manual',    62000, 0
) AS v
JOIN categories c ON c.name = v.cat
WHERE NOT EXISTS (SELECT 1 FROM vehicles WHERE title = v.title);
