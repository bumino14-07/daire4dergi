const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_FILE = path.join(ROOT, 'content', 'yazilar.json');
const HOME_FILE = path.join(ROOT, 'index.html');
const ARCHIVE_FILE = path.join(ROOT, 'yayinlar', 'index.html');
const YAYINLAR_DIR = path.join(ROOT, 'yayinlar');
const HOME_LIMIT = 6;

const MONTHS = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const MONTH_MAP = {
  ocak: 0, subat: 1, mart: 2, nisan: 3, mayis: 4, haziran: 5,
  temmuz: 6, agustos: 7, eylul: 8, ekim: 9, kasim: 10, aralik: 11,
};

function toAsciiLower(str) {
  const tr = {
    'ç': 'c', 'Ç': 'c',
    'ğ': 'g', 'Ğ': 'g',
    'ı': 'i', 'İ': 'i', 'I': 'i',
    'ö': 'o', 'Ö': 'o',
    'ş': 's', 'Ş': 's',
    'ü': 'u', 'Ü': 'u',
  };
  return String(str || '')
    .replace(/[çÇğĞıİIöÖşŞüÜ]/g, (c) => tr[c] || c)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

function slugify(str) {
  return toAsciiLower(str)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'yazi';
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeImageUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/') && !s.startsWith('//') && !s.includes('..')) return s;
  if (/^[a-zA-Z0-9._/-]+$/.test(s) && !s.includes('..')) return '/' + s;
  return '';
}

function parseDate(raw) {
  const s = String(raw || '').trim();
  if (!s) return { display: '', group: 'Arşiv', sortKey: 0 };

  // ISO: YYYY-MM-DD (veya YYYY-MM-DDTHH:mm...)
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
    if (mo >= 0 && mo < 12 && d >= 1 && d <= 31) {
      return {
        display: `${d} ${MONTHS[mo]} ${y}`,
        group: `${MONTHS[mo]} ${y}`,
        sortKey: y * 10000 + (mo + 1) * 100 + d,
      };
    }
  }

  // DD.MM.YYYY veya DD/MM/YYYY
  m = s.match(/^(\d{1,2})[./](\d{1,2})[./](\d{4})$/);
  if (m) {
    const d = Number(m[1]), mo = Number(m[2]) - 1, y = Number(m[3]);
    if (mo >= 0 && mo < 12 && d >= 1 && d <= 31) {
      return {
        display: `${d} ${MONTHS[mo]} ${y}`,
        group: `${MONTHS[mo]} ${y}`,
        sortKey: y * 10000 + (mo + 1) * 100 + d,
      };
    }
  }

  // "14 Aralık 2026"
  m = s.match(/^(\d{1,2})\s+([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(\d{4})$/);
  if (m) {
    const d = Number(m[1]), mo = MONTH_MAP[toAsciiLower(m[2])], y = Number(m[3]);
    if (mo !== undefined && d >= 1 && d <= 31) {
      return {
        display: `${d} ${MONTHS[mo]} ${y}`,
        group: `${MONTHS[mo]} ${y}`,
        sortKey: y * 10000 + (mo + 1) * 100 + d,
      };
    }
  }

  // "Aralık 2026"
  m = s.match(/^([A-Za-zÇĞİÖŞÜçğıöşü]+)\s+(\d{4})$/);
  if (m) {
    const mo = MONTH_MAP[toAsciiLower(m[1])], y = Number(m[2]);
    if (mo !== undefined) {
      return {
        display: `${MONTHS[mo]} ${y}`,
        group: `${MONTHS[mo]} ${y}`,
        sortKey: y * 10000 + (mo + 1) * 100,
      };
    }
  }

  return { display: s, group: 'Arşiv', sortKey: 0 };
}

function renderEntry(post) {
  const meta = [post.yazar, post.date.display].filter(Boolean).map(esc).join(' · ');
  return `<a class="entry" href="/yayinlar/${post.slug}/"><small>${esc(post.kategori)}</small><strong>${esc(post.baslik)}</strong><span>${meta}</span></a>`;
}

function renderBody(icerik, ozet) {
  const text = (icerik || ozet || '').trim();
  if (!text) return '';
  return text
    .split(/\r?\n\s*\r?\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\r?\n/g, '<br>')}</p>`)
    .join('');
}

function build() {
  const rawJson = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  const list = Array.isArray(rawJson) ? rawJson : rawJson.yazilar;
  if (!Array.isArray(list)) {
    throw new Error('content/yazilar.json içinde "yazilar" dizisi bulunamadı.');
  }

  const usedSlugs = new Set();
  const posts = list
    .filter((item) => item && (String(item.baslik || '').trim() || String(item.icerik || '').trim()))
    .map((item) => {
      const baslik = String(item.baslik || '').trim();
      const baseSlug = slugify(item.slug || baslik);
      let slug = baseSlug;
      let n = 2;
      while (usedSlugs.has(slug)) {
        slug = `${baseSlug}-${n++}`;
      }
      usedSlugs.add(slug);

      return {
        slug,
        baslik,
        yazar: String(item.yazar || '').trim(),
        kategori: String(item.kategori || '').trim(),
        gorsel: safeImageUrl(item.gorsel),
        ozet: String(item.ozet || '').trim(),
        icerik: String(item.icerik || '').trim(),
        date: parseDate(item.tarih),
      };
    })
    .sort((a, b) => b.date.sortKey - a.date.sortKey);

  // 1. Ana sayfa: yalnızca "Son yazılar" bölümünü güncelle
  const homeTemplate = fs.readFileSync(HOME_FILE, 'utf8');
  const homeRegex = /<section class="wrap homeposts">[\s\S]*?<\/section>/;
  if (!homeRegex.test(homeTemplate)) {
    throw new Error('index.html içinde <section class="wrap homeposts"> bulunamadı.');
  }
  const homeEntries = posts.slice(0, HOME_LIMIT).map(renderEntry).join('');
  const updatedHome = homeTemplate.replace(
    homeRegex,
    () => `<section class="wrap homeposts"><h3>Son yazılar</h3>${homeEntries}</section>`
  );
  fs.writeFileSync(HOME_FILE, updatedHome, 'utf8');

  // 2. /yayinlar/index.html: mevcut sayfayı şablon al, yalnızca arşiv bölümünü güncelle
  const archiveTemplate = fs.readFileSync(ARCHIVE_FILE, 'utf8');
  const archiveRegex = /<section class="wrap block archive">[\s\S]*?<\/section>/;
  if (!archiveRegex.test(archiveTemplate)) {
    throw new Error('yayinlar/index.html içinde <section class="wrap block archive"> bulunamadı.');
  }

  const groups = new Map();
  for (const post of posts) {
    if (!groups.has(post.date.group)) groups.set(post.date.group, []);
    groups.get(post.date.group).push(post);
  }

  let archiveInner = '<h2>Yayınlar</h2>';
  for (const [groupLabel, groupPosts] of groups.entries()) {
    archiveInner += `<h3>${esc(groupLabel)}</h3>` + groupPosts.map(renderEntry).join('');
  }

  const updatedArchive = archiveTemplate.replace(
    archiveRegex,
    () => `<section class="wrap block archive">${archiveInner}</section>`
  );
  fs.writeFileSync(ARCHIVE_FILE, updatedArchive, 'utf8');

  // 3. /yayinlar/<slug>/index.html: mevcut şablonun başlık/menü/footer yapısını koruyarak üret
  const activeSlugs = new Set(posts.map((p) => p.slug));
  for (const dirent of fs.readdirSync(YAYINLAR_DIR, { withFileTypes: true })) {
    if (dirent.isDirectory() && !activeSlugs.has(dirent.name)) {
      const stalePath = path.join(YAYINLAR_DIR, dirent.name);
      if (fs.existsSync(path.join(stalePath, 'index.html'))) {
        fs.rmSync(stalePath, { recursive: true, force: true });
      }
    }
  }

  posts.forEach((post, index) => {
    const eyebrow = post.kategori ? `<small>${esc(post.kategori)}</small>` : '';
    const meta = [post.yazar, post.date.display].filter(Boolean).map(esc).join(' &nbsp; · &nbsp; ');
    const media = post.gorsel
      ? `<figure><img src="${esc(post.gorsel)}" alt="${esc(post.baslik)}" style="max-width:100%;height:auto;display:block"></figure>`
      : '';
    const body = renderBody(post.icerik, post.ozet);
    const next = posts.length > 1 ? posts[(index + 1) % posts.length] : null;
    const nextHtml = next
      ? `<a class="next" href="/yayinlar/${next.slug}/"><small>Diğer yazı</small><strong>${esc(next.baslik)}</strong></a>`
      : '';

    const articleHtml = `<article class="reader wrap"><a class="line" href="/yayinlar/">Tüm yazılar</a><div>${eyebrow}<h1>${esc(post.baslik)}</h1><span>${meta}</span></div><section>${media}${body}</section>${nextHtml}</article>`;

    const pageHtml = archiveTemplate
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${esc(post.baslik)} — daire4</title>`)
      .replace(/<main>[\s\S]*?<\/main>/, () => `<main>${articleHtml}</main>`);

    const postDir = path.join(YAYINLAR_DIR, post.slug);
    fs.mkdirSync(postDir, { recursive: true });
    fs.writeFileSync(path.join(postDir, 'index.html'), pageHtml, 'utf8');
  });

  console.log(`[build-posts] ${posts.length} yazı üretildi: ${posts.map((p) => p.slug).join(', ')}`);
}

build();
