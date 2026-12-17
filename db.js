'use strict';

/**
 * MySQL connection pool (mysql2/promise).
 *
 * SECURITY RULE: every query in this project MUST go through this pool
 * using prepared statements with parameterized placeholders (? or named).
 * SQL strings are never built by concatenating user input — this is the
 * project's SQL injection protection.
 *
 * The pool is created lazily (no connection happens at import time), so the
 * server can boot even before the database exists (Phases 3–5).
 */

const mysql = require('mysql2/promise');
const env = require('./env');

/**
 * Serverless platforms freeze a container between requests and may run many
 * containers at once, so a large per-container pool multiplies quickly and can
 * exhaust the database's connection limit. A small pool is correct there;
 * locally the original size is kept so nothing about XAMPP development changes.
 */
const connectionLimit = env.isProduction ? 1 : 10;

const poolOptions = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit,
  maxIdle: connectionLimit, // never keep more idle connections than the limit
  idleTimeout: 10000,       // release idle connections after 10 s (frees Aiven slots)
  queueLimit: 0,
  dateStrings: true // DATE/DATETIME arrive as plain strings — simple JSON APIs
};

// Managed MySQL (Aiven and similar) requires TLS. Enabled only when
// DB_SSL=true, so local XAMPP connects exactly as before.
//
// Aiven signs its certificates with its own project CA, which is not in the
// public trust store — without supplying it Node rejects the connection with
// "self-signed certificate in certificate chain". Providing the CA lets the
// certificate be verified properly, so verification stays ON. Never set
// rejectUnauthorized: false; that would silently accept any certificate and
// defeat the point of TLS.
//
// DB_SSL_CA holds the PEM. Environment variables cannot contain real
// newlines, so literal "\n" sequences are converted back before use.
if (env.db.ssl) {
  poolOptions.ssl = { rejectUnauthorized: true };

  if (env.db.sslCa) {
    poolOptions.ssl.ca = env.db.sslCa;
  }
}

const pool = mysql.createPool(poolOptions);

module.exports = pool;
