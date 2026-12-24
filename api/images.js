const { q } = require('../lib/db');
const session = require('../lib/session');

module.exports = async (req, res) => {
  const uid = session.userId(req);
  if (!uid) return res.status(401).json({ error: 'Not signed in' });
  if (req.method === 'GET') {
    const id = Number(new URL(req.url, 'http://x').searchParams.get('id')) || 0;
    const [row] = await q('select data from images where id = $1 and user_id = $2', [id, uid]);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'private, no-cache');
    return res.end(Buffer.from(row.data, 'base64'));
  }
  if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json'))
    return res.status(405).json({ error: 'Not allowed' });
  const { tradeId, data } = req.body || {};
  if (typeof data !== 'string' || !data.startsWith('/9j/') || data.length > 900000)
    return res.status(400).json({ error: 'Image is too large or not a JPEG' });
  const [row] = await q('insert into images (user_id, trade_id, data) values ($1, $2, $3) returning id', [uid, String(tradeId || 'new'), data]);
  res.status(200).json({ id: row.id });
};
