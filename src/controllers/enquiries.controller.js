'use strict';

/**
 * Vehicle enquiry endpoints.
 *
 * Public:  POST /api/enquiries          — "Send Us Message" from a vehicle card
 * Admin:   GET/PATCH/DELETE under /api/admin/enquiries
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const enquiryModel = require('../models/enquiry.model');
const vehicleModel = require('../models/vehicle.model');
const replyModel = require('../models/reply.model');
const conversation = require('../services/conversation.service');
const mailer = require('../utils/mailer');
const notifications = require('../services/notification.service');

const THREAD_TYPE = 'enquiry';

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  let limit = parseInt(query.limit, 10) || 15;
  limit = Math.min(Math.max(limit, 1), 50);
  return { page, limit };
}

/**
 * POST /api/enquiries  (public)
 * Body validated upstream: name, email, phone, message, vehicle_id.
 */
const submit = asyncHandler(async (req, res) => {
  const rawVehicleId = String(req.body.vehicle_id || '').trim();
  const vehicleId = /^\d+$/.test(rawVehicleId) ? Number(rawVehicleId) : null;

  // Resolve the vehicle server-side rather than trusting a client-supplied
  // label — this is what ties the lead to a real listing.
  let vehicle = null;
  if (vehicleId) {
    vehicle = await vehicleModel.findById(vehicleId);
    if (!vehicle) throw new ApiError(404, 'That vehicle is no longer available.');
  }

  const vehicleLabel = vehicle
    ? `${vehicle.title} (${vehicle.brand} ${vehicle.model})`
    : null;

  const enquiry = {
    vehicle_id: vehicle ? vehicle.id : null,
    vehicle_label: vehicleLabel,
    name: req.body.name.trim(),
    email: req.body.email.trim(),
    phone: req.body.phone.trim(),
    message: req.body.message.trim()
  };

  await enquiryModel.create(enquiry);

  // Fire-and-forget: the enquiry is already saved, so a mail problem must
  // never fail the visitor's submission.
  notifications.vehicleEnquiry({
    name: enquiry.name,
    email: enquiry.email,
    phone: enquiry.phone,
    message: enquiry.message,
    vehicleLabel
  });

  res.status(201).json({
    status: 'success',
    message: 'Thank you! Your enquiry has been sent and we will contact you soon.'
  });
});

/** GET /api/admin/enquiries?status=&page=&limit= */
const list = asyncHandler(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  const status = String(req.query.status || '').trim();
  const search = String(req.query.q || '').trim().slice(0, 80);

  const starred = String(req.query.starred || '') === '1';
  const { rows, total } = await enquiryModel.findPaginated({ status, search, starred, page, limit });
  const counts = await enquiryModel.countByStatus();

  // One grouped query for reply counts instead of one per row.
  const replyCounts = await replyModel.countsForThreads(THREAD_TYPE, rows.map((r) => r.id));
  const enquiries = rows.map((row) => ({ ...row, reply_count: replyCounts[row.id] || 0 }));

  res.json({
    status: 'success',
    data: {
      enquiries,
      counts,
      smtpConfigured: mailer.isConfigured(),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
    }
  });
});

/** PATCH /api/admin/enquiries/:id/status  { status } */
const updateStatus = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid enquiry id.');

  const status = String(req.body.status || '').trim();
  if (!enquiryModel.STATUSES.includes(status)) {
    throw new ApiError(400, 'Please choose a valid status.');
  }

  const updated = await enquiryModel.updateStatus(id, status);
  if (!updated) throw new ApiError(404, 'Enquiry not found.');

  res.json({ status: 'success', message: 'Enquiry status updated.' });
});

/** DELETE /api/admin/enquiries/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid enquiry id.');

  // Replies link polymorphically, so no FK cascade — delete them explicitly.
  await replyModel.removeForThread(THREAD_TYPE, id);

  const removed = await enquiryModel.remove(id);
  if (!removed) throw new ApiError(404, 'Enquiry not found.');

  res.json({ status: 'success', message: 'Enquiry deleted.' });
});

/** GET /api/admin/enquiries/:id — enquiry plus its reply thread. */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid enquiry id.');

  const enquiry = await enquiryModel.findById(id);
  if (!enquiry) throw new ApiError(404, 'Enquiry not found.');

  // Opening a new enquiry marks it read.
  if (enquiry.status === 'new') {
    await enquiryModel.updateStatus(id, 'read');
    enquiry.status = 'read';
  }

  const replies = await replyModel.findForThread(THREAD_TYPE, id);

  res.json({
    status: 'success',
    data: { enquiry, replies, smtpConfigured: mailer.isConfigured() }
  });
});

/** PATCH /api/admin/enquiries/:id/star */
const toggleStar = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid enquiry id.');

  const enquiry = await enquiryModel.findById(id);
  if (!enquiry) throw new ApiError(404, 'Enquiry not found.');

  const next = !enquiry.is_starred;
  await enquiryModel.setStarred(id, next);

  res.json({
    status: 'success',
    data: { is_starred: next ? 1 : 0 },
    message: next ? 'Marked as important.' : 'Removed from important.'
  });
});

/**
 * POST /api/admin/enquiries/:id/replies
 * Uses the same conversation service as the messages inbox; the only
 * difference is that the vehicle label is carried into the email.
 */
const addReply = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid enquiry id.');

  const enquiry = await enquiryModel.findById(id);
  if (!enquiry) throw new ApiError(404, 'Enquiry not found.');

  const result = await conversation.sendReply({
    threadType: THREAD_TYPE,
    threadId: id,
    adminId: req.session.adminId || null,
    body: String(req.body.body || '').trim(),
    recipientName: enquiry.name,
    recipientEmail: enquiry.email,
    subject: enquiry.vehicle_label
      ? `Re: Your enquiry about ${enquiry.vehicle_label} — WheelMart`
      : 'Re: Your enquiry — WheelMart',
    originalMessage: enquiry.message,
    vehicleLabel: enquiry.vehicle_label
  });

  await enquiryModel.markReplied(id);

  res.status(201).json({
    status: 'success',
    data: result,
    message: conversation.describeDelivery(result.emailStatus)
  });
});

/** PUT /api/admin/enquiries/replies/:replyId */
const updateReply = asyncHandler(async (req, res) => {
  const result = await conversation.editReply(
    parseInt(req.params.replyId, 10),
    String(req.body.body || '').trim()
  );
  res.json({ status: 'success', data: result, message: 'Reply updated.' });
});

/** DELETE /api/admin/enquiries/replies/:replyId */
const removeReply = asyncHandler(async (req, res) => {
  await conversation.deleteReply(parseInt(req.params.replyId, 10));
  res.json({ status: 'success', message: 'Reply deleted.' });
});

module.exports = {
  submit, list, detail, updateStatus, toggleStar,
  addReply, updateReply, removeReply, remove
};
