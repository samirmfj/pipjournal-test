// Local server. Uses an on-disk test database, so nothing needs installing besides npm packages.
const http = require('http'), fs = require('fs');
process.env.SESSION_SECRET ||= 'local-dev-only';
const { PGlite } = require('@electric-sql/pglite');
const db = new PGlite('./.devdb');
const ready = db.exec(fs.readFileSync('schema.sql', 'utf8'));
if (!process.env.DATABASE_URL) globalThis.__q = async (t, p) => (await ready, (await db.query(t, p)).rows);
const api = { '/api/auth': require('./api/auth'), '/api/data': require('./api/data'), '/api/images': require('./api/images') };
http.createServer(async (req, res) => {
  const path = req.url.split('?')[0];
  if (api[path]) {
    let raw = ''; for await (const c of req) raw += c;
    res.status = c => (res.statusCode = c, res);
    res.json = d => (res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(d)));
    try { req.body = raw ? JSON.parse(raw) : {}; }
    catch { return res.status(400).json({ error: 'Invalid JSON' }); }
    try { await api[path](req, res); }
    catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
    return;
  }
  const js = req.url === '/sync.js';
  res.setHeader('Content-Type', js ? 'text/javascript' : 'text/html; charset=utf-8');
  res.end(fs.readFileSync(js ? 'public/sync.js' : 'public/index.html'));
}).listen(3000, () => console.log('http://localhost:3000'));
