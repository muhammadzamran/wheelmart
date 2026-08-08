'use strict';

/**
 * Category data access. All queries use the shared pool with placeholders.
 *
 * Slugs are generated once on creation and never changed afterwards: the
 * public frontend maps slugs to display labels and icons (see
 * CATEGORY_DISPLAY_MAP in public/js/pages/home.js) and the AI Assistant
 * matches on them, so a changing slug would silently break both.
 */

const pool = require('../config/db');

/**
 * Active categories only — used by the public API for filters and chips.
 * Inactive categories stay in the admin panel but disappear from the site.
 */
async function findAll() {
  const [rows] = await pool.execute(
    `SELECT id, name, slug
     FROM categories
     WHERE is_active = 1
     ORDER BY sort_order ASC, name ASC`
  );
  return rows;
}

/**
 * Every category, active or not, with how many vehicles use each one.
 * The vehicle count drives the admin table and the delete guard.
 */
async function findAllAdmin() {
  const [rows] = await pool.execute(
    `SELECT c.id, c.name, c.slug, c.description, c.is_active, c.sort_order,
            c.created_at, COUNT(v.id) AS vehicle_count
     FROM categories c
     LEFT JOIN vehicles v ON v.category_id = c.id
     GROUP BY c.id
     ORDER BY c.sort_order ASC, c.name ASC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM categories WHERE id = ?', [id]);
  return rows[0] || null;
}

/** Looks up by name or slug to enforce the UNIQUE constraints cleanly. */
async function findByNameOrSlug(name, slug, excludeId) {
  const [rows] = await pool.execute(
    'SELECT id, name, slug FROM categories WHERE (name = ? OR slug = ?) AND id <> ?',
    [name, slug, excludeId || 0]
  );
  return rows[0] || null;
}

/** How many vehicles reference this category — blocks deletion when non-zero. */
async function countVehicles(id) {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM vehicles WHERE category_id = ?',
    [id]
  );
  return Number(rows[0].total);
}

async function create(data) {
  const [result] = await pool.execute(
    `INSERT INTO categories (name, slug, description, is_active, sort_order)
     VALUES (?, ?, ?, ?, ?)`,
    [data.name, data.slug, data.description, data.is_active, data.sort_order]
  );
  return result.insertId;
}

/**
 * Updates a category.
 * `slug` is deliberately absent from this statement — it is immutable once
 * created so the frontend mappings keep working.
 */
async function update(id, data) {
  const [result] = await pool.execute(
    `UPDATE categories SET name = ?, description = ?, is_active = ?, sort_order = ?
     WHERE id = ?`,
    [data.name, data.description, data.is_active, data.sort_order, id]
  );
  return result.affectedRows > 0;
}

async function setActive(id, isActive) {
  const [result] = await pool.execute(
    'UPDATE categories SET is_active = ? WHERE id = ?',
    [isActive ? 1 : 0, id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM categories WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

/** Public count (active only) — used by the dashboard stats. */
async function count() {
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM categories');
  return Number(rows[0].total);
}

module.exports = {
  findAll, findAllAdmin, findById, findByNameOrSlug,
  countVehicles, create, update, setActive, remove, count
};
