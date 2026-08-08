-- ============================================================================
-- WheelMart — Migration 003: Testimonials management
--
-- Moves the homepage testimonials out of hardcoded JavaScript and into the
-- database so the admin can create, edit, reorder and delete them.
--
-- ADDITIVE ONLY. Seeds the ten testimonials that were previously hardcoded
-- in public/js/pages/home.js, so the live site looks identical after the
-- migration runs.
--
-- No "USE <database>" here on purpose — the runner connects using DB_NAME.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- testimonials: customer reviews shown in the homepage slider
--
-- `is_published` lets the admin hide a testimonial without deleting it.
-- `sort_order` controls slider order (lower first).
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS testimonials (
  id           INT UNSIGNED  NOT NULL AUTO_INCREMENT,
  author_name  VARCHAR(80)   NOT NULL,
  author_role  VARCHAR(60)   NOT NULL DEFAULT 'Verified Buyer',
  quote        VARCHAR(500)  NOT NULL,
  rating       TINYINT UNSIGNED NOT NULL DEFAULT 5,
  is_published TINYINT(1)    NOT NULL DEFAULT 1,
  sort_order   SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  created_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TIMESTAMP     NOT NULL DEFAULT CURRENT_TIMESTAMP
                             ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_testimonials_published (is_published, sort_order)
) ENGINE = InnoDB;

-- ----------------------------------------------------------------------------
-- Seed the previously-hardcoded testimonials (idempotent).
-- INSERT ... SELECT ... WHERE NOT EXISTS keeps re-runs safe and preserves any
-- edits the admin has already made to these rows.
-- ----------------------------------------------------------------------------

INSERT INTO testimonials (author_name, author_role, quote, rating, sort_order)
SELECT * FROM (
  SELECT 'Ahmed Khan' AS a, 'Verified Buyer' AS r, 'Buying my car through WheelMart was simple and hassle-free. The platform is easy to use, and the vehicle details were accurate. Highly recommended!' AS q, 5 AS ra, 0 AS s UNION ALL
  SELECT 'Sarah Ali', 'Verified Buyer', 'Excellent experience! The team was professional, responsive, and made the entire process smooth from start to finish.', 5, 1 UNION ALL
  SELECT 'Muhammad Usman', 'Verified Buyer', 'I found exactly the car I was looking for. WheelMart made comparing vehicles quick and convenient.', 5, 2 UNION ALL
  SELECT 'Ayesha Noor', 'Verified Buyer', 'A trustworthy marketplace with clear listings and excellent customer support. I would definitely use WheelMart again.', 5, 3 UNION ALL
  SELECT 'Bilal Ahmed', 'Verified Buyer', 'The buying process was transparent, and I appreciated the detailed information provided for each vehicle.', 5, 4 UNION ALL
  SELECT 'Fatima Hassan', 'Verified Buyer', 'WheelMart offers a clean, modern platform that makes searching for vehicles incredibly easy. Great experience overall.', 5, 5 UNION ALL
  SELECT 'Hassan Raza', 'Verified Buyer', 'Professional service backed by Qazi Motors gave me confidence in my purchase. Everything was handled efficiently.', 5, 6 UNION ALL
  SELECT 'Zain Ali', 'Verified Buyer', 'From browsing to finalizing the deal, the experience was smooth and reliable. I highly recommend WheelMart.', 5, 7 UNION ALL
  SELECT 'Maryam Siddiqui', 'Verified Buyer', 'The website is fast, easy to navigate, and provides all the information needed to make an informed decision.', 5, 8 UNION ALL
  SELECT 'Ali Haider', 'Verified Buyer', 'A premium vehicle marketplace with excellent service and a customer-first approach. Looking forward to buying my next car from WheelMart.', 5, 9
) AS seed
WHERE NOT EXISTS (SELECT 1 FROM testimonials);
