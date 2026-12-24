const crypto = require('crypto');
const { q } = require('../lib/db');
const session = require('../lib/session');
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    const id = session.userId(req);
    return id ? res.status(200).json({ id }) : res.status(401).json({ error: 'Not signed in' });
  }
  if (req.method !== 'POST' || !String(req.headers['content-type']).startsWith('application/json'))
    return res.status(405).json({ error: 'Not allowed' });
  const { action, password } = req.body || {};
  if (action === 'logout') { session.end(res); return res.status(200).json({}); }
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || typeof password !== 'string' || password.length < 8 || password.length > 200)
    return res.status(400).json({ error: 'Enter a valid email and a password of 8 or more characters' });
  if (action === 'register') {
    const salt = crypto.randomBytes(16).toString('hex');
    const [u] = await q('insert into users (email, pass) values ($1, $2) on conflict (email) do nothing returning id', [email, `${salt}:${hash(password, salt)}`]);
    if (!u) return res.status(409).json({ error: 'That email already has an account' });
    session.start(res, u.id); return res.status(200).json({ id: u.id });
  }
  const [u] = await q('select id, pass, locked_until > now() as locked, locked_until <= now() as expired from users where email = $1', [email]);
  if (u?.locked) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
  if (u?.expired) await q('update users set fails = 0, locked_until = null where id = $1', [u.id]);
  const [salt, key] = u ? u.pass.split(':') : [];
  if (!u || !crypto.timingSafeEqual(Buffer.from(hash(password, salt)), Buffer.from(key))) {
    if (u) await q(`update users set fails = fails + 1, locked_until = case when fails >= 4 then now() + interval '15 minutes' end where id = $1`, [u.id]);
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  await q('update users set fails = 0, locked_until = null where id = $1', [u.id]);
  session.start(res, u.id); res.status(200).json({ id: u.id });
};
