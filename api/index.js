'use strict';

/**
 * Vercel serverless entry point.
 *
 * Vercel runs the exported handler per request instead of a long-lived
 * process, so there is no app.listen() here. Because src/app.js already
 * exports a factory, the entire Express application — every route,
 * controller, model and middleware — is reused unchanged.
 *
 * Local development is untouched: `npm run dev` / `npm start` still go
 * through src/server.js, which calls the same factory and then listens.
 *
 * The app is created once per warm container and reused across invocations,
 * so the MySQL pool and session store are not rebuilt on every request.
 */

const createApp = require('../src/app');

module.exports = createApp();
