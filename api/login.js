const crypto = require('crypto');

const b64url = (buf) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function sign(payload, secret) {
  const body = b64url(JSON.stringify(payload));
  const mac = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  return body + '.' + mac;
}

function parseBody(req) {
  if (req.body === undefined || req.body === null) return {};
  if (Buffer.isBuffer(req.body)) return JSON.parse(req.body.toString('utf8') || '{}');
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  return req.body;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

  const secret = process.env.AUTH_SECRET;
  let users;
  try { users = JSON.parse(process.env.ADMIN_USERS || '[]'); } catch { users = []; }

  if (!secret || !Array.isArray(users) || !users.length) {
    return res.status(500).json({ ok: false, error: 'Sunucu yapılandırması eksik (ADMIN_USERS / AUTH_SECRET).' });
  }

  let body;
  try { body = parseBody(req); } catch { return res.status(400).json({ ok: false, error: 'Geçersiz istek.' }); }

  const user = (body.user || '').trim();
  const pass = body.pass || '';
  const match = users.find((u) => u.u === user && u.p === pass);
  if (!match) return res.status(401).json({ ok: false, error: 'Kullanıcı adı veya parola hatalı.' });

  const exp = Date.now() + 8 * 60 * 60 * 1000; // 8 saat
  const token = sign({ u: match.u, ad: match.ad || match.u, exp }, secret);
  return res.status(200).json({ ok: true, token, ad: match.ad || match.u });
};
