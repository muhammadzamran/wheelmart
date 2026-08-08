'use strict';

/**
 * Team member data access.
 *
 * Public reads return active members only; admin reads return everyone, so
 * a member can be hidden from the website without being deleted.
 */

const pool = require('../config/db');

/** Active members for the public About page, in display order. */
async function findActive() {
  const [rows] = await pool.execute(
    `SELECT id, name, position, bio, email, phone, linkedin_url, github_url, photo
     FROM team_members
     WHERE is_active = 1
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

/** Every member, active or not (admin listing). */
async function findAll() {
  const [rows] = await pool.execute(
    `SELECT * FROM team_members
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM team_members WHERE id = ?', [id]);
  return rows[0] || null;
}

/** New members are appended to the end of the current order. */
async function create(data) {
  const [maxRows] = await pool.execute(
    'SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM team_members'
  );
  const sortOrder = Number.isFinite(data.sort_order)
    ? data.sort_order
    : Number(maxRows[0].maxOrder) + 1;

  const [result] = await pool.execute(
    `INSERT INTO team_members
       (name, position, bio, email, phone, linkedin_url, github_url,
        photo, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.name, data.position, data.bio, data.email, data.phone,
      data.linkedin_url, data.github_url, data.photo, sortOrder, data.is_active
    ]
  );
  return result.insertId;
}

/**
 * Updates a member.
 * `photo` is handled separately so a plain edit never wipes an existing
 * picture — see setPhoto()/clearPhoto().
 */
async function update(id, data) {
  const [result] = await pool.execute(
    `UPDATE team_members SET
       name = ?, position = ?, bio = ?, email = ?, phone = ?,
       linkedin_url = ?, github_url = ?, sort_order = ?, is_active = ?
     WHERE id = ?`,
    [
      data.name, data.position, data.bio, data.email, data.phone,
      data.linkedin_url, data.github_url, data.sort_order, data.is_active, id
    ]
  );
  return result.affectedRows > 0;
}

async function setPhoto(id, photoPath) {
  const [result] = await pool.execute(
    'UPDATE team_members SET photo = ? WHERE id = ?',
    [photoPath, id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM team_members WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

/** Rewrites display order from an array of ids (index becomes sort_order). */
async function reorder(orderedIds) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (let i = 0; i < orderedIds.length; i += 1) {
      await connection.execute(
        'UPDATE team_members SET sort_order = ? WHERE id = ?',
        [i, orderedIds[i]]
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

async function countAll() {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total, SUM(is_active = 1) AS active FROM team_members'
  );
  return {
    total: Number(rows[0].total),
    active: Number(rows[0].active || 0)
  };
}

module.exports = {
  findActive, findAll, findById, create, update,
  setPhoto, remove, reorder, countAll
};
