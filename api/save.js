const crypto = require('crypto');

const REPO = process.env.GITHUB_REPO || 'bumino14-07/daire4dergi';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const FILE = 'content/yazilar.json';
const FIELDS = ['baslik', 'yazar', 'tarih', 'kategori', 'gorsel', 'ozet', 'icerik'];

const b64url = (buf) =>
  Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function verify(token, secret) {
  if (!token || token.indexOf('.') < 0) return null;
  const [body, mac] = token.split('.');
  const expMac = b64url(crypto.createHmac('sha256', secret).update(body).digest());
  if (!mac || mac.length !== expMac.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expMac))) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString());
  } catch { return null; }
  if (!payload.exp || Date.now() > payload.exp) return null;
  return payload;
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
  const ghToken = process.env.GITHUB_TOKEN;
  if (!secret || !ghToken) {
    return res.status(500).json({ ok: false, error: 'Sunucu yapılandırması eksik (GITHUB_TOKEN / AUTH_SECRET).' });
  }

  const auth = req.headers.authorization || req.headers.Authorization || '';
  const token = auth.replace(/^Bearer\s+/i, '');
  const payload = verify(token, secret);
  if (!payload) return res.status(401).json({ ok: false, error: 'Oturum geçersiz veya süresi doldu. Tekrar giriş yap.' });

  let body;
  try { body = parseBody(req); } catch { return res.status(400).json({ ok: false, error: 'Geçersiz istek.' }); }
  if (!Array.isArray(body.yazilar)) return res.status(400).json({ ok: false, error: 'Yazı listesi eksik.' });

  const yazilar = body.yazilar.map((y) => {
    const o = {};
    FIELDS.forEach((f) => { if (y[f] !== undefined && y[f] !== '') o[f] = y[f]; });
    return o;
  });
  const content = JSON.stringify({ yazilar }, null, 2) + '\n';

  const api = `https://api.github.com/repos/${REPO}/contents/${encodeURIComponent(FILE).replace(/%2F/g, '/')}`;
  const ghHeaders = {
    Authorization: `Bearer ${ghToken}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'daire4-admin',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  let sha;
  try {
    const getRes = await fetch(`${api}?ref=${BRANCH}`, { headers: ghHeaders });
    if (getRes.status === 200) {
      const d = await getRes.json();
      sha = d.sha;
    } else if (getRes.status !== 404) {
      const t = await getRes.text();
      return res.status(502).json({ ok: false, error: 'GitHub okuma hatası: ' + getRes.status, detail: t.slice(0, 200) });
    }
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'GitHub bağlantı hatası: ' + e.message });
  }

  try {
    const putRes = await fetch(api, {
      method: 'PUT',
      headers: { ...ghHeaders, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: `yazılar güncellendi — ${payload.ad} (admin paneli)`,
        content: Buffer.from(content, 'utf8').toString('base64'),
        branch: BRANCH,
        ...(sha ? { sha } : {}),
        committer: { name: payload.ad || 'daire4 admin', email: 'daire4collective@gmail.com' },
      }),
    });
    if (putRes.status === 200 || putRes.status === 201) return res.status(200).json({ ok: true });
    const t = await putRes.text();
    return res.status(502).json({ ok: false, error: 'GitHub yazma hatası: ' + putRes.status, detail: t.slice(0, 300) });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'GitHub yazma bağlantı hatası: ' + e.message });
  }
};
