'use strict';

/**
 * Shared conversation / reply service.
 *
 * Used by BOTH the general messages inbox and the vehicle enquiries inbox, so
 * reply composition, email delivery and error handling exist in exactly one
 * place. The only difference between the two is the thread type and whether a
 * vehicle is associated — both are passed in by the caller.
 *
 * DURABILITY RULE: the reply is always written to the database, whether or
 * not the email is delivered. An SMTP outage can never lose the admin's work.
 */

const ApiError = require('../utils/apiError');
const replyModel = require('../models/reply.model');
const mailer = require('../utils/mailer');

const MIN_LENGTH = 2;
const MAX_LENGTH = 5000;

/**
 * Builds the plain-text email body: the admin's reply, followed by the
 * customer's original message for context.
 */
function composeEmail({ recipientName, body, originalMessage, vehicleLabel }) {
  const lines = [`Assalam-o-Alaikum ${recipientName},`, '', body, ''];

  if (vehicleLabel) {
    lines.push(`Regarding: ${vehicleLabel}`, '');
  }

  if (originalMessage) {
    lines.push(
      '------------------------------',
      'Your original message:',
      originalMessage,
      '------------------------------',
      ''
    );
  }

  lines.push('Kind regards,', 'WheelMart — Powered by Qazi Motors', 'Buy. Sell. Drive.');
  return lines.join('\n');
}

/**
 * Saves a reply and attempts to email it.
 *
 * @param {Object} options
 * @param {'message'|'enquiry'} options.threadType
 * @param {number} options.threadId
 * @param {number|null} options.adminId
 * @param {string} options.body - the admin's reply text
 * @param {string} options.recipientName
 * @param {string} options.recipientEmail
 * @param {string} options.subject
 * @param {string} [options.originalMessage]
 * @param {string} [options.vehicleLabel] - set for vehicle enquiries only
 * @returns {Promise<{id:number, emailStatus:string, errorNote:string|null}>}
 */
async function sendReply(options) {
  const body = String(options.body || '').trim();

  if (body.length < MIN_LENGTH) {
    throw new ApiError(400, 'Please write a reply before sending.');
  }
  if (body.length > MAX_LENGTH) {
    throw new ApiError(400, `Replies cannot exceed ${MAX_LENGTH} characters.`);
  }

  // Attempt delivery first so the true outcome is recorded on the row.
  // mailer.send() never throws — it reports status instead.
  const delivery = await mailer.send({
    to: options.recipientEmail,
    subject: options.subject,
    text: composeEmail({
      recipientName: options.recipientName,
      body,
      originalMessage: options.originalMessage,
      vehicleLabel: options.vehicleLabel
    })
  });

  const id = await replyModel.create({
    thread_type: options.threadType,
    thread_id: options.threadId,
    admin_id: options.adminId,
    body,
    email_status: delivery.status,
    error_note: delivery.note
  });

  return { id, emailStatus: delivery.status, errorNote: delivery.note };
}

/** Human-readable outcome for the admin toast. */
function describeDelivery(emailStatus) {
  if (emailStatus === 'sent') return 'Reply sent and saved.';
  if (emailStatus === 'failed') {
    return 'Reply saved, but the email could not be sent. Check your SMTP settings.';
  }
  return 'Reply saved. Email sending is pending — configure SMTP in .env to deliver it.';
}

/**
 * Edits a reply's text.
 * Delivery status is intentionally not reset: an email that was already sent
 * cannot be unsent, and pretending otherwise would be misleading.
 */
async function editReply(replyId, body) {
  if (!Number.isFinite(replyId)) throw new ApiError(400, 'Invalid reply id.');

  const text = String(body || '').trim();
  if (text.length < MIN_LENGTH) throw new ApiError(400, 'The reply cannot be empty.');
  if (text.length > MAX_LENGTH) {
    throw new ApiError(400, `Replies cannot exceed ${MAX_LENGTH} characters.`);
  }

  const existing = await replyModel.findById(replyId);
  if (!existing) throw new ApiError(404, 'Reply not found.');

  await replyModel.updateBody(replyId, text);
  return { id: replyId, emailStatus: existing.email_status };
}

async function deleteReply(replyId) {
  if (!Number.isFinite(replyId)) throw new ApiError(400, 'Invalid reply id.');

  const removed = await replyModel.remove(replyId);
  if (!removed) throw new ApiError(404, 'Reply not found.');
  return true;
}

module.exports = { sendReply, editReply, deleteReply, describeDelivery, composeEmail };
