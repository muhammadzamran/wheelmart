'use strict';

/**
 * Admin data access. All queries use the shared pool with placeholders.
 *
 * The legacy `role` ENUM column is kept in sync with `role_id` so the existing
 * auth flow and requireSuperAdmin middleware continue to work unchanged.
 */

const pool = require('../config/db');

/** Columns returned to the UI — never includes password_hash. */
const PUBLIC_COLUMNS = `
  a.id, a.name, a.full_name, a.username, a.email, a.phone, a.photo,
  a.status, a.role, a.role_id, a.last_login_at, a.created_at,
  r.name AS role_name, r.slug AS role_slug, r.is_system AS role_is_system
`;

/** Finds an admin by username (login flow) — includes password_hash. */
async function findByUsername(username) {
  const [rows] = await pool.execute(
    'SELECT id, name, username, password_hash, role, status FROM admins WHERE username = ?',
    [username]
  );
  return rows[0] || null;
}

/**
 * Filtered, sorted, paginated admin list.
 * @param {{search?:string, roleId?:number, status?:string,
 *          sort?:string, dir?:string, page:number, limit:number}} options
 */
async function findPaginated({ search, roleId, status, sort, dir, page, limit }) {
  const conditions = [];
  const params = [];

  if (search) {
    conditions.push(
      '(a.name LIKE ? OR a.full_name LIKE ? OR a.username LIKE ?' +
      ' OR a.email LIKE ? OR a.phone LIKE ?)'
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  if (Number.isFinite(roleId)) {
    conditions.push('a.role_id = ?');
    params.push(roleId);
  }

  if (status === 'active' || status === 'inactive') {
    conditions.push('a.status = ?');
    params.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // Sort column is resolved from an allowlist, never interpolated from input.
  const SORTABLE = {
    name: 'a.full_name',
    username: 'a.username',
    role: 'r.name',
    status: 'a.status',
    last_login: 'a.last_login_at',
    created: 'a.created_at'
  };
  const orderColumn = SORTABLE[sort] || 'a.id';
  const orderDir = String(dir).toLowerCase() === 'desc' ? 'DESC' : 'ASC';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM admins a
     LEFT JOIN roles r ON r.id = a.role_id
     ${where}`,
    params
  );
  const total = Number(countRows[0].total);

  // page/limit are integer-clamped by the controller before embedding.
  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `SELECT ${PUBLIC_COLUMNS}
     FROM admins a
     LEFT JOIN roles r ON r.id = a.role_id
     ${where}
     ORDER BY ${orderColumn} ${orderDir}, a.id ASC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { rows, total };
}

/** Single admin by id, including its role details. */
async function findById(id) {
  const [rows] = await pool.execute(
    `SELECT ${PUBLIC_COLUMNS}
     FROM admins a
     LEFT JOIN roles r ON r.id = a.role_id
     WHERE a.id = ?`,
    [id]
  );
  return rows[0] || null;
}

/** Counts admins holding a legacy role slug (super-admin lockout guard). */
async function countByRole(role) {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM admins WHERE role = ?',
    [role]
  );
  return Number(rows[0].total);
}

/** Counts ACTIVE super admins — used before deactivating or deleting one. */
async function countActiveSuperAdmins() {
  const [rows] = await pool.execute(
    "SELECT COUNT(*) AS total FROM admins WHERE role = 'super_admin' AND status = 'active'"
  );
  return Number(rows[0].total);
}

async function create(data) {
  const [result] = await pool.execute(
    `INSERT INTO admins
       (name, full_name, username, email, phone, password_hash, role, role_id, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.fullName, data.fullName, data.username, data.email, data.phone,
      data.passwordHash, data.roleSlug, data.roleId, data.status
    ]
  );
  return result.insertId;
}

/** Updates profile fields and role. Password is handled separately. */
async function update(id, data) {
  const [result] = await pool.execute(
    `UPDATE admins SET
       name = ?, full_name = ?, username = ?, email = ?, phone = ?,
       role = ?, role_id = ?, status = ?
     WHERE id = ?`,
    [
      data.fullName, data.fullName, data.username, data.email, data.phone,
      data.roleSlug, data.roleId, data.status, id
    ]
  );
  return result.affectedRows > 0;
}

async function updatePassword(id, passwordHash) {
  const [result] = await pool.execute(
    'UPDATE admins SET password_hash = ? WHERE id = ?',
    [passwordHash, id]
  );
  return result.affectedRows > 0;
}

async function setPhoto(id, photoPath) {
  const [result] = await pool.execute(
    'UPDATE admins SET photo = ? WHERE id = ?',
    [photoPath, id]
  );
  return result.affectedRows > 0;
}

async function setStatus(id, status) {
  const [result] = await pool.execute(
    'UPDATE admins SET status = ? WHERE id = ?',
    [status, id]
  );
  return result.affectedRows > 0;
}

/** Records a successful sign-in. */
async function touchLastLogin(id) {
  await pool.execute(
    'UPDATE admins SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?',
    [id]
  );
}

/** True when the username belongs to somebody other than `excludeId`. */
async function usernameTaken(username, excludeId) {
  const [rows] = await pool.execute(
    'SELECT id FROM admins WHERE username = ? AND id <> ?',
    [username, excludeId || 0]
  );
  return rows.length > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM admins WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = {
  findByUsername, findPaginated, findById, countByRole, countActiveSuperAdmins,
  create, update, updatePassword, setPhoto, setStatus, touchLastLogin,
  usernameTaken, remove
};
