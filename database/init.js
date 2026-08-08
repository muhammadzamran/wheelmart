'use strict';

/**
 * Database initializer.
 *
 *   npm run db:init
 *
 * 1. Creates the database + schema (schema.sql)
 * 2. Seeds categories + placeholder vehicles (seed.sql) — idempotent
 * 3. Creates the first super-admin with a RUNTIME bcrypt hash.
 *    Credentials come from the environment (never stored in SQL/Git):
 *      ADMIN_NAME      (default "Super Admin")
 *      ADMIN_USERNAME  (default "admin")
 *      ADMIN_PASSWORD  (default "admin123" — development only!)
 */

const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

async function main() {
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true
  });

  console.log('[db:init] connected — applying schema…');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await connection.query(schema);

  console.log('[db:init] seeding base data…');
  const seed = fs.readFileSync(path.join(__dirname, 'seed.sql'), 'utf8');
  await connection.query(seed);

  // ── First super-admin (runtime hash; idempotent) ───────────
  const adminName = process.env.ADMIN_NAME || 'Super Admin';
  const adminUsername = process.env.ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.ADMIN_PASSWORD || 'admin123';

  const [existing] = await connection.query(
    'SELECT id FROM admins WHERE username = ?',
    [adminUsername]
  );

  if (existing.length === 0) {
    const hash = await bcrypt.hash(adminPassword, 12);
    await connection.query(
      'INSERT INTO admins (name, username, password_hash, role) VALUES (?, ?, ?, ?)',
      [adminName, adminUsername, hash, 'super_admin']
    );
    console.log(
      `[db:init] super admin "${adminUsername}" created ` +
        `(default password "${adminPassword}" — change before production use!)`
    );
  } else {
    console.log(`[db:init] super admin "${adminUsername}" already exists — skipped`);
  }

  await connection.end();
  console.log('[db:init] done ✔');
}

main().catch((error) => {
  console.error('[db:init] failed:', error.message);
  process.exit(1);
});
