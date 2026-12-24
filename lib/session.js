const crypto = require('crypto');
const sign = v => {
  if (!process.env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  return crypto.createHmac('sha256', process.env.SESSION_SECRET).update(v).digest('base64url');
};
const cookie = (value, age) => `s=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${age}` + (process.env.VERCEL ? '; Secure' : '');
exports.start = (res, id) => {
  const v = `${id}.${Date.now() + 30 * 864e5}`;
  res.setHeader('Set-Cookie', cookie(`${v}.${sign(v)}`, 30 * 86400));
};
exports.end = res => res.setHeader('Set-Cookie', cookie('', 0));
exports.userId = req => {
  const m = /(?:^|; )s=(\d+)\.(\d+)\.([\w-]+)/.exec(req.headers.cookie || '');
  if (!m || +m[2] < Date.now()) return null;
  const good = Buffer.from(sign(`${m[1]}.${m[2]}`)), got = Buffer.from(m[3]);
  return good.length === got.length && crypto.timingSafeEqual(good, got) ? +m[1] : null;
};
