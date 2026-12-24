const { q } = require('../lib/db');
const session = require('../lib/session');

module.exports = async (req, res) => {
  const uid = session.userId(req);
  if (!uid) return res.status(401).json({ error: 'Not signed in' });
  if (req.method === 'GET') {
    const rows = await q('select data from trades where user_id = $1', [uid]);
    const [u] = await q('select settings from users where id = $1', [uid]);
    return res.status(200).json({ trades: rows.map(r => r.data), settings: u?.settings || {} });
  }
  if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json'))
    return res.status(405).json({ error: 'Not allowed' });
  const { upsert = [], remove = [], settings } = req.body || {};
  if (!Array.isArray(upsert) || !Array.isArray(remove) || upsert.length > 2000 || upsert.some(t => !t || typeof t.id !== 'string'))
    return res.status(400).json({ error: 'Invalid data' });
  for (const t of upsert)
    await q('insert into trades (user_id, id, data) values ($1, $2, $3) on conflict (user_id, id) do update set data = excluded.data, updated_at = now()', [uid, t.id, JSON.stringify(t)]);
  for (const t of upsert) if (Array.isArray(t.images) && t.images.length)
    await q('update images set trade_id = $2 where user_id = $1 and id = any($3)', [uid, t.id, t.images.map(Number).filter(Number.isInteger)]);
  if (remove.length) await q('delete from trades where user_id = $1 and id = any($2)', [uid, remove.map(String)]);
  if (remove.length) await q('delete from images where user_id = $1 and trade_id = any($2)', [uid, remove.map(String)]);
  if (settings) await q('update users set settings = $2 where id = $1', [uid, JSON.stringify(settings)]);
  res.status(200).json({});
};
