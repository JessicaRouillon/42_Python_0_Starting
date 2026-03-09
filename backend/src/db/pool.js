import pg from 'pg';

const { Pool } = pg;

// A connection pool maintains multiple DB connections open and reuses them,
// which is much more efficient than opening a new connection on every request.
const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: Number(process.env.POSTGRES_PORT) || 5432,
  user: process.env.POSTGRES_USER || 'matcha',
  password: process.env.POSTGRES_PASSWORD,
  database: process.env.POSTGRES_DB || 'matcha_db',
  max: 20,                    // Maximum number of connections in the pool.
  idleTimeoutMillis: 30000,   // Close a connection if idle for more than 30s.
  connectionTimeoutMillis: 2000, // Fail if a connection takes more than 2s.
});

// Log unexpected errors so they don't crash the process silently.
pool.on('error', (err) => {
  console.error('Unexpected DB pool error:', err);
});

/**
 * Run a parameterized SQL query.
 * Always use this instead of string interpolation to prevent SQL injection.
 *
 * @example
 * const res = await query('SELECT * FROM users WHERE id = $1', [userId]);
 * Do not do
 * const res = await query(`SELECT * FROM users WHERE username = '${username}'`);
 * 
 * @param {string} text   - The SQL query string with $1, $2... placeholders.
 * @param {Array}  params - The values to bind to the placeholders.
 */
export async function query(text, params) {
  const start = Date.now();
  const res = await pool.query(text, params);
  const duration = Date.now() - start;
  if (process.env.NODE_ENV === 'development') {
    console.info('query', { text, duration, rows: res.rowCount });
  }
  return res;
}

/**
 * Get a raw client from the pool.
 * Use this for transactions where multiple queries must succeed or fail together.
 * Always release the client in a finally block to avoid pool exhaustion.
 *
 * @example
 * const client = await getClient();
 * try {
 *   await client.query('BEGIN');
 *   await client.query(...);
 *   await client.query('COMMIT');
 * } catch (err) {
 *   await client.query('ROLLBACK');
 *   throw err;
 * } finally {
 *   client.release();
 * }
 */
export async function getClient() {
  return pool.connect();
}

/**
 * Verify the database is reachable.
 * Called once at server startup — process exits if the DB is not available.
 */
export async function testConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    console.info('✅ Database connected');
  } finally {
    client.release();
  }
}

export default pool;
