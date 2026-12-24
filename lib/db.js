let pool;
exports.q = (text, params) => {
  if (globalThis.__q) return globalThis.__q(text, params); // local dev
  pool ||= new (require('pg').Pool)({ connectionString: process.env.DATABASE_URL, max: 3 });
  return pool.query(text, params).then(r => r.rows);
};
