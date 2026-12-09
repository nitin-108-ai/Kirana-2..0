const { Pool, types } = require('pg');

// Match mysql2 behavior: BIGINT aggregates (COUNT/SUM) as numbers and DATE as YYYY-MM-DD strings
types.setTypeParser(20, (val) => (val === null ? null : Number(val)));
types.setTypeParser(1082, (val) => val);

function translateMySqlToPg(sql) {
  let out = String(sql || '');

  // Handle INSERT IGNORE INTO <table> ... -> INSERT INTO <table> ... ON CONFLICT DO NOTHING
  const isInsertIgnore = /^\s*INSERT\s+IGNORE\s+INTO\b/i.test(out);
  if (isInsertIgnore) {
    out = out.replace(/^\s*INSERT\s+IGNORE\s+INTO\b/i, 'INSERT INTO');
    if (!/\bON\s+CONFLICT\b/i.test(out)) {
      out = `${out.replace(/;\s*$/, '')} ON CONFLICT DO NOTHING`;
    }
  }

  // Handle MySQL upsert for my_ration_items
  out = out.replace(
    /ON\s+DUPLICATE\s+KEY\s+UPDATE\s+quantity\s*=\s*quantity\s*\+\s*VALUES\(quantity\)/gi,
    'ON CONFLICT (ration_id, product_id) DO UPDATE SET quantity = my_ration_items.quantity + EXCLUDED.quantity'
  );

  // Date formatting & interval translations
  out = out
    .replace(/DATE_FORMAT\(([^,]+),\s*'%b %Y'\)/gi, "to_char($1, 'Mon YYYY')")
    .replace(/DATE_FORMAT\(([^,]+),\s*'%Y-%m'\)/gi, "to_char($1, 'YYYY-MM')")
    .replace(/DATE_FORMAT\(([^,]+),\s*'%d-%m-%Y'\)/gi, "to_char($1, 'DD-MM-YYYY')")
    .replace(/DATE_ADD\(CURDATE\(\),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, "(CURRENT_DATE + INTERVAL '$1 days')")
    .replace(/DATE_SUB\(CURDATE\(\),\s*INTERVAL\s+(\d+)\s+DAY\)/gi, "(CURRENT_DATE - INTERVAL '$1 days')")
    .replace(/\bYEAR\(([^)]+)\)/gi, 'EXTRACT(YEAR FROM $1)')
    .replace(/\bDATE\(([^)]+)\)/gi, '(($1)::date)')
    .replace(/\bCURDATE\(\)/gi, 'CURRENT_DATE')
    .replace(/\s+LIKE\s+/gi, ' ILIKE ');

  return out;
}

/**
 * Convert MySQL `?` placeholders (including array values for `IN (?)`) to PostgreSQL `$1, $2, ...`,
 * skipping string literals.
 */
function convertPlaceholders(sql, params = []) {
  const pgParams = [];
  let paramIdx = 0;
  let pgSql = '';
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i += 1) {
    const ch = sql[i];
    if (ch === "'") {
      if (inSingleQuote && sql[i + 1] === "'") {
        pgSql += "''";
        i += 1;
        continue;
      }
      inSingleQuote = !inSingleQuote;
      pgSql += ch;
      continue;
    }

    if (!inSingleQuote && ch === '?') {
      const val = params[paramIdx];
      paramIdx += 1;
      if (Array.isArray(val)) {
        if (val.length === 0) {
          pgSql += 'NULL';
        } else {
          const placeholders = val.map((item) => {
            pgParams.push(item === undefined ? null : item);
            return `$${pgParams.length}`;
          });
          pgSql += placeholders.join(', ');
        }
      } else {
        pgParams.push(val === undefined ? null : val);
        pgSql += `$${pgParams.length}`;
      }
      continue;
    }

    pgSql += ch;
  }

  return { pgSql, pgParams };
}

async function runQueryOnRunner(runner, sql, params = []) {
  const translated = translateMySqlToPg(sql);
  const { pgSql: baseSql, pgParams } = convertPlaceholders(translated, params);

  const isInsert = /^\s*INSERT\s+INTO\b/i.test(baseSql);
  const hasReturning = /\bRETURNING\b/i.test(baseSql);
  const hasConflict = /\bON\s+CONFLICT\b/i.test(baseSql);
  const finalSql =
    isInsert && !hasReturning && !hasConflict
      ? `${baseSql.replace(/;\s*$/, '')} RETURNING id`
      : baseSql;

  const res = await runner.query(finalSql, pgParams);
  const isRead = /^\s*(SELECT|WITH|SHOW)\b/i.test(finalSql);

  if (isRead) {
    return [res.rows, res.fields];
  }

  return [
    {
      insertId: res.rows?.[0]?.id ?? null,
      affectedRows: res.rowCount ?? 0,
    },
    res.fields,
  ];
}

function createPgPool(config) {
  const pgPool = new Pool(config);

  return {
    isPostgres: true,
    query: (sql, params = []) => runQueryOnRunner(pgPool, sql, params),
    async getConnection() {
      const client = await pgPool.connect();
      return {
        isPostgres: true,
        query: (sql, params = []) => runQueryOnRunner(client, sql, params),
        beginTransaction: () => client.query('BEGIN'),
        commit: () => client.query('COMMIT'),
        rollback: () => client.query('ROLLBACK'),
        release: () => client.release(),
      };
    },
    end: () => pgPool.end(),
  };
}

module.exports = {
  createPgPool,
  translateMySqlToPg,
  convertPlaceholders,
};
