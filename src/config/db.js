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

const pool = mysql.createPool({
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  dateStrings: true // DATE/DATETIME arrive as plain strings — simple JSON APIs
});

module.exports = pool;
