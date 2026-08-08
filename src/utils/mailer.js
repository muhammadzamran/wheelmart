'use strict';

/**
 * Email delivery for admin replies.
 *
 * SECURITY: all credentials come from src/config/env.js, which reads them
 * exclusively from .env (gitignored). No host, port, username or password is
 * ever written in source, logged, or returned in an API response.
 *
 * GRACEFUL DEGRADATION: when SMTP is not configured, send() does not throw.
 * It returns { status: 'pending' } so the caller still saves the reply to the
 * database. Configuring .env later switches the same code path to real
 * delivery with no schema or UI change.
 */

const nodemailer = require('nodemailer');
const env = require('../config/env');

/** Lazily-created transport — built on first use, then reused. */
let transporter = null;

function getTransporter() {
  if (!env.smtp.configured) return null;

  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.secure,
      auth: {
        user: env.smtp.user,
        pass: env.smtp.password
      }
    });
  }
  return transporter;
}

/** True when .env carries enough detail to attempt delivery. */
function isConfigured() {
  return env.smtp.configured;
}

/**
 * Verifies the SMTP connection — used by the admin "test connection" check.
 * Never exposes credentials in its result.
 * @returns {Promise<{ok: boolean, message: string}>}
 */
async function verify() {
  const transport = getTransporter();
  if (!transport) {
    return { ok: false, message: 'SMTP is not configured yet.' };
  }

  try {
    await transport.verify();
    return { ok: true, message: 'SMTP connection successful.' };
  } catch (error) {
    return { ok: false, message: 'SMTP connection failed: ' + safeError(error) };
  }
}

/**
 * Strips anything credential-shaped out of an error before it is stored or
 * shown to the admin.
 */
function safeError(error) {
  const text = String((error && error.message) || 'Unknown error');
  return text
    .replace(new RegExp(env.smtp.password || '\u0000', 'g'), '***')
    .replace(new RegExp(env.smtp.user || '\u0000', 'g'), '***')
    .slice(0, 200);
}

/**
 * Sends one email.
 *
 * Never throws: delivery problems are reported through the returned status so
 * a failed send can never lose the admin's reply.
 *
 * @param {{to: string, subject: string, text: string, replyTo?: string}} options
 * @returns {Promise<{status: 'sent'|'pending'|'failed', note: string|null}>}
 */
async function send(options) {
  const transport = getTransporter();

  if (!transport) {
    return {
      status: 'pending',
      note: 'SMTP is not configured — the reply was saved but not emailed.'
    };
  }

  try {
    await transport.sendMail({
      from: `"${env.smtp.fromName}" <${env.smtp.fromEmail}>`,
      to: options.to,
      subject: options.subject,
      text: options.text,
      replyTo: options.replyTo || env.smtp.fromEmail
    });
    return { status: 'sent', note: null };
  } catch (error) {
    return { status: 'failed', note: safeError(error) };
  }
}

module.exports = { send, verify, isConfigured };
