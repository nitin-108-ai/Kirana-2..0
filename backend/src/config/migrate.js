const fs = require('fs');
const path = require('path');
const pool = require('./db');

async function ensureColumn(table, column, definition) {
  if (pool.isPostgres) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN IF NOT EXISTS ${column} ${definition}`);
    return;
  }

  const [rows] = await pool.query(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  if (!rows.length) {
    await pool.query(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

async function runMigrations() {
  const schemaFile = pool.isPostgres ? 'schema.pg.sql' : 'schema.sql';
  const schemaPath = path.join(__dirname, schemaFile);
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const statements = schemaSql
    .split(/;\s*(?:\r?\n|$)/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const stmt of statements) {
    await pool.query(stmt);
  }

  // Safely upgrade existing installations without losing data
  await ensureColumn('users', 'profile_photo', 'VARCHAR(500) DEFAULT NULL');
  await ensureColumn('users', 'date_of_birth', 'DATE DEFAULT NULL');
  await ensureColumn('orders', 'credit_amount_used', 'DECIMAL(10, 2) NOT NULL DEFAULT 0.00');
  await ensureColumn('orders', 'tokens_earned', 'INT NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'tokens_redeemed', 'INT NOT NULL DEFAULT 0');
  await ensureColumn('orders', 'idempotency_key', 'VARCHAR(80) DEFAULT NULL UNIQUE');

  if (!pool.isPostgres) {
    // Ensure payment_method enum includes 'credit' on legacy MySQL tables
    const [colInfo] = await pool.query(
      `SELECT COLUMN_TYPE FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND COLUMN_NAME = 'payment_method'`
    );
    if (colInfo.length && !String(colInfo[0].COLUMN_TYPE).includes("'credit'")) {
      await pool.query(
        `ALTER TABLE orders MODIFY COLUMN payment_method ENUM('cod', 'upi', 'online', 'credit') NOT NULL DEFAULT 'cod'`
      );
    }
  }
}

module.exports = { runMigrations };
