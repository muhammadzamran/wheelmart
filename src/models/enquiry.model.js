'use strict';

/**
 * Vehicle enquiry ("Send Us Message") data access.
 *
 * An enquiry records which vehicle a visitor was interested in, so the owner
 * can see which listings attract customers. All queries are parameterized.
 */

const pool = require('../config/db');

/** Valid workflow states for an enquiry. */
// Shared workflow, matching contact_messages.
const STATUSES = ['new', 'read', 'replied', 'resolved', 'closed'];

/**
 * Stores a new enquiry.
 * `vehicle_label` snapshots the vehicle title at submission time so the
 * enquiry stays readable even if that vehicle is later deleted.
 */
async function create(data) {
  const [result] = await pool.execute(
    `INSERT INTO vehicle_enquiries
       (vehicle_id, vehicle_label, name, email, phone, message)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      data.vehicle_id,
      data.vehicle_label,
      data.name,
      data.email,
      data.phone,
      data.message
    ]
  );
  return result.insertId;
}

/**
 * Paginated admin listing, newest first, optionally filtered by status.
 * Joins the vehicle so the admin sees the current title where it still exists,
 * falling back to the stored label for deleted vehicles.
 */
async function findPaginated({ status, search, starred, page, limit }) {
  const conditions = [];
  const params = [];

  if (status && STATUSES.includes(status)) {
    conditions.push('e.status = ?');
    params.push(status);
  }

  if (starred) conditions.push('e.is_starred = 1');

  // Free-text search across the customer's details and the vehicle they
  // asked about (current title, or the stored snapshot for deleted vehicles).
  if (search) {
    conditions.push(
      '(e.name LIKE ? OR e.email LIKE ? OR e.phone LIKE ?' +
      ' OR e.message LIKE ? OR e.vehicle_label LIKE ? OR v.title LIKE ?)'
    );
    const like = `%${search}%`;
    params.push(like, like, like, like, like, like);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM vehicle_enquiries e
     LEFT JOIN vehicles v ON v.id = e.vehicle_id
     ${where}`,
    params
  );
  const total = Number(countRows[0].total);

  // LIMIT/OFFSET are integer-clamped by the controller before embedding.
  const offset = (page - 1) * limit;
  const [rows] = await pool.query(
    `SELECT e.*, COALESCE(v.title, e.vehicle_label) AS vehicle_title
     FROM vehicle_enquiries e
     LEFT JOIN vehicles v ON v.id = e.vehicle_id
     ${where}
     ORDER BY e.is_starred DESC, e.created_at DESC
     LIMIT ${limit} OFFSET ${offset}`,
    params
  );

  return { rows, total };
}

/** Counts by status — powers the dashboard "new enquiries" badge. */
async function countByStatus() {
  const [rows] = await pool.execute(
    'SELECT status, COUNT(*) AS total FROM vehicle_enquiries GROUP BY status'
  );

  const counts = { new: 0, read: 0, replied: 0, resolved: 0, closed: 0, total: 0, starred: 0 };
  rows.forEach((row) => {
    counts[row.status] = Number(row.total);
    counts.total += Number(row.total);
  });

  const [starRows] = await pool.execute(
    'SELECT COUNT(*) AS total FROM vehicle_enquiries WHERE is_starred = 1'
  );
  counts.starred = Number(starRows[0].total);
  return counts;
}

/** Updates workflow status. Returns false when the id does not exist. */
async function updateStatus(id, status) {
  if (!STATUSES.includes(status)) return false;

  const [result] = await pool.execute(
    'UPDATE vehicle_enquiries SET status = ? WHERE id = ?',
    [status, id]
  );
  return result.affectedRows > 0;
}

async function findById(id) {
  const [rows] = await pool.execute(
    `SELECT e.*, COALESCE(v.title, e.vehicle_label) AS vehicle_title
     FROM vehicle_enquiries e
     LEFT JOIN vehicles v ON v.id = e.vehicle_id
     WHERE e.id = ?`,
    [id]
  );
  return rows[0] || null;
}

/** Records that a reply was sent (status + timestamp). */
async function markReplied(id) {
  const [result] = await pool.execute(
    `UPDATE vehicle_enquiries
     SET status = 'replied', replied_at = CURRENT_TIMESTAMP
     WHERE id = ?`,
    [id]
  );
  return result.affectedRows > 0;
}

async function setStarred(id, starred) {
  const [result] = await pool.execute(
    'UPDATE vehicle_enquiries SET is_starred = ? WHERE id = ?',
    [starred ? 1 : 0, id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute('DELETE FROM vehicle_enquiries WHERE id = ?', [id]);
  return result.affectedRows > 0;
}

module.exports = {
  create, findPaginated, findById, countByStatus,
  updateStatus, markReplied, setStarred, remove, STATUSES
};
