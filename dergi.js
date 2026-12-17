(() => {
  const MONTHS = [
    'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'
  ];

  const esc = (s) => String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  function slugify(str) {
    const tr = {
      ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', İ: 'i',
      I: 'i', ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u'
    };
    return String(str || '')
      .replace(/[çÇğĞıİIöÖşŞüÜ]/g, (c) => tr[c] || c)
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'icerik';
  }

  function formatDate(raw) {
    const s = String(raw || '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return s;
    const day = parseInt(m[3], 10);
    const month = MONTHS[parseInt(m[2], 10) - 1] || m[2];
    return `${day} ${month} ${m[1]}`;
  }

  function safeImg(raw) {
    const s = String(raw || '').trim().replace(/^["']|["']$/g, '');
    if (!s) return '';
    if (/^[a-zA-Z]:[\\/]/.test(s) || s.includes('\\') || s.startsWith('file:')) return '';
    if (/^https?:\/\//i.test(s) || s.startsWith('/')) return s;
    return '/' + s.replace(/^\.?\//, '');
  }

  function renderParagraphs(text) {
    const clean = String(text || '').trim();
    if (!clean) return '';
    return clean
      .split(/\n\s*\n/)
      .map((p) => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`)
      .join('');
  }

  function attachSlugs(items) {
    const used = {};
    return (items || []).map((item, idx) => {
      const base = item.slug ? slugify(item.slug) : slugify(item.baslik || `icerik-${idx + 1}`);
      used[base] = (used[base] || 0) + 1;
      const _slug = used[base] === 1 ? base : `${base}-${used[base]}`;
      return { ...item, _slug, _idx: idx };
    });
  }

  function sortNewest(items) {
    return [...items].sort((a, b) => {
      const da = String(a.tarih || '');
      const db = String(b.tarih || '');
      if (da !== db) return db.localeCompare(da);
      return b._idx - a._idx;
    });
  }

  function eventStatus(ev) {
    if (ev.durum === 'yaklasan') return { key: 'yaklasan', label: 'YAKLAŞAN ETKİNLİK' };
    if (ev.durum === 'gecmis') return { key: 'gecmis', label: 'GEÇMİŞ ETKİNLİK' };
    const today = new Date().toISOString().slice(0, 10);
    if (ev.tarih && /^\d{4}-\d{2}-\d{2}$/.test(ev.tarih) && ev.tarih >= today) {
      return { key: 'yaklasan', label: 'YAKLAŞAN ETKİNLİK' };
    }
    return { key: 'gecmis', label: 'GEÇMİŞ ETKİNLİK' };
  }

  function sortEvents(items) {
    return [...items].sort((a, b) => {
      const sa = eventStatus(a).key === 'yaklasan' ? 0 : 1;
      const sb = eventStatus(b).key === 'yaklasan' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      const da = String(a.tarih || '');
      const db = String(b.tarih || '');
      if (da !== db) return sa === 0 ? da.localeCompare(db) : db.localeCompare(da);
      return b._idx - a._idx;
    });
  }

  async function fetchJson(url, fallback) {
    try {
      const res = await fetch(url, { cache: 'no-cache' });
      if (!res.ok) return fallback;
      return await res.json();
    } catch {
      return fallback;
    }
  }

  function getSlugFromUrl(prefix) {
    const q = new URLSearchParams(location.search).get('slug');
    if (q) return decodeURIComponent(q).replace(/^\/+|\/+$/g, '');
    const path = location.pathname.replace(/\/+$/, '');
    const m = path.match(new RegExp(`^/${prefix}/([^/]+)$`));
    return m ? decodeURIComponent(m[1]) : '';
  }

  function renderEntry(post) {
    const meta = [post.yazar || 'daire4', formatDate(post.tarih)].filter(Boolean).join(' · ');
    return `<a class="entry" href="/yayinlar/${esc(post._slug)}/"><small>${esc(post.kategori || 'Genel')}</small><strong>${esc(post.baslik || 'Başlıksız')}</strong><span>${esc(meta)}</span></a>`;
  }

  function renderEventSpread(ev) {
    const st = eventStatus(ev);
    const dateUpper = formatDate(ev.tarih).toLocaleUpperCase('tr-TR');
    const header = dateUpper ? `${st.label} &nbsp; / &nbsp; ${esc(dateUpper)}` : st.label;
    const img = safeImg(ev.gorsel) || '/kil.webp';
    const desc = ev.ozet || (ev.icerik ? String(ev.icerik).split(/\n\s*\n/)[0] : '');
    const igLink = ev.link || 'https://ig.me/m/daire4collective';

    return `<div class="spread">
      <article>
        <small>${header}</small>
        <h3>${esc(ev.baslik || 'Etkinlik')}</h3>
        ${ev.yer ? `<p>${esc(ev.yer)}</p>` : ''}
        ${desc ? `<p>${esc(desc)}</p>` : ''}
        <div class="actions">
          <a class="eventbtn" href="/etkinlikler/${esc(ev._slug)}/">Etkinlik detayları</a>
          <a class="line" href="${esc(igLink)}">Instagram’dan yaz</a>
        </div>
      </article>
      <div class="photo"><img src="${esc(img)}" alt="${esc(ev.baslik || 'Etkinlik görseli')}"></div>
    </div>`;
  }

  function applyIssueToHome(sayi) {
    if (!sayi) return;
    const no = String(sayi.sayiNo || '03').trim();
    const ay = String(sayi.ay || 'Aralık 2026').trim();
    const ayLower = ay.toLocaleLowerCase('tr-TR');
    const ayUpper = ay.toLocaleUpperCase('tr-TR');
    const hasPdf = Boolean(String(sayi.pdf || '').trim());

    const coverDate = document.querySelector('#yayinlar .cover .date');
    if (coverDate) coverDate.innerHTML = `${esc(ayLower)} <b>${esc(no)}</b>`;

    const spine = document.querySelector('#yayinlar .spine');
    if (spine) spine.innerHTML = `daire4 &nbsp; / &nbsp; ${esc(ayLower)}`;

    const art = document.querySelector('#yayinlar article');
    if (art) {
      const small = art.querySelector('small');
      const h3 = art.querySelector('h3');
      const p = art.querySelector('p');
      if (small) small.innerHTML = `SAYI ${esc(no)} &nbsp; / &nbsp; ${esc(ayUpper)}`;
      if (h3 && sayi.baslik) h3.textContent = sayi.baslik;
      if (p && sayi.ozet) p.textContent = sayi.ozet;

      const oldCta = art.querySelector(':scope > a.cta, :scope > .actions');
      if (oldCta) {
        if (hasPdf) {
          oldCta.outerHTML = `<div class="actions"><a class="cta" href="/yayinlar/sayi/">Sayıyı oku</a><a class="line" href="/yayinlar/">Yazıları oku</a></div>`;
        } else {
          oldCta.outerHTML = `<a class="cta" href="/yayinlar/">Yazıları oku</a>`;
        }
      }
    }

    const heroCta = document.querySelector('.hero .cta');
    if (heroCta) heroCta.setAttribute('href', hasPdf ? '/yayinlar/sayi/' : '/yayinlar/');
  }

  async function init() {
    const main = document.querySelector('main');
    const page = main?.dataset.page;
    if (!page) return;

    const [yazilarData, etkinlikData, sayiData] = await Promise.all([
      fetchJson('/content/yazilar.json', { yazilar: [] }),
      fetchJson('/content/etkinlikler.json', { etkinlikler: [] }),
      fetchJson('/content/sayi.json', { sayiNo: '03', ay: 'Aralık 2026', pdf: '' })
    ]);

    const yazilar = sortNewest(attachSlugs(yazilarData.yazilar || []));
    const etkinlikler = sortEvents(attachSlugs(etkinlikData.etkinlikler || []));
    const sayi = sayiData || { sayiNo: '03', ay: 'Aralık 2026', pdf: '' };

    if (page === 'home') {
      applyIssueToHome(sayi);

      const postsEl = document.querySelector('.homeposts');
      if (postsEl) {
        const latest = yazilar.slice(0, 5);
        postsEl.innerHTML = '<h3>Son yazılar</h3>' + (
          latest.length
            ? latest.map(renderEntry).join('')
            : '<p>Henüz yazı eklenmedi.</p>'
        );
      }

      const evSec = document.querySelector('#etkinlikler');
      if (evSec && etkinlikler.length) {
        evSec.innerHTML = '<h2>Etkinlikler</h2>' + renderEventSpread(etkinlikler[0]);
      }
    }

    if (page === 'yayinlar') {
      const sec = document.querySelector('#yayinlar-liste') || document.querySelector('.archive');
      if (sec) {
        const no = String(sayi.sayiNo || '03').trim();
        const ay = String(sayi.ay || 'Aralık 2026').trim();
        const pdfBtn = String(sayi.pdf || '').trim()
          ? `<div class="actions" style="margin:0 0 2rem"><a class="cta" href="/yayinlar/sayi/">Sayıyı dergi olarak oku</a></div>`
          : '';
        sec.innerHTML = `<h2>Yayınlar</h2><h3>${esc(ay)} <small>SAYI ${esc(no)}</small></h3>${pdfBtn}` + (
          yazilar.length
            ? yazilar.map(renderEntry).join('')
            : '<p>Henüz yazı eklenmedi.</p>'
        );
      }
    }

    if (page === 'yazi') {
      const box = document.querySelector('#yazi-icerik') || document.querySelector('article.reader');
      if (box) {
        const slug = getSlugFromUrl('yayinlar');
        const idx = yazilar.findIndex((y) => y._slug === slug);
        if (idx < 0) {
          document.title = 'Yazı bulunamadı — daire4';
          box.innerHTML = `<a class="line" href="/yayinlar/">Tüm yazılar</a><div><h1>Yazı bulunamadı</h1><p>Aradığın yazı taşınmış veya silinmiş olabilir.</p></div>`;
        } else {
          const post = yazilar[idx];
          const next = yazilar.length > 1 ? yazilar[(idx + 1) % yazilar.length] : null;
          const img = safeImg(post.gorsel);
          const meta = [post.yazar || 'daire4', formatDate(post.tarih)].filter(Boolean).join(' &nbsp; · &nbsp; ');
          const no = String(post.sayi || sayi.sayiNo || '03').trim();

          document.title = `${post.baslik || 'Yazı'} — daire4`;
          box.innerHTML = `
            <a class="line" href="/yayinlar/">Tüm yazılar</a>
            <div>
              <small>${esc(post.kategori || 'Genel')} &nbsp; / &nbsp; Sayı ${esc(no)}</small>
              <h1>${esc(post.baslik || 'Başlıksız')}</h1>
              <span>${meta}</span>
            </div>
            ${img ? `<div class="photo" style="margin:2rem 0"><img src="${esc(img)}" alt="${esc(post.baslik || '')}"></div>` : ''}
            <section>${renderParagraphs(post.icerik || post.ozet || '')}</section>
            ${next ? `<a class="next" href="/yayinlar/${esc(next._slug)}/"><small>Diğer yazı</small><strong>${esc(next.baslik)}</strong></a>` : ''}
          `;
        }
      }
    }

    if (page === 'etkinlikler') {
      const sec = document.querySelector('#etkinlikler');
      if (sec) {
        sec.innerHTML = '<h2>Etkinlikler</h2>' + (
          etkinlikler.length
            ? etkinlikler.map(renderEventSpread).join('')
            : '<p>Henüz etkinlik eklenmedi.</p>'
        );
      }
    }

    if (page === 'etkinlik') {
      const box = document.querySelector('#etkinlik-icerik') || document.querySelector('article.clay');
      if (box) {
        const slug = getSlugFromUrl('etkinlikler');
        const ev = etkinlikler.find((e) => e._slug === slug);
        if (!ev) {
          document.title = 'Etkinlik bulunamadı — daire4';
          box.innerHTML = `<a class="line" href="/etkinlikler/">Tüm etkinlikler</a><h1>Etkinlik bulunamadı</h1>`;
        } else {
          const st = eventStatus(ev);
          const img = safeImg(ev.gorsel) || '/kil.webp';
          const igLink = ev.link || 'https://ig.me/m/daire4collective';
          const btnText = ev.butonMetni || 'Instagram’dan mesaj gönder';

          document.title = `${ev.baslik || 'Etkinlik'} — daire4`;
          box.innerHTML = `
            <a class="line" href="/etkinlikler/">Tüm etkinlikler</a>
            <div class="spread">
              <div>
                <small>${st.label}</small>
                <h1>${esc(ev.baslik || 'Etkinlik')}</h1>
                <dl>
                  ${ev.tarih ? `<dt>Tarih</dt><dd>${esc(formatDate(ev.tarih))}</dd>` : ''}
                  ${ev.yer ? `<dt>Yer</dt><dd>${esc(ev.yer)}</dd>` : ''}
                </dl>
                ${renderParagraphs(ev.icerik || ev.ozet || '')}
                <a class="eventbtn" href="${esc(igLink)}">${esc(btnText)}</a>
              </div>
              <div class="photo"><img src="${esc(img)}" alt="${esc(ev.baslik || 'Etkinlik görseli')}"></div>
            </div>
          `;
        }
      }
    }

    if (typeof window.daire4RefreshMotion === 'function') {
      window.daire4RefreshMotion();
    }
  }

  init();
})();
