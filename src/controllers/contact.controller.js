'use strict';

/**
 * Contact inquiry endpoint (public).
 */

const asyncHandler = require('../utils/asyncHandler');
const messageModel = require('../models/message.model');
const notifications = require('../services/notification.service');

/** POST /api/contact — body already validated by the validate middleware */
const create = asyncHandler(async (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  await messageModel.create({ name, email, phone, subject, message });

  // Fire-and-forget: the message is already saved, so a mail problem must
  // never fail the visitor's submission.
  notifications.contactMessage({ name, email, phone, subject, message });

  res.status(201).json({
    status: 'success',
    message: 'Thank you! Your message has been sent.'
  });
});

module.exports = { create };
