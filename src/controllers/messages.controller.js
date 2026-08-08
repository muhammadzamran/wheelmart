'use strict';

/**
 * Admin inbox endpoints (general contact messages).
 *
 * Reply/threading is delegated to conversation.service.js, which is shared
 * with the vehicle-enquiries inbox so the logic exists in exactly one place.
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const messageModel = require('../models/message.model');
const replyModel = require('../models/reply.model');
const conversation = require('../services/conversation.service');
const mailer = require('../utils/mailer');

const THREAD_TYPE = 'message';

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  let limit = parseInt(query.limit, 10) || 15;
  limit = Math.min(Math.max(limit, 1), 50);
  return { page, limit };
}

/** Only accepts YYYY-MM-DD, so nothing unexpected reaches the query. */
function parseDate(value) {
  const text = String(value || '').trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
}

/** GET /api/admin/messages */
const list = asyncHandler(async (req, res) => {
  const { page, limit } = parsePagination(req.query);

  const { rows, total } = await messageModel.findPaginated({
    status: String(req.query.status || '').trim(),
    search: String(req.query.q || '').trim().slice(0, 80),
    starred: String(req.query.starred || '') === '1',
    from: parseDate(req.query.from),
    to: parseDate(req.query.to),
    page,
    limit
  });

  // One grouped query for reply counts rather than one per row.
  const counts = await replyModel.countsForThreads(THREAD_TYPE, rows.map((r) => r.id));
  const messages = rows.map((row) => ({ ...row, reply_count: counts[row.id] || 0 }));

  res.json({
    status: 'success',
    data: {
      messages,
      counts: await messageModel.countByStatus(),
      smtpConfigured: mailer.isConfigured(),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
    }
  });
});

/** GET /api/admin/messages/:id — message plus its full reply thread. */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid message id.');

  const message = await messageModel.findById(id);
  if (!message) throw new ApiError(404, 'Message not found.');

  // Opening an unread message marks it read automatically.
  if (message.status === 'new') {
    await messageModel.updateStatus(id, 'read');
    message.status = 'read';
  }

  const replies = await replyModel.findForThread(THREAD_TYPE, id);

  res.json({
    status: 'success',
    data: { message, replies, smtpConfigured: mailer.isConfigured() }
  });
});

/** PATCH /api/admin/messages/:id/status */
const updateStatus = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid message id.');

  const status = String(req.body.status || '').trim();
  if (!messageModel.STATUSES.includes(status)) {
    throw new ApiError(400, 'Please choose a valid status.');
  }

  const updated = await messageModel.updateStatus(id, status);
  if (!updated) throw new ApiError(404, 'Message not found.');

  res.json({ status: 'success', message: 'Status updated.' });
});

/** PATCH /api/admin/messages/:id/star */
const toggleStar = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid message id.');

  const message = await messageModel.findById(id);
  if (!message) throw new ApiError(404, 'Message not found.');

  const next = !message.is_starred;
  await messageModel.setStarred(id, next);

  res.json({
    status: 'success',
    data: { is_starred: next ? 1 : 0 },
    message: next ? 'Marked as important.' : 'Removed from important.'
  });
});

/** POST /api/admin/messages/:id/replies */
const addReply = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid message id.');

  const message = await messageModel.findById(id);
  if (!message) throw new ApiError(404, 'Message not found.');

  const result = await conversation.sendReply({
    threadType: THREAD_TYPE,
    threadId: id,
    adminId: req.session.adminId || null,
    body: String(req.body.body || '').trim(),
    recipientName: message.name,
    recipientEmail: message.email,
    subject: message.subject
      ? `Re: ${message.subject} — WheelMart`
      : 'Re: Your message — WheelMart',
    originalMessage: message.message
  });

  await messageModel.markReplied(id);

  res.status(201).json({
    status: 'success',
    data: result,
    message: conversation.describeDelivery(result.emailStatus)
  });
});

/** PUT /api/admin/messages/replies/:replyId */
const updateReply = asyncHandler(async (req, res) => {
  const result = await conversation.editReply(
    parseInt(req.params.replyId, 10),
    String(req.body.body || '').trim()
  );
  res.json({ status: 'success', data: result, message: 'Reply updated.' });
});

/** DELETE /api/admin/messages/replies/:replyId */
const removeReply = asyncHandler(async (req, res) => {
  await conversation.deleteReply(parseInt(req.params.replyId, 10));
  res.json({ status: 'success', message: 'Reply deleted.' });
});

/** DELETE /api/admin/messages/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid message id.');

  // Replies are linked polymorphically, so they cannot cascade via a foreign
  // key — remove them explicitly before the parent row.
  await replyModel.removeForThread(THREAD_TYPE, id);

  const done = await messageModel.remove(id);
  if (!done) throw new ApiError(404, 'Message not found.');

  res.json({ status: 'success', message: 'Message deleted.' });
});

/** PATCH /api/admin/messages/:id/read — kept for backward compatibility. */
const markRead = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid message id.');

  const done = await messageModel.updateStatus(id, 'read');
  if (!done) throw new ApiError(404, 'Message not found.');

  res.json({ status: 'success', message: 'Message marked as read.' });
});

/**
 * POST /api/admin/smtp/test  (super_admin only)
 *
 * Verifies the SMTP connection using the settings in .env.
 *
 * SECURITY: the response reports only whether the connection worked and a
 * sanitised reason. Host, port, username and password are never returned,
 * logged, or echoed back — mailer.verify() strips credentials from any error.
 */
const testSmtp = asyncHandler(async (req, res) => {
  if (!mailer.isConfigured()) {
    res.json({
      status: 'success',
      data: { ok: false, configured: false },
      message: 'SMTP is not configured yet. Add your details to .env to enable email.'
    });
    return;
  }

  const result = await mailer.verify();

  res.json({
    status: 'success',
    data: { ok: result.ok, configured: true },
    message: result.message
  });
});

module.exports = {
  list, detail, updateStatus, toggleStar,
  addReply, updateReply, removeReply,
  remove, markRead, testSmtp
};
