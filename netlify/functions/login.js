const crypto = require('crypto');

const b64url = (buf) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function sign(payload, secret) {
  const body = b64url(JSON.stringify(payload));
  const mac = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  return body + '.' + mac;
}

function json(statusCode, obj) {
  return { statusCode, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) };
}

exports.handler = async (event) => {
  if (event.httpMethod !== 'POST') return json(405, { ok: false, error: 'Method Not Allowed' });

  const secret = process.env.AUTH_SECRET;
  let users;
  try { users = JSON.parse(process.env.ADMIN_USERS || '[]'); } catch { users = []; }

  if (!secret || !Array.isArray(users) || !users.length) {
    return json(500, { ok: false, error: 'Sunucu yapılandırması eksik (ADMIN_USERS / AUTH_SECRET).' });
  }

  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return json(400, { ok: false, error: 'Geçersiz istek.' }); }

  const user = (body.user || '').trim();
  const pass = body.pass || '';
  const match = users.find((u) => u.u === user && u.p === pass);
  if (!match) return json(401, { ok: false, error: 'Kullanıcı adı veya parola hatalı.' });

  const exp = Date.now() + 8 * 60 * 60 * 1000; // 8 saat
  const token = sign({ u: match.u, ad: match.ad || match.u, exp }, secret);
  return json(200, { ok: true, token, ad: match.ad || match.u });
};
