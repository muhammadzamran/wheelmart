'use strict';

/**
 * Migration runner.
 *
 *   npm run db:migrate
 *
 * Applies every .sql file in database/migrations/ in filename order.
 *
 * Idempotency: MySQL has no "ADD COLUMN IF NOT EXISTS", so re-running a
 * migration raises duplicate-object errors. Those specific errors are treated
 * as "already applied" and skipped; anything else aborts the run. This means
 * the command is safe to run repeatedly, which matters because the owner runs
 * it manually rather than through a deploy pipeline.
 */

const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const env = require('../src/config/env');

/** MySQL errors that mean "this change is already in place". */
const ALREADY_APPLIED = new Set([
  'ER_DUP_FIELDNAME',    // ADD COLUMN — column already exists
  'ER_TABLE_EXISTS_ERROR',
  'ER_DUP_KEYNAME',      // index already exists
  'ER_FK_DUP_NAME'       // constraint already exists
]);

/**
 * Re-adding an existing FOREIGN KEY does not raise ER_FK_DUP_NAME on every
 * server: MariaDB reports ER_CANT_CREATE_TABLE (errno 1005) whose message
 * carries the underlying storage-engine code 121, "duplicate key on write or
 * update". Matching that inner code keeps migrations idempotent without
 * swallowing genuine table-creation failures (missing index, type mismatch,
 * etc.), which surface with different inner codes such as 150.
 */
function isDuplicateConstraint(error) {
  return error.code === 'ER_CANT_CREATE_TABLE'
    && /errno:\s*121\b/.test(String(error.message));
}

/**
 * Splits a .sql file into individual statements.
 * Comment lines are stripped first so that semicolons inside comments
 * cannot split a statement in the wrong place.
 */
function splitStatements(sql) {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}

async function main() {
  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    database: env.db.name
  });

  const dir = path.join(__dirname, 'migrations');
  if (!fs.existsSync(dir)) {
    console.log('[db:migrate] no migrations directory — nothing to do.');
    await connection.end();
    return;
  }

  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();

  for (const file of files) {
    console.log(`[db:migrate] applying ${file}…`);
    const sql = fs.readFileSync(path.join(dir, file), 'utf8');

    let applied = 0;
    let skipped = 0;

    for (const statement of splitStatements(sql)) {
      // A "USE <db>" inside a migration would silently redirect it to the
      // wrong database and ignore DB_NAME. The connection already selects
      // the configured database, so these are rejected outright.
      if (/^USE\s+/i.test(statement)) {
        throw new Error(
          `${file} contains a "USE" statement. Remove it — migrations must ` +
          'run against the database configured in DB_NAME.'
        );
      }

      try {
        await connection.query(statement);
        applied += 1;
      } catch (error) {
        if (ALREADY_APPLIED.has(error.code) || isDuplicateConstraint(error)) {
          skipped += 1;
          continue;
        }
        console.error(`[db:migrate] FAILED in ${file}:\n${statement}\n`);
        throw error;
      }
    }

    console.log(`[db:migrate]   ${applied} applied, ${skipped} already present.`);
  }

  await connection.end();
  console.log('[db:migrate] done.');
}

main().catch((error) => {
  console.error('[db:migrate] error:', error.message);
  process.exit(1);
});
