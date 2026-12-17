'use strict';

/**
 * Express application factory.
 *
 * Builds and configures the app WITHOUT listening — server.js handles that.
 * Keeping these separate makes the app importable for testing (Phase 10).
 *
 * Middleware pipeline (order matters):
 *   1. helmet            — security headers
 *   2. cors              — frontend origin allowlist + cookies
 *   3. body parsers      — JSON + urlencoded
 *   4. express-session   — secure admin sessions
 *   5. static /uploads   — uploaded vehicle images
 *   6. static /public    — the frontend
 *   7. routes            — mounted in Phase 5
 *   8. 404 + errors      — JSON for /api/*, HTML-friendly otherwise
 */

const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);

const env = require('./config/env');
const pool = require('./config/db'); // shared MySQL pool (also used by the session store)
const categoriesRoutes = require('./routes/categories.routes');
const vehiclesRoutes = require('./routes/vehicles.routes');
const contactRoutes = require('./routes/contact.routes');
const enquiriesRoutes = require('./routes/enquiries.routes');
const testimonialsRoutes = require('./routes/testimonials.routes');
const teamRoutes = require('./routes/team.routes');
const { enquiryLimiter } = require('./middleware/rateLimit.middleware');
const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const { notFoundHandler, errorHandler } = require('./middleware/error.middleware');

/**
 * Creates the configured Express application.
 * @returns {import('express').Express}
 */
function createApp() {
  const app = express();

  app.disable('x-powered-by');

  // 1. Security headers. crossOriginEmbedderPolicy stays off so the Google
  //    Maps embed on the Contact page keeps working.
  // Behind a reverse proxy (Vercel and most hosts) Express sees the internal
  // HTTP hop, so `secure` cookies would never be sent and admin login would
  // silently fail. Trusting the first proxy makes req.protocol report https.
  // Only enabled in production: locally there is no proxy.
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  // Helmet's default CSP is kept, with one addition: `blob:` in img-src.
  // The admin image manager previews chosen files via URL.createObjectURL()
  // before they are uploaded, and those blob: URLs are otherwise blocked.
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'img-src': ["'self'", 'data:', 'blob:', 'https://zfl3ghqm65zjyue1.public.blob.vercel-storage.com'],
          // The contact page embeds a Google Maps iframe. Without an explicit
          // frame-src, Helmet falls back to default-src 'self' and blocks it.
          'frame-src': ["'self'", 'https://www.google.com', 'https://maps.google.com']
        }
      }
    })
  );

  // 2. CORS — only the configured frontend origin may call the API,
  //    with credentials (session cookie) included.
  app.use(
    cors({
      origin: env.frontendOrigin,
      credentials: true
    })
  );

  // 3. Body parsers with conservative size limits.
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: true, limit: '100kb' }));

  // 4. Sessions persisted in MySQL — survive restarts and work on any host.
  //    The store REUSES the shared pool from config/db.js instead of opening
  //    its own connections, so the total stays within the pool's limit (and
  //    inherits its SSL settings). clearExpired is off because a background
  //    timer is meaningless in a serverless function.
  const sessionStore = new MySQLStore(
    {
      createDatabaseTable: true,
      clearExpired: false
    },
    pool
  );

  app.use(
    session({
      store: sessionStore,
      name: env.sessionCookieName,
      secret: env.sessionSecret,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,          // no JavaScript access to the cookie
        sameSite: 'lax',         // CSRF mitigation
        secure: env.isProduction, // HTTPS-only cookie in production
        maxAge: 1000 * 60 * 60 * 24 // 24 hours
      }
    })
  );

  // 5. Uploaded images.
  //    Local development serves them from disk, exactly as before.
  //    When Blob storage is enabled (production), images live at absolute
  //    Blob URLs instead and there is no local directory to serve, so the
  //    static mount is skipped rather than pointing at a read-only path.
  if (!env.blob.enabled) {
    app.use(
      '/uploads',
      express.static(path.join(__dirname, '..', 'uploads'), {
        maxAge: env.isProduction ? '7d' : 0
      })
    );
  }

  // 6. Static frontend (pages built in Phase 4).
  app.use(express.static(path.join(__dirname, '..', 'public')));

  // ── Health check (deployment verification endpoint) ──────────────
  app.get('/api/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'wheelmart-api',
      environment: env.nodeEnv,
      timestamp: new Date().toISOString()
    });
  });

  // ── API routers ────────────────────────────────────────────
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/categories', categoriesRoutes);
  app.use('/api/vehicles', vehiclesRoutes);
  app.use('/api/contact', contactRoutes);
  app.use('/api/enquiries', enquiryLimiter, enquiriesRoutes);
  app.use('/api/testimonials', testimonialsRoutes);
  app.use('/api/team', teamRoutes);

  // 404 — JSON for /api/*, custom 404.html page otherwise.
  app.use(notFoundHandler);

  // Centralized error handler — JSON for /api/*, custom 500.html otherwise.
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
