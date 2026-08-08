'use strict';

/**
 * Owner notifications for public submissions.
 *
 * DESIGN RULE — never block the visitor:
 * every function here is fire-and-forget. A visitor's contact message or
 * vehicle enquiry is saved first and the HTTP response is sent regardless of
 * whether email delivery succeeds. Mail problems are logged as warnings and
 * never surface as an error to the visitor.
 *
 * SECURITY: no credentials appear here. All SMTP settings come from
 * src/config/env.js, which reads them exclusively from .env (gitignored).
 * Failures are logged with the mailer's sanitised message only.
 */

const env = require('../config/env');
const mailer = require('../utils/mailer');

/** Formats a labelled block of details for a plain-text email. */
function detailBlock(pairs) {
  return pairs
    .filter((pair) => pair[1])
    .map((pair) => `${pair[0]}: ${pair[1]}`)
    .join('\n');
}

/**
 * Sends one notification without ever throwing.
 * @param {{subject: string, text: string, replyTo?: string}} message
 * @param {string} context - short label used in the warning log
 */
function dispatch(message, context) {
  // Nothing configured yet: stay silent rather than logging on every submit.
  if (!mailer.isConfigured()) return;

  const to = env.smtp.notifyTo;
  if (!to) return;

  mailer
    .send({ to, subject: message.subject, text: message.text, replyTo: message.replyTo })
    .then((result) => {
      if (result.status !== 'sent') {
        // result.note is already sanitised by the mailer.
        console.warn(`[notify] ${context} email not sent: ${result.note}`);
      }
    })
    .catch(() => {
      console.warn(`[notify] ${context} email failed unexpectedly.`);
    });
}

/**
 * Optional courtesy auto-reply to the customer.
 * Only sent when SMTP_SEND_ACK=true, so it is off unless explicitly enabled.
 */
function acknowledge(recipient, name) {
  if (!env.smtp.sendAck || !mailer.isConfigured() || !recipient) return;

  const text = [
    `Assalam-o-Alaikum ${name},`,
    '',
    'Thank you for contacting WheelMart. We have received your message and a '
      + 'member of our team will get back to you shortly.',
    '',
    'Our working hours:',
    '• Monday – Thursday: 12:00 PM – 10:00 PM',
    '• Friday: Closed',
    '• Saturday – Sunday: 12:00 PM – 10:00 PM',
    '',
    'Kind regards,',
    'WheelMart — Powered by Qazi Motors',
    'Buy. Sell. Drive.'
  ].join('\n');

  mailer
    .send({ to: recipient, subject: 'We received your message — WheelMart', text })
    .catch(() => { /* Never affects the visitor's submission. */ });
}

/**
 * Notifies the owner of a new contact-form message.
 * @param {{name, email, phone, subject, message}} data
 */
function contactMessage(data) {
  const text = [
    'You have received a new message through the WheelMart contact form.',
    '',
    detailBlock([
      ['Name', data.name],
      ['Email', data.email],
      ['Phone', data.phone],
      ['Subject', data.subject]
    ]),
    '',
    'Message:',
    data.message,
    '',
    'Reply directly to this email to respond to the customer, or open the '
      + 'Messages page in your WheelMart admin panel.'
  ].join('\n');

  dispatch(
    {
      subject: `New contact message${data.subject ? ': ' + data.subject : ''} — WheelMart`,
      text,
      // Replying in the mail client goes straight to the customer.
      replyTo: data.email
    },
    'contact'
  );

  acknowledge(data.email, data.name);
}

/**
 * Notifies the owner of a new vehicle enquiry.
 * @param {{name, email, phone, message, vehicleLabel}} data
 */
function vehicleEnquiry(data) {
  const text = [
    'You have received a new vehicle enquiry through WheelMart.',
    '',
    detailBlock([
      ['Vehicle', data.vehicleLabel || 'General enquiry'],
      ['Name', data.name],
      ['Email', data.email],
      ['Phone', data.phone]
    ]),
    '',
    'Message:',
    data.message,
    '',
    'Reply directly to this email to respond to the customer, or open the '
      + 'Enquiries page in your WheelMart admin panel.'
  ].join('\n');

  dispatch(
    {
      subject: data.vehicleLabel
        ? `New enquiry: ${data.vehicleLabel} — WheelMart`
        : 'New vehicle enquiry — WheelMart',
      text,
      replyTo: data.email
    },
    'enquiry'
  );

  acknowledge(data.email, data.name);
}

module.exports = { contactMessage, vehicleEnquiry };
