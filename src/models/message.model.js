'use strict';

/**
 * Contact inquiry data access.
 */

const pool = require('../config/db');

/** Stores a new contact inquiry (public form). */
async function create({ name, email, phone, subject, message }) {
  const [result] = await pool.execute(
    'INSERT INTO contact_messages (name, email, phone, subject, message) VALUES (?, ?, ?, ?, ?)',
    [name, email, phone, subject, message]
  );
  return result.insertId;
}

/** Admin inbox — newest first. */
/** Valid workflow states, shared with vehicle_enquiries. */
const STATUSES = ['new', 'read', 'replied', 'resolved', 'closed'];

/**
 * Filtered, paginated inbox query.
 * @param {{status?:string, search?:string, starred?:boolean,
 *          from?:string, to?:string, page:number, limit:number}} options
 */
async function findPaginated({ status, search, starred, from, to, page, limit }) {
  const conditions = [];
  const params = [];

  if (status && STATUSES.includes(status)) {
    conditions.push('status = ?');
    params.push(status);
  }

  if (starred) conditions.push('is_starred = 1');

  if (search) {
    conditions.push(
      '(name LIKE ? OR email LIKE ? OR phone LIKE ? OR subject LIKE ? OR message LIKE ?)'
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like);
  }

  // Date range filters on the day boundary, inclusive at both ends.
  if (from) {
    conditions.push('created_at >= ?');
    params.push(`${from} 00:00:00`);
  }
  if (to) {
    conditions.push('created_at <= ?');
    params.push(`${to} 23:59:59`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total FROM contact_messages ${where}`,
    params
  );
  const total = Number(countRows[0].total);

  // page/limit are integer-clamped by the controller before embedding.
  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `SELECT id, name, email, phone, subject, message, status, is_starred,
            is_read, replied_at, created_at
     FROM contact_messages
     ${where}
     ORDER BY is_starred DESC, created_at DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { rows, total };
}

/** Counts per status — powers the filter tab badges. */
async function countByStatus() {
  const [rows] = await pool.execute(
    'SELECT status, COUNT(*) AS total FROM contact_messages GROUP BY status'
  );
  const counts = { new: 0, read: 0, replied: 0, resolved: 0, closed: 0, total: 0, starred: 0 };
  rows.forEach((row) => {
    counts[row.status] = Number(row.total);
    counts.total += Number(row.total);
  });

  const [starRows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM contact_messages WHERE is_starred = 1'
  );
  counts.starred = Number(starRows[0].total);
  return counts;
}

async function findById(id) {
  const [rows] = await pool.execute(
    'SELECT * FROM contact_messages WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

/** Updates workflow status; keeps the legacy is_read flag consistent. */
async function updateStatus(id, status) {
  if (!STATUSES.includes(status)) return false;

  const [result] = await pool.execute(
    'UPDATE contact_messages SET status = ?, is_read = ? WHERE id = ?',
    [status, status === 'new' ? 0 : 1, id]
  );
  return result.affectedRows > 0;
}

/** Records that a reply was sent (status + timestamp). */
async function markReplied(id) {
  const [result] = await pool.execute(
    `UPDATE contact_messages
     SET status = 'replied', is_read = 1, replied_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}

async function setStarred(id, starred) {
  const [result] = await pool.execute(
    'UPDATE contact_messages SET is_starred = ? WHERE id = ?',
    [starred ? 1 : 0, id]
  );
  return result.affectedRows > 0;
}


async function countAll() {
  const [rows] = await pool.execute('SELECT COUNT(*) AS total FROM contact_messages');
  return Number(rows[0].total);
}

async function countUnread() {
  const [rows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM contact_messages WHERE is_read = 0'
  );
  return Number(rows[0].total);
}

async function markRead(id) {
  const [result] = await pool.execute(
    'UPDATE contact_messages SET is_read = 1 WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM contact_messages WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = {
  STATUSES,
  create, remove, countAll, countUnread, markRead,
  findPaginated, countByStatus, findById, updateStatus, markReplied, setStarred
};
