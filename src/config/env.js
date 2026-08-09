'use strict';

/**
 * Centralized environment configuration.
 *
 * Loads `.env` once, applies sensible development defaults, and fails fast
 * in production when required variables are missing. Every other module
 * imports its settings from here — process.env is never read elsewhere.
 */

require('dotenv').config();

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Returns the value of a required environment variable or throws.
 * @param {string} name - environment variable name
 * @returns {string}
 */
function requireEnv(name) {
  const value = process.env[name];
  if (value === undefined || value === '') {
    throw new Error(`[env] Missing required environment variable: ${name}`);
  }
  return value;
}

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction,
  port: parseInt(process.env.PORT || '3000', 10),

  db: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306', 10),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    name: process.env.DB_NAME || 'wheelmart',

    /**
     * Managed MySQL providers (Aiven and similar) require TLS. Local XAMPP
     * does not, so this stays off unless DB_SSL=true is set — which means
     * localhost behaviour is completely unchanged.
     */
    ssl: String(process.env.DB_SSL || '').toLowerCase() === 'true',

    /**
     * CA certificate for the managed database, as a PEM string.
     *
     * Environment variables cannot hold real newlines, so the value is stored
     * with literal "\n" sequences and converted back here. Empty locally,
     * where XAMPP needs no TLS at all.
     */
    sslCa: (process.env.DB_SSL_CA || '').replace(/\\n/g, '\n')
  },

  // Development falls back to a clearly-labelled secret so the project can
  // boot with zero setup; production refuses to start without a real one.
  sessionSecret: isProduction
    ? requireEnv('SESSION_SECRET')
    : process.env.SESSION_SECRET || 'wheelmart-dev-only-secret-do-not-use-in-production',

  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:3000',

  /**
   * SMTP settings for admin replies.
   *
   * SECURITY: every value comes from .env only — host, port, user and
   * password are never hardcoded here or anywhere in the codebase, and .env
   * is gitignored so credentials are never committed.
   *
   * `configured` is false until host, user and password are all present. The
   * mailer then degrades gracefully: replies are still saved to the database
   * and marked "pending" instead of failing.
   */
  /**
   * Vercel Blob is used for uploaded images in production, because a
   * serverless filesystem cannot persist them. The token is injected
   * automatically by Vercel when a Blob store is connected; when it is
   * absent (i.e. locally) uploads fall back to the existing local disk
   * storage, so nothing about local development changes.
   */
  blob: {
    token: process.env.BLOB_READ_WRITE_TOKEN || '',
    get enabled() {
      return Boolean(this.token);
    }
  },

  smtp: {
    host: process.env.SMTP_HOST || '',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    // Port 465 uses implicit TLS; 587 uses STARTTLS.
    secure: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true'
      || parseInt(process.env.SMTP_PORT || '587', 10) === 465,
    user: process.env.SMTP_USER || '',
    password: process.env.SMTP_PASSWORD || '',
    fromName: process.env.SMTP_FROM_NAME || 'WheelMart',
    fromEmail: process.env.SMTP_FROM_EMAIL || process.env.SMTP_USER || '',

    /**
     * Where owner notifications are delivered. Defaults to the "from" address
     * (which itself falls back to SMTP_USER), so notifications work with no
     * extra configuration.
     */
    get notifyTo() {
      return process.env.SMTP_NOTIFY_TO || this.fromEmail;
    },

    /**
     * Optional courtesy auto-reply to the customer. OFF unless explicitly
     * enabled, so no mail is ever sent to visitors by surprise.
     */
    sendAck: String(process.env.SMTP_SEND_ACK || '').toLowerCase() === 'true',

    get configured() {
      return Boolean(this.host && this.user && this.password);
    }
  },

  // Session cookie name — single source for app.js and logout.
  sessionCookieName: 'wheelmart.sid'
};

module.exports = env;
