const mysql = require('mysql2/promise');
require('dotenv').config();

const sslEnabled = process.env.DB_SSL === 'true';
const usePostgres =
  process.env.DB_CLIENT === 'postgres' ||
  process.env.DB_CLIENT === 'pg' ||
  String(process.env.DB_PORT || '') === '5432' ||
  /^postgres(ql)?:/i.test(process.env.DATABASE_URL || '') ||
  /postgres/i.test(process.env.DB_HOST || '');

if (usePostgres) {
  const { createPgPool } = require('./pgCompat');
  const { parse } = require('pg-connection-string');
  const parsed = process.env.DATABASE_URL ? parse(process.env.DATABASE_URL) : null;
  const needsSsl = sslEnabled || Boolean(parsed && parsed.ssl);
  const sslConfig = needsSsl
    ? { rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true' }
    : undefined;

  const pgConfig = parsed
    ? {
        ...parsed,
        port: parsed.port ? Number(parsed.port) : 5432,
        ssl: sslConfig,
        max: 10,
        connectionTimeoutMillis: 10000,
      }
    : {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER || 'postgres',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'postgres',
        ssl: sslConfig,
        max: 10,
        connectionTimeoutMillis: 10000,
      };

  module.exports = createPgPool(pgConfig);
} else {
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'kirana_user',
    password: process.env.DB_PASSWORD || 'kirana_pass_2026',
    database: process.env.DB_NAME || 'kirana_ration_db',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    connectTimeout: 10000,
    multipleStatements: true,
    charset: 'utf8mb4',
    ...(sslEnabled
      ? {
          ssl: {
            minVersion: 'TLSv1.2',
            rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
          },
        }
      : {}),
  });

  pool.isPostgres = false;
  module.exports = pool;
}
