'use strict';

/**
 * Shared conversation replies.
 *
 * One table serves both inboxes, addressed by (thread_type, thread_id):
 *   'message' → contact_messages.id
 *   'enquiry' → vehicle_enquiries.id
 *
 * Keeping this generic means Messages and Vehicle Enquiries share a single
 * reply/threading implementation instead of two near-identical copies.
 */

const pool = require('../config/db');

const THREAD_TYPES = ['message', 'enquiry'];

/** All replies for one thread, oldest first (natural reading order). */
async function findForThread(threadType, threadId) {
  const [rows] = await pool.execute(
    `SELECT r.id, r.body, r.email_status, r.error_note, r.sent_at,
            r.created_at, r.updated_at, r.admin_id,
            a.name AS admin_name
     FROM conversation_replies r
     LEFT JOIN admins a ON a.id = r.admin_id
     WHERE r.thread_type = ? AND r.thread_id = ?
     ORDER BY r.created_at ASC, r.id ASC`,
    [threadType, threadId]
  );
  return rows;
}

/**
 * Bulk reply counts for a page of threads, so the list view can show
 * "3 replies" without issuing one query per row.
 * @returns {Promise<Object>} map of threadId -> count
 */
async function countsForThreads(threadType, threadIds) {
  if (!threadIds.length) return {};

  const placeholders = threadIds.map(() => '?').join(', ');
  const [rows] = await pool.query(
    `SELECT thread_id, COUNT(*) AS total
     FROM conversation_replies
     WHERE thread_type = ? AND thread_id IN (${placeholders})
     GROUP BY thread_id`,
    [threadType, ...threadIds]
  );

  const map = {};
  rows.forEach((row) => { map[row.thread_id] = Number(row.total); });
  return map;
}

async function create(data) {
  const [result] = await pool.execute(
    `INSERT INTO conversation_replies
       (thread_type, thread_id, admin_id, body, email_status, error_note, sent_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      data.thread_type,
      data.thread_id,
      data.admin_id,
      data.body,
      data.email_status,
      data.error_note,
      data.email_status === 'sent' ? new Date() : null
    ]
  );
  return result.insertId;
}

async function findById(id) {
  const [rows] = await pool.execute(
    'SELECT * FROM conversation_replies WHERE id = ?',
    [id]
  );
  return rows[0] || null;
}

/** Edits a reply's text. Delivery status is deliberately left untouched. */
async function updateBody(id, body) {
  const [result] = await pool.execute(
    'UPDATE conversation_replies SET body = ? WHERE id = ?',
    [body, id]
  );
  return result.affectedRows > 0;
}

async function remove(id) {
  const [result] = await pool.execute(
    'DELETE FROM conversation_replies WHERE id = ?',
    [id]
  );
  return result.affectedRows > 0;
}

/**
 * Deletes every reply belonging to a thread.
 * Called when the parent message/enquiry is deleted, since the polymorphic
 * link cannot be enforced by a foreign key.
 */
async function removeForThread(threadType, threadId) {
  await pool.execute(
    'DELETE FROM conversation_replies WHERE thread_type = ? AND thread_id = ?',
    [threadType, threadId]
  );
}

module.exports = {
  THREAD_TYPES,
  findForThread,
  countsForThreads,
  create,
  findById,
  updateBody,
  remove,
  removeForThread
};
