'use strict';

/**
 * Testimonial data access.
 * Public reads return published rows only; admin reads return everything.
 */

const pool = require('../config/db');

/** Published testimonials for the homepage slider, in display order. */
async function findPublished() {
  const [rows] = await pool.execute(
    `SELECT id, author_name, author_role, quote, rating
     FROM testimonials
     WHERE is_published = 1
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

/** Every testimonial, published or not (admin listing). */
async function findAll() {
  const [rows] = await pool.execute(
    `SELECT id, author_name, author_role, quote, rating, is_published, sort_order, created_at
     FROM testimonials
     ORDER BY sort_order ASC, id ASC`
  );
  return rows;
}

async function findById(id) {
  const [rows] = await pool.execute('SELECT * FROM testimonials WHERE id = ?', [id]);
  return rows[0] || null;
}

/** New testimonials are appended to the end of the current order. */
async function create(data) {
  const [maxRows] = await pool.execute(
    'SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM testimonials'
  );
  const sortOrder = Number(maxRows[0].maxOrder) + 1;

  const [result] = await pool.execute(
    `INSERT INTO testimonials
       (author_name, author_role, quote, rating, is_published, sort_order)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.author_name, data.author_role, data.quote, data.rating, data.is_published, sortOrder]
  );
  return result.insertId;
}

async function update(id, data) {
  const [result] = await pool.execute(
    `UPDATE testimonials SET
       author_name = ?, author_role = ?, quote = ?, rating = ?, is_published = ?
     WHERE id = ?`,
    [data.author_name, data.author_role, data.quote, data.rating, data.is_published, id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM testimonials WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

/** Rewrites display order from an array of ids (index becomes sort_order). */
async function reorder(orderedIds) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    for (let i = 0; i < orderedIds.length; i += 1) {
      await connection.execute(
        'UPDATE testimonials SET sort_order = ? WHERE id = ?',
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
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM testimonials');
  return Number(rows[0].total);
}

module.exports = {
  findPublished, findAll, findById, create, update, remove, reorder, countAll
};
