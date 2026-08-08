'use strict';

/**
 * Centralized error handling.
 *  - notFoundHandler : 404 for unknown routes (JSON for /api/*, 404.html otherwise)
 *  - errorHandler    : converts ApiError/unknown errors (JSON or 500.html)
 */

const path = require('path');
const ApiError = require('../utils/apiError');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');

function wantsJson(req) {
  return req.path.startsWith('/api/') || (req.headers.accept || '').includes('application/json');
}

/** 404 handler — must be mounted AFTER all routers. */
function notFoundHandler(req, res) {
  if (wantsJson(req)) {
    return res.status(404).json({ status: 404, message: 'Endpoint not found.' });
  }
  res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'), (sendErr) => {
    if (sendErr) res.status(404).type('txt').send('404 — Page not found.');
  });
}

/** Central error handler — must be mounted LAST. */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const status = err.status || 500;

  // Never leak internals for unexpected errors.
  const message = status >= 500 ? 'Internal server error.' : err.message || 'Request failed.';

  if (status >= 500) {
    console.error('[wheelmart] Unhandled error:', err);
  }

  if (wantsJson(req)) {
    const body = { status, message };
    // Only intentional ApiError field errors are exposed — never leak
    // third-party error internals (e.g. mysql2 aggregate errors).
    if (err instanceof ApiError && err.errors) body.errors = err.errors;
    return res.status(status).json(body);
  }

  if (status === 404) {
    return res.status(404).sendFile(path.join(PUBLIC_DIR, '404.html'), (sendErr) => {
      if (sendErr) res.status(404).type('txt').send('404 — Page not found.');
    });
  }

  res.status(status).sendFile(path.join(PUBLIC_DIR, '500.html'), (sendErr) => {
    if (sendErr) res.status(status).type('txt').send(`${status} — Internal server error.`);
  });
}

module.exports = { notFoundHandler, errorHandler };
