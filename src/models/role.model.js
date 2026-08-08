'use strict';

/**
 * Role data access.
 *
 * Roles are labels that can be assigned to admin users. There is no
 * permission data attached to them by design — `super_admin` remains the only
 * privileged tier, enforced by the existing requireSuperAdmin middleware.
 */

const pool = require('../config/db');

/** All roles with how many admins currently hold each one. */
async function findAll() {
  const [rows] = await pool.execute(
    `SELECT r.*, COUNT(a.id) AS user_count
     FROM roles r
     LEFT JOIN admins a ON a.role_id = r.id
     GROUP BY r.id
     ORDER BY r.is_system DESC, r.name ASC`
  );
  return rows;
}

/** Active roles only — used to populate the user form's role dropdown. */
async function findActive() {
  const [rows] = await pool.execute(
    'SELECT id, name, slug FROM roles WHERE is_active = 1 ORDER BY is_system DESC, name ASC'
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM roles WHERE id = ?', [id]);
  return rows[0] || null;
}

async function findBySlug(slug) {
  const [rows] = await pool.execute('SELECT * FROM roles WHERE slug = ?', [slug]);
  return rows[0] || null;
}

/** How many admins hold this role — blocks deletion when non-zero. */
async function countUsers(roleId) {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM admins WHERE role_id = ?',
    [roleId]
  );
  return Number(rows[0].total);
}

async function create(data) {
  const [result] = await pool.execute(
    'INSERT INTO roles (name, slug, description, is_active) VALUES (?, ?, ?, ?)',
    [data.name, data.slug, data.description, data.is_active]
  );
  return result.insertId;
}

/** Updates a role. `slug` is never changed — it is the stable identifier. */
async function update(id, data) {
  const [result] = await pool.execute(
    'UPDATE roles SET name = ?, description = ?, is_active = ? WHERE id = ?',
    [data.name, data.description, data.is_active, id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM roles WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = {
  findAll, findActive, findById, findBySlug, countUsers, create, update, remove
};
