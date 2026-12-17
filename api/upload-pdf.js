const crypto = require('crypto');

const REPO = process.env.GITHUB_REPO || 'bumino14-07/daire4dergi';
const BRANCH = process.env.GITHUB_BRANCH || 'main';
const MAX_BYTES = 3 * 1024 * 1024; // 3MB (base64 ile Vercel 4.5MB sınırının altında kalır)
const META_PATH = 'content/sayi.json';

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

async function getGitHubFile(path, ghHeaders) {
  const url = `https://api.github.com/repos/${REPO}/contents/${path}?ref=${encodeURIComponent(BRANCH)}`;
  const r = await fetch(url, { headers: ghHeaders });
  if (r.status === 404) return null;
  if (r.status !== 200) throw new Error(`GitHub okuma hatası (${path}): ${r.status}`);
  return r.json();
}

async function putGitHubFile(path, contentBase64, message, sha, payload, ghHeaders) {
  const url = `https://api.github.com/repos/${REPO}/contents/${path}`;
  const reqBody = {
    message,
    content: contentBase64,
    branch: BRANCH,
    committer: { name: payload.ad || 'daire4 admin', email: 'daire4collective@gmail.com' },
  };
  if (sha) reqBody.sha = sha;
  const r = await fetch(url, {
    method: 'PUT',
    headers: { ...ghHeaders, 'Content-Type': 'application/json' },
    body: JSON.stringify(reqBody),
  });
  if (r.status !== 200 && r.status !== 201) {
    const t = await r.text();
    throw new Error(`GitHub yazma hatası (${path}): ${r.status} ${t.slice(0, 200)}`);
  }
  return r.json();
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

  const ghHeaders = {
    Authorization: `Bearer ${ghToken}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'daire4-admin',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  try {
    let uploadedPdfPath = null;

    // 1) Yeni PDF dosyası gönderildiyse yükle
    if (body.dataBase64) {
      const cleanBase64 = String(body.dataBase64).replace(/^data:[^;]+;base64,/i, '').trim();
      const approxBytes = Math.floor(cleanBase64.length * 0.75);
      if (approxBytes > MAX_BYTES) {
        return res.status(413).json({ ok: false, error: 'PDF çok büyük (en fazla 3MB). Sıkıştırıp tekrar dene.' });
      }
      const header = Buffer.from(cleanBase64.slice(0, 12), 'base64').toString('ascii');
      if (!header.startsWith('%PDF-')) {
        return res.status(400).json({ ok: false, error: 'Geçerli bir PDF dosyası seç.' });
      }

      const rawName = String(body.filename || `sayi-${Date.now()}.pdf`).trim();
      let safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '-').replace(/^-+/, '');
      if (!safeName.toLowerCase().endsWith('.pdf')) safeName += '.pdf';

      uploadedPdfPath = `content/pdf/${safeName}`;
      const existingPdf = await getGitHubFile(uploadedPdfPath, ghHeaders);
      await putGitHubFile(
        uploadedPdfPath,
        cleanBase64,
        `sayı PDF yüklendi (${safeName}) — ${payload.ad || 'admin'} (admin paneli)`,
        existingPdf ? existingPdf.sha : undefined,
        payload,
        ghHeaders
      );
    }

    // 2) Sayı meta bilgilerini content/sayi.json içine kaydet
    const existingMetaFile = await getGitHubFile(META_PATH, ghHeaders);
    let currentMeta = {};
    if (existingMetaFile && existingMetaFile.content) {
      try {
        currentMeta = JSON.parse(Buffer.from(existingMetaFile.content, 'base64').toString('utf8'));
      } catch { currentMeta = {}; }
    }

    const nextMeta = {
      ...currentMeta,
      sayiNo: body.sayiNo !== undefined ? String(body.sayiNo).trim() : (currentMeta.sayiNo || ''),
      ay: body.ay !== undefined ? String(body.ay).trim() : (currentMeta.ay || ''),
      baslik: body.baslik !== undefined ? String(body.baslik).trim() : (currentMeta.baslik || ''),
      ozet: body.ozet !== undefined ? String(body.ozet).trim() : (currentMeta.ozet || ''),
      pdf: uploadedPdfPath || (body.pdf !== undefined ? String(body.pdf).trim() : (currentMeta.pdf || '')),
      guncellemeTarihi: new Date().toISOString().slice(0, 10),
    };

    const metaText = JSON.stringify(nextMeta, null, 2) + '\n';
    await putGitHubFile(
      META_PATH,
      Buffer.from(metaText, 'utf8').toString('base64'),
      `sayı ayarları güncellendi — ${payload.ad || 'admin'} (admin paneli)`,
      existingMetaFile ? existingMetaFile.sha : undefined,
      payload,
      ghHeaders
    );

    return res.status(200).json({ ok: true, path: nextMeta.pdf, sayi: nextMeta });
  } catch (e) {
    return res.status(502).json({ ok: false, error: e.message });
  }
};
