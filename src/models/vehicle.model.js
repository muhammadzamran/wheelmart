'use strict';

/**
 * Vehicle data access. All queries use the shared pool.
 * Search / filter values are always parameterized; LIMIT/OFFSET are
 * integer-clamped in controllers and embedded as numbers (safe).
 */

const pool = require('../config/db');

// Cover image is resolved via a correlated subquery so list endpoints stay a
// single round-trip. Falls back to the legacy single `image` column for
// vehicles that predate the multi-image gallery.
const BASE_SELECT = `
  SELECT v.*, c.name AS category_name,
    COALESCE(
      (SELECT vi.image_path FROM vehicle_images vi
        WHERE vi.vehicle_id = v.id
        ORDER BY vi.is_cover DESC, vi.sort_order ASC, vi.id ASC
        LIMIT 1),
      v.image
    ) AS cover_image
  FROM vehicles v
  LEFT JOIN categories c ON c.id = v.category_id
`;

/** Builds the shared WHERE clause + params for public listing queries. */
function buildPublicWhere({ search, categoryId }) {
  const conditions = ["v.status = 'active'"];
  const params = [];

  if (search) {
    conditions.push('(v.title LIKE ? OR v.brand LIKE ? OR v.model LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  if (categoryId) {
    conditions.push('v.category_id = ?');
    params.push(categoryId);
  }

  return { where: `WHERE ${conditions.join(' AND ')}`, params };
}

/* ── Public queries ─────────────────────────────────────────── */

async function findPaginated({ search, categoryId, page, limit }) {
  const { where, params } = buildPublicWhere({ search, categoryId });

  const [countRows] = await pool.execute(
    `SELECT COUNT(*) AS total FROM vehicles v ${where}`,
    params
  );
  const total = Number(countRows[0].total);

  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `${BASE_SELECT} ${where} ORDER BY v.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { rows, total };
}

async function findFeatured(limit = 8) {
  const [rows] = await pool.query(
    `${BASE_SELECT}
     WHERE v.is_featured = 1 AND v.status = 'active'
     ORDER BY v.created_at DESC
     LIMIT ${limit}`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute(`${BASE_SELECT} WHERE v.id = ?`, [id]);
  return rows[0] || null;
}

/* ── Admin queries ──────────────────────────────────────────── */

async function findAllAdmin({ search, page, limit }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push('(v.title LIKE ? OR v.brand LIKE ? OR v.model LIKE ?)');
    const term = `%${search}%`;
    params.push(term, term, term);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM vehicles v ${where}`,
    params
  );
  const total = Number(countRows[0].total);

  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `${BASE_SELECT} ${where} ORDER BY v.created_at DESC LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { rows, total };
}

async function countAll() {
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM vehicles');
  return Number(rows[0].total);
}

async function countFeatured() {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM vehicles WHERE is_featured = 1'
  );
  return Number(rows[0].total);
}

async function create(data) {
  const [result] = await pool.execute(
    `INSERT INTO vehicles
      (category_id, title, brand, model, year, price, fuel, transmission,
       engine, engine_capacity_cc, registration_city, city_location,
       color, body_type, assembly_type,
       country, city, registration_year, registered_in,
       mileage, description, about_vehicle, features, image, is_featured, status,
       created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.category_id, data.title, data.brand, data.model, data.year,
      data.price, data.fuel, data.transmission,
      data.engine, data.engine_capacity_cc, data.registration_city,
      data.city_location, data.color, data.body_type, data.assembly_type,
      data.country, data.city, data.registration_year, data.registered_in,
      data.mileage, data.description, data.about_vehicle, data.features, data.image,
      data.is_featured, data.status, data.created_by
    ]
  );
  return result.insertId;
}

async function update(id, data) {
  const [result] = await pool.execute(
    `UPDATE vehicles SET
       category_id = ?, title = ?, brand = ?, model = ?, year = ?, price = ?,
       fuel = ?, transmission = ?,
       engine = ?, engine_capacity_cc = ?, registration_city = ?,
       city_location = ?, color = ?, body_type = ?, assembly_type = ?,
       country = ?, city = ?, registration_year = ?, registered_in = ?,
       mileage = ?, description = ?, about_vehicle = ?, features = ?, image = ?,
       is_featured = ?, status = ?
     WHERE id = ?`,
    [
      data.category_id, data.title, data.brand, data.model, data.year,
      data.price, data.fuel, data.transmission,
      data.engine, data.engine_capacity_cc, data.registration_city,
      data.city_location, data.color, data.body_type, data.assembly_type,
      data.country, data.city, data.registration_year, data.registered_in,
      data.mileage, data.description, data.about_vehicle, data.features, data.image,
      data.is_featured, data.status,
      id
    ]
  );
  return result.affectedRows > 0;
}

/** Deletes a vehicle; returns the removed row (for image cleanup). */
async function remove(id) {
  const existing = await findById(id);
  if (!existing) return null;
  await pool.execute('DELETE FROM vehicles WHERE id = ?', [id]);
  return existing;
}

/* ── Vehicle images (gallery) ───────────────────────────────── */

/** All images for one vehicle, in display order (cover first). */
async function findImages(vehicleId) {
  const [rows] = await pool.execute(
    `SELECT id, vehicle_id, image_path, sort_order, is_cover
     FROM vehicle_images
     WHERE vehicle_id = ?
     ORDER BY is_cover DESC, sort_order ASC, id ASC`,
    [vehicleId]
  );
  return rows;
}

/**
 * Appends uploaded images to a vehicle, continuing the existing sort order.
 * The first image ever added to a vehicle automatically becomes the cover.
 * @param {number} vehicleId
 * @param {string[]} paths - stored file paths
 */
async function addImages(vehicleId, paths) {
  if (!paths.length) return [];

  const [maxRows] = await pool.execute(
    'SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM vehicle_images WHERE vehicle_id = ?',
    [vehicleId]
  );
  let order = Number(maxRows[0].maxOrder);

  const [existingRows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM vehicle_images WHERE vehicle_id = ?',
    [vehicleId]
  );
  let isFirstEver = Number(existingRows[0].total) === 0;

  const inserted = [];
  for (const imagePath of paths) {
    order += 1;
    const [result] = await pool.execute(
      `INSERT INTO vehicle_images (vehicle_id, image_path, sort_order, is_cover)
       VALUES (?, ?, ?, ?)`,
      [vehicleId, imagePath, order, isFirstEver ? 1 : 0]
    );
    inserted.push({ id: result.insertId, image_path: imagePath, sort_order: order });
    isFirstEver = false;
  }

  return inserted;
}

/** Finds one image row (used to locate the file before deleting it). */
async function findImageById(imageId) {
  const [rows] = await pool.execute(
    'SELECT id, vehicle_id, image_path, is_cover FROM vehicle_images WHERE id = ?',
    [imageId]
  );
  return rows[0] || null;
}

/**
 * Deletes an image row. If it was the cover, promotes the next image so a
 * vehicle is never left without a cover while it still has photos.
 */
async function removeImage(imageId) {
  const image = await findImageById(imageId);
  if (!image) return null;

  await pool.execute('DELETE FROM vehicle_images WHERE id = ?', [imageId]);

  if (image.is_cover) {
    const [next] = await pool.execute(
      `SELECT id FROM vehicle_images WHERE vehicle_id = ?
       ORDER BY sort_order ASC, id ASC LIMIT 1`,
      [image.vehicle_id]
    );
    if (next.length) {
      await pool.execute('UPDATE vehicle_images SET is_cover = 1 WHERE id = ?', [next[0].id]);
    }
  }

  return image;
}

/**
 * Rewrites gallery order and cover flag in one transaction.
 * Only ids that genuinely belong to this vehicle are touched, so a crafted
 * request cannot reassign another vehicle's images.
 * @param {number} vehicleId
 * @param {number[]} orderedIds - image ids in the desired display order
 * @param {number|null} coverId - which image should be the cover
 */
async function reorderImages(vehicleId, orderedIds, coverId) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();

    const [owned] = await connection.execute(
      'SELECT id FROM vehicle_images WHERE vehicle_id = ?',
      [vehicleId]
    );
    const ownedIds = new Set(owned.map((row) => row.id));
    const safeIds = orderedIds.filter((id) => ownedIds.has(id));

    for (let i = 0; i < safeIds.length; i += 1) {
      await connection.execute(
        'UPDATE vehicle_images SET sort_order = ? WHERE id = ? AND vehicle_id = ?',
        [i, safeIds[i], vehicleId]
      );
    }

    const nextCover = ownedIds.has(coverId) ? coverId : safeIds[0];
    if (nextCover) {
      await connection.execute(
        'UPDATE vehicle_images SET is_cover = 0 WHERE vehicle_id = ?',
        [vehicleId]
      );
      await connection.execute(
        'UPDATE vehicle_images SET is_cover = 1 WHERE id = ? AND vehicle_id = ?',
        [nextCover, vehicleId]
      );
    }

    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/** Every image path for a vehicle — used to clean up files on delete. */
async function findImagePaths(vehicleId) {
  const [rows] = await pool.execute(
    'SELECT image_path FROM vehicle_images WHERE vehicle_id = ?',
    [vehicleId]
  );
  return rows.map((row) => row.image_path);
}

/* ── Inspection report ──────────────────────────────────────── */

/** The five inspection score columns, in display order. */
const INSPECTION_FIELDS = [
  'exterior_body',
  'engine_transmission',
  'suspension_steering',
  'interior',
  'ac_heater'
];

async function findInspection(vehicleId) {
  const [rows] = await pool.execute(
    `SELECT ${INSPECTION_FIELDS.join(', ')}
     FROM vehicle_inspections WHERE vehicle_id = ?`,
    [vehicleId]
  );
  return rows[0] || null;
}

/**
 * Creates or updates the inspection row for a vehicle (upsert).
 * Values are clamped 0–100 by the controller before reaching here.
 */
async function saveInspection(vehicleId, scores) {
  const values = INSPECTION_FIELDS.map((field) => scores[field]);

  await pool.execute(
    `INSERT INTO vehicle_inspections (vehicle_id, ${INSPECTION_FIELDS.join(', ')})
     VALUES (?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       ${INSPECTION_FIELDS.map((f) => `${f} = VALUES(${f})`).join(', ')}`,
    [vehicleId, ...values]
  );
  return true;
}

/**
 * Full vehicle record: specs + gallery + inspection scores.
 * Used by both the public details page and the admin edit form so the two
 * can never disagree about a vehicle's shape.
 */
async function findFullById(id) {
  const vehicle = await findById(id);
  if (!vehicle) return null;

  const [images, inspection] = await Promise.all([
    findImages(id),
    findInspection(id)
  ]);

  return { ...vehicle, images, inspection };
}

module.exports = {
  findPaginated, findFeatured, findById, findFullById,
  findAllAdmin, countAll, countFeatured,
  create, update, remove,
  findImages, addImages, findImageById, removeImage, reorderImages, findImagePaths,
  findInspection, saveInspection,
  INSPECTION_FIELDS
};
