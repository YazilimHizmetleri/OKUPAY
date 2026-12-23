/* OKUPAY Yönetici Paneli — Etiket Yazıcı 0.3.5
   Aynı sunucu, aynı uç noktalar, aynı oturum anahtarı ve yazıcı ayarı (eski sürümle uyumlu).
   Fiş: sunucu fişi okunur ve yeni şablonla basılır; okunamazsa sistemin kendi fişi aynen basılır. */
(function () {
  'use strict';
  const API = 'https://dev-api.okupay.com.tr/api';
  const K = { token: 'okupay_customer_token', site: 'okupay_customer_site_name', remember: 'okupay_customer_remember', user: 'okupay_customer_saved_user', pass: 'okupay_customer_saved_pass', printer: 'okupay_printer_name', format: 'okupay_fis_formati' };
  // Güvenlik: eski sürümün açık metin kaydettiği şifre silinir; yalnız kullanıcı adı hatırlanır.
  try { localStorage.removeItem(K.pass); } catch (_) {}

  const FIS = window.OKUPAY_FIS, SABLON = window.OKUPAY_SABLON, AI = window.OKUAI, ARA = null, KUT = window.OKUPAY_ARA;
  // ---- Web: yazdırma tarayıcının yazdırma penceresiyle (yazıcı seçimi veya "PDF olarak kaydet") ----
  // Sunucudan gelen fiş HTML'i betik ve olay özniteliklerinden arındırılır; çerçeve betik çalıştırmaz (sandbox).
  function arindir(html) {
    const d = new DOMParser().parseFromString(String(html || ''), 'text/html');
    d.querySelectorAll('script,iframe,object,embed,link[rel=import],meta[http-equiv]').forEach(n => n.remove());
    d.querySelectorAll('*').forEach(n => [...n.attributes].forEach(at => { if (/^on/i.test(at.name) || /^\s*javascript:/i.test(at.value)) n.removeAttribute(at.name); }));
    return d;
  }
  function tarayicidaYazdir(belgeHtml) {
    return new Promise(res => {
      const fr = document.createElement('iframe');
      fr.setAttribute('sandbox', 'allow-same-origin allow-modals');
      fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
      fr.srcdoc = belgeHtml;
      fr.onload = () => { setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (_) {} setTimeout(() => { fr.remove(); res(true); }, 1500); }, 250); };
      document.body.append(fr);
    });
  }
  if (!window.printerApi) {
    const kuyruk = [];
    window.printerApi = {
      web: true,
      listPrinters: async () => [{ name: 'Tarayıcı yazdırma penceresi (yazıcı veya PDF)', isDefault: true }],
      printHtml: async html => { kuyruk.push(html); return true; },
      flush: async () => {
        if (!kuyruk.length) return;
        const stiller = new Set(), govdeler = [];
        kuyruk.splice(0).forEach(html => { const d = arindir(html); d.querySelectorAll('style').forEach(st => stiller.add(st.textContent)); govdeler.push(d.body ? d.body.innerHTML : ''); });
        const belge = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>OKUPAY fişler</title>${[...stiller].map(t => `<style>${t}</style>`).join('')}<style>.okf-sayfa{break-after:page;page-break-after:always}.okf-sayfa:last-child{break-after:auto;page-break-after:auto}</style></head><body>${govdeler.map(g => `<div class="okf-sayfa">${g}</div>`).join('')}</body></html>`;
        await tarayicidaYazdir(belge);
      }
    };
  }
  const app = document.getElementById('app');

  /* ---------- yardımcılar ---------- */
  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.style.cssText = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(String(c)));
    return el;
  }
  const svg = d => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = d; return s; };
  const IC = {
    gecmis: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    bina: '<path d="M3 21h18M5 21V5l7-3v19M19 21V9l-7-3"/><path d="M9 9h.01M9 13h.01M9 17h.01"/>',
    ai: '<rect x="4" y="7" width="16" height="13" rx="4"/><path d="M12 3v4M9 13h.01M15 13h.01M9.5 16.5c1.5 1 3.5 1 5 0"/>',
    cik: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    yazici: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>'
  };
  const tl = n => isFinite(n) ? n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺' : '—';
  const sayi = (n, d) => isFinite(n) ? n.toLocaleString('tr-TR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }) : '—';
  const tarih = v => { if (!v) return '—'; const d = new Date(v); return isNaN(d) ? String(v) : d.toLocaleDateString('tr-TR'); };
  const trKey = s => String(s || '').toLocaleLowerCase('tr-TR');
  function dogalSira(a, b) {
    const p = s => (String(s || '').match(/\d+|\D+/g) || []).map(x => isNaN(+x) ? trKey(x) : +x);
    const x = p(a), y = p(b);
    for (let i = 0; i < Math.min(x.length, y.length); i++) if (x[i] !== y[i]) return typeof x[i] === 'number' && typeof y[i] === 'number' ? x[i] - y[i] : String(x[i]).localeCompare(String(y[i]), 'tr');
    return x.length - y.length;
  }
  const daireSira = (a, b) => dogalSira(a.block, b.block) || dogalSira(a.no, b.no);
  function toast(msg) { const t = h('div', { class: 'toast', role: 'status' }, msg); document.body.append(t); setTimeout(() => t.remove(), 2600); }
  async function kopyala(metin) { try { await navigator.clipboard.writeText(metin); toast('Panoya kopyalandı'); } catch (_) { toast('Kopyalanamadı'); } }

  /* ---------- API (eski sürümle aynı uç noktalar) ---------- */
  const token = () => sessionStorage.getItem(K.token);
  async function istek(yol, o) {
    o = o || {};
    const url = new URL(API + yol);
    if (o.params) for (const [k, v] of Object.entries(o.params)) url.searchParams.set(k, v);
    const res = await fetch(url, { method: o.method || 'GET', headers: Object.assign({ 'Content-Type': 'application/json' }, token() ? { Authorization: 'Bearer ' + token() } : {}), body: o.body ? JSON.stringify(o.body) : undefined });
    if (res.status === 401 && yol !== '/customer-auth/login') { cikis(true); throw new Error('Oturum süresi doldu.'); }
    if (!res.ok) { let m = ''; try { m = (await res.json()).message; } catch (_) {} const err = new Error(m || ('Sunucu hatası (' + res.status + ')')); err.status = res.status; throw err; }
    return o.text ? res.text() : (await res.json()).data;
  }
  const api = {
    giris: b => istek('/customer-auth/login', { method: 'POST', body: b }),
    site: () => istek('/customer-site/me'),
    binalar: () => istek('/customer-buildings'),
    donemler: id => istek('/customer-invoice-periods/by-building/' + id),
    daireler: id => istek('/customer-invoice-periods/' + id + '/apartments'),
    fis: (aptId, perId) => istek('/customer-invoice-exports/thermal-html', { params: { apartmentId: aptId, invoicePeriodId: perId }, text: true })
  };

  /* ---------- durum ---------- */
  // Web panel (site yöneticisi): fişler yalnız görüntülenir, yazdırma yok
  const GORUNTULE = !!(window.printerApi && window.printerApi.web);
  const S = { site: null, binalar: null, bina: {}, donem: {}, daireler: {}, fisler: {}, sikayetler: [], printers: [], printer: localStorage.getItem(K.printer) || '' };
  const fisKey = (per, apt) => per + ':' + apt;
  async function fisAl(per, apt, taze) {
    const k = fisKey(per, apt);
    if (!taze && S.fisler[k]) return S.fisler[k];
    const html = await api.fis(apt, per);
    const r = FIS.oku(html);
    S.fisler[k] = { html, r };
    return S.fisler[k];
  }
  const formatYeni = () => (localStorage.getItem(K.format) || 'yeni') === 'yeni';
  // Basılacak HTML: yeni şablon yalnızca fiş doğrulandıysa; aksi hâlde sistemin fişi aynen
  function basilacak(f, yontem) {
    if (formatYeni() && f.r.dogrulandi) return { html: SABLON.render(f.r, { uyari: !!yontem }), yeni: true };
    return { html: f.html, yeni: false };
  }

  /* ---------- yönlendirme ---------- */
  const rota = () => (location.hash || '#/').slice(1);
  window.addEventListener('hashchange', ciz);
  function git(r) { location.hash = r; }
  function cikis(sessiz) {
    sessionStorage.removeItem(K.token); sessionStorage.removeItem(K.site);
    Object.assign(S, { site: null, binalar: null, bina: {}, donem: {}, daireler: {}, fisler: {} });
    if (!sessiz) toast('Çıkış yapıldı');
    git('/giris');
  }

  function ciz() {
    const r = rota();
    if (!token() && r !== '/giris') return git('/giris');
    if (token() && r === '/giris') return git('/');
    app.replaceChildren();
    if (r === '/giris') return app.append(girisEkrani());
    let m;
    if ((m = r.match(/^\/bina\/(\d+)$/))) return kabuk('bina', donemlerEkrani(+m[1]));
    if ((m = r.match(/^\/donem\/(\d+)(?:\/(\w+))?$/))) return kabuk('bina', donemEkrani(+m[1], m[2] || 'yazdir'));
    if (r === '/okuai') return kabuk('okuai', okuaiEkrani('analiz'));
    if (r === '/okuai/sor') return kabuk('okuai', okuaiEkrani('sor'));
    if (r === '/gecmis') return kabuk('gecmis', gecmisEkrani());
    return kabuk('bina', binalarEkrani());
  }

  /* ---------- kabuk ---------- */
  const crumbEl = h('div', { class: 'crumb' });
  function crumb(parcalar) { crumbEl.replaceChildren(...parcalar.flatMap((p, i) => [i ? h('span', { 'aria-hidden': 'true' }, '›') : null, p.href ? h('a', { href: '#' + p.href }, p.ad) : h('b', null, p.ad)]).filter(Boolean)); }
  function kabuk(aktif, icerik) {
    const kim = h('div', { class: 'who' }, h('b', null, (S.site && S.site.name) || sessionStorage.getItem(K.site) || 'Site'), h('span', null, (S.site && S.site.userName) || 'Yönetici'));
    app.append(h('div', { class: 'shell' },
      h('nav', { class: 'side', 'aria-label': 'Ana menü' },
        h('div', { class: 'brand' }, h('img', { src: './logo.svg', alt: '' }), 'OKUPAY'),
        h('div', { class: 'side__sec' }, 'Yönetim'),
        h('a', { class: 'nav' + (aktif === 'bina' ? ' on' : ''), href: '#/' }, svg(IC.bina), 'Binalar ve dönemler'),
        h('a', { class: 'nav' + (aktif === 'gecmis' ? ' on' : ''), href: '#/gecmis' }, svg(IC.gecmis), 'Geçmiş dönemler'),
        h('a', { class: 'nav' + (aktif === 'okuai' ? ' on' : ''), href: '#/okuai' }, svg(IC.ai), 'OKUAI asistan'),
        h('div', { class: 'side__foot' }, (window.printerApi && window.printerApi.web ? 'Yönetici Paneli · Web' : 'Yönetici Paneli 0.4.6'), h('br'), 'Müşteri Hizmetleri', h('br'), '0850 242 04 61')),
      h('div', { class: 'main' },
        h('header', { class: 'top' }, crumbEl, h('div', { class: 'top__right' }, kim, h('button', { class: 'btn btn--sm', onclick: () => cikis() }, svg(IC.cik), 'Çıkış'))),
        h('main', { class: 'content' }, icerik))));
    if (!S.site) api.site().then(s => { S.site = s; kim.querySelector('b').textContent = s.name || ''; kim.querySelector('span').textContent = s.userName || 'Yönetici'; }).catch(() => {});
  }

  /* ---------- giriş ---------- */
  function girisEkrani() {
    const hatirla = localStorage.getItem(K.remember) === 'true';
    const ku = h('input', { class: 'input', id: 'ku', autocomplete: 'username', value: hatirla ? (localStorage.getItem(K.user) || '') : '' });
    const sf = h('input', { class: 'input', id: 'sf', type: 'password', autocomplete: 'current-password' });
    const cb = h('input', { type: 'checkbox', id: 'cb', checked: hatirla });
    const hata = h('div', { role: 'alert' });
    const btn = h('button', { class: 'btn btn--p btn--lg', type: 'submit' }, 'Giriş yap');
    const form = h('form', { class: 'login__panel', onsubmit: async ev => {
      ev.preventDefault(); hata.replaceChildren(); btn.disabled = true; btn.textContent = 'Giriş yapılıyor…';
      try {
        const d = await api.giris({ userName: ku.value.trim(), password: sf.value });
        sessionStorage.setItem(K.token, d.accessToken); sessionStorage.setItem(K.site, d.siteName || '');
        if (cb.checked) { localStorage.setItem(K.remember, 'true'); localStorage.setItem(K.user, ku.value.trim()); } else { localStorage.removeItem(K.remember); localStorage.removeItem(K.user); }
        git('/');
      } catch (e) { hata.replaceChildren(h('div', { class: 'note note--err' }, e.message && e.status ? e.message : 'Giriş başarısız. Bilgilerinizi ve internet bağlantınızı kontrol edin.')); }
      finally { btn.disabled = false; btn.textContent = 'Giriş yap'; }
    } },
      h('img', { src: './okupay.png', alt: 'OKUPAY', style: 'height:44px;width:auto;align-self:flex-start' }),
      h('div', null, h('h2', { style: 'margin:0 0 4px' }, 'Yönetici girişi'), h('p', { class: 'muted', style: 'margin:0' }, 'Site hesabınızla giriş yapın.')),
      h('div', { class: 'field' }, h('label', { for: 'ku' }, 'Kullanıcı adı'), ku),
      h('div', { class: 'field' }, h('label', { for: 'sf' }, 'Şifre'), sf),
      h('label', { class: 'check', for: 'cb' }, cb, 'Kullanıcı adımı hatırla'),
      hata, btn);
    setTimeout(() => (ku.value ? sf : ku).focus(), 0);
    return h('div', { class: 'login' },
      h('section', { class: 'login__side' },
        h('div', null, h('p', { class: 'eyebrow', style: 'color:#fdba74' }, 'OKUPAY Yönetici Paneli'), h('h1', null, 'Paylaşım bildirimlerini tek ekrandan yönetin'),
          h('p', null, 'Binalarınızı ve dönemlerinizi görün, daire fişlerini 80 mm termal yazıcıdan basın, dönemi OKUAI ile inceleyin.'),
          h('ul', { class: 'login__list' }, h('li', null, 'Dönem özeti: toplam tutar, tüketim ve dikkat isteyen daireler'), h('li', null, 'Yeni fiş formatı; sistemden gelen değerler aynen korunur'), h('li', null, 'OKUAI: daire faturasını açıklayan metin ve soru-cevap'))),
        h('p', { style: 'font-size:13px;color:#94a3b8' }, 'Müşteri Hizmetleri 0850 242 04 61 · ', h('a', { href: '../', style: 'color:#cbd5e1' }, 'Sakin kılavuzu'))),
      form);
  }

  /* ---------- binalar ---------- */
  function binalarEkrani() {
    crumb([{ ad: 'Binalar' }]);
    const govde = h('div', { class: 'wrap' }, h('p', { class: 'muted' }, 'Yükleniyor…'));
    (async () => {
      try {
        if (!S.binalar) S.binalar = await api.binalar();
        const B = S.binalar;
        const ara = h('input', { class: 'input', type: 'search', placeholder: 'Bina adı, adres veya şehir ara', 'aria-label': 'Bina ara', style: 'width:320px' });
        const liste = h('div', { class: 'grid' });
        const doldur = () => {
          const q = trKey(ara.value).split(/\s+/).filter(Boolean);
          const g = B.filter(b => { const s = trKey([b.name, b.address, b.city, b.region].join(' ')); return q.every(w => s.includes(w)); });
          liste.replaceChildren(...(g.length ? g.map(b => h('button', { class: 'bcard', type: 'button', onclick: () => { S.bina[b.id] = b; git('/bina/' + b.id); } },
            h('div', { style: 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start' }, h('h3', null, b.name || ('Bina #' + b.id)), b.lastPeriodName ? h('span', { class: 'chip chip--acc' }, b.lastPeriodName) : null),
            h('p', null, [b.address, [b.city, b.region].filter(Boolean).join(' / ')].filter(Boolean).join(' · ') || '—'),
            h('div', { class: 'bcard__stats' }, h('span', null, h('b', null, sayi(b.apartmentCount)), ' daire'), b.floorCount != null ? h('span', null, h('b', null, sayi(b.floorCount)), ' kat') : null, b.floorApartmentCount != null ? h('span', null, h('b', null, sayi(b.floorApartmentCount)), ' daire/kat') : null))) : [h('div', { class: 'empty' }, 'Aramaya uygun bina yok.')]));
        };
        ara.addEventListener('input', doldur); doldur();
        const toplamDaire = B.reduce((a, b) => a + (+b.apartmentCount || 0), 0);
        govde.replaceChildren(
          h('div', { class: 'head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Hoş geldiniz'), h('h1', null, (S.site && S.site.name) || sessionStorage.getItem(K.site) || 'Siteniz'), h('p', { class: 'sub' }, S.site ? [S.site.city, S.site.region].filter(Boolean).join(' / ') : '')), h('div', { class: 'head__act' }, ara)),
          h('div', { class: 'kpis' },
            h('div', { class: 'kpi' }, h('span', null, 'Bina'), h('b', null, sayi(B.length))),
            h('div', { class: 'kpi' }, h('span', null, 'Toplam daire'), h('b', null, sayi(toplamDaire))),
            h('div', { class: 'kpi' }, h('span', null, 'Fiş formatı'), h('b', { style: 'font-size:18px' }, formatYeni() ? 'Yeni (80 mm)' : 'Sistem formatı'), h('small', null, 'Dönem ekranından değiştirilir')),
            GORUNTULE ? null : h('div', { class: 'kpi' }, h('span', null, 'Yazıcı'), h('b', { style: 'font-size:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap' }, S.printer || 'Seçilmedi'), h('small', null, 'Yazdırma ekranından seçilir'))),
          liste);
      } catch (e) { govde.replaceChildren(h('div', { class: 'note note--err' }, 'Binalar yüklenemedi. ' + e.message)); }
    })();
    return govde;
  }

  /* ---------- dönemler ---------- */
  function donemlerEkrani(bid) {
    const ad = (S.bina[bid] && S.bina[bid].name) || ('Bina #' + bid);
    crumb([{ ad: 'Binalar', href: '/' }, { ad }]);
    const govde = h('div', { class: 'wrap' }, h('p', { class: 'muted' }, 'Yükleniyor…'));
    (async () => {
      try {
        const P = (await api.donemler(bid)).slice().sort((a, b) => a.createdAt && b.createdAt ? new Date(b.createdAt) - new Date(a.createdAt) : b.id - a.id);
        const onayli = P.filter(p => p.isAccepted).length;
        govde.replaceChildren(
          h('div', { class: 'head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Fatura dönemleri'), h('h1', null, ad), h('p', { class: 'sub' }, `${P.length} dönem · ${onayli} onaylı · ${P.length - onayli} bekliyor`))),
          h('div', { class: 'card' }, P.length ? h('div', { class: 'tbl-wrap', style: 'max-height:none' }, h('table', null,
            h('thead', null, h('tr', null, h('th', null, 'Dönem'), h('th', null, 'Fatura tarihi'), h('th', null, 'Son ödeme'), h('th', null, 'Durum'), h('th', null, 'Oluşturulma'), h('th', null, ''))),
            h('tbody', null, P.map(p => h('tr', { class: 'row' },
              h('td', null, h('b', null, p.name || ('Dönem #' + p.id))), h('td', null, tarih(p.invoiceDate)), h('td', null, tarih(p.lastPayDate)),
              h('td', null, h('span', { class: 'chip ' + (p.isAccepted ? 'chip--ok' : 'chip--warn') }, p.isAccepted ? 'Onaylı' : 'Bekliyor')), h('td', null, tarih(p.createdAt)),
              h('td', { class: 'n' }, h('button', { class: 'btn btn--sm', onclick: () => { S.donem[p.id] = Object.assign({}, p, { binaAd: ad, binaId: bid }); git('/donem/' + p.id + '/analiz'); } }, 'Analiz'), ' ', h('button', { class: 'btn btn--sm btn--p', onclick: () => { S.donem[p.id] = Object.assign({}, p, { binaAd: ad, binaId: bid }); git('/donem/' + p.id); } }, GORUNTULE ? null : svg(IC.yazici), GORUNTULE ? 'Fişler' : 'Yazdır'))))))) : h('div', { class: 'empty' }, 'Bu binada dönem yok.')));
      } catch (e) { govde.replaceChildren(h('div', { class: 'note note--err' }, 'Dönemler yüklenemedi. ' + e.message)); }
    })();
    return govde;
  }

  /* ---------- dönem çalışma alanı ---------- */
  function donemEkrani(pid, sekme) {
    const D = S.donem[pid] || { id: pid, name: 'Dönem #' + pid, binaAd: '' };
    crumb([{ ad: 'Binalar', href: '/' }, D.binaId ? { ad: D.binaAd, href: '/bina/' + D.binaId } : null, { ad: D.name || ('Dönem #' + pid) }].filter(Boolean));
    const govde = h('div', { class: 'wrap' });
    const sekmeBtn = (id, ad) => h('button', { class: sekme === id ? 'on' : '', 'aria-current': sekme === id ? 'page' : null, onclick: () => git('/donem/' + pid + (id === 'yazdir' ? '' : '/' + id)) }, ad);
    govde.append(
      h('div', { class: 'head' }, h('div', null, h('p', { class: 'eyebrow' }, D.binaAd || 'Dönem'), h('h1', null, D.name || ('Dönem #' + pid)),
        h('p', { class: 'sub' }, [D.invoiceDate ? 'Fatura ' + tarih(D.invoiceDate) : '', D.lastPayDate ? 'Son ödeme ' + tarih(D.lastPayDate) : ''].filter(Boolean).join(' · '))),
        h('div', { class: 'head__act' }, D.isAccepted != null ? h('span', { class: 'chip ' + (D.isAccepted ? 'chip--ok' : 'chip--warn') }, D.isAccepted ? 'Onaylı dönem' : 'Onay bekliyor') : null)),
      h('div', { class: 'tabs', role: 'navigation', 'aria-label': 'Dönem sekmeleri' }, sekmeBtn('yazdir', GORUNTULE ? 'Fişler' : 'Fiş yazdırma'), sekmeBtn('analiz', 'Dönem analizi · OKUAI')));
    const alan = h('div', null, h('p', { class: 'muted' }, 'Daireler yükleniyor…'));
    govde.append(alan);
    (async () => {
      try {
        if (!S.daireler[pid]) S.daireler[pid] = (await api.daireler(pid)).slice().sort(daireSira);
        alan.replaceChildren(sekme === 'analiz' ? analizAlani(pid, D) : yazdirAlani(pid, D));
      } catch (e) { alan.replaceChildren(h('div', { class: 'note note--err' }, 'Daireler yüklenemedi. ' + e.message)); }
    })();
    return govde;
  }

  /* ---------- yazdırma ---------- */
  function yazdirAlani(pid, D) {
    const A = S.daireler[pid];
    const secili = new Set(A.map(a => a.id));
    const yontem = new Map();   // daire id → true: fişe "Sayaç bilgisi · önemli" uyarısı basılır
    let durdur = false, calisiyor = false;
    const ara = h('input', { class: 'input', type: 'search', placeholder: 'Blok, daire no veya ad soyad ara', 'aria-label': 'Daire ara' });
    const yaziciSec = h('select', { class: 'input', 'aria-label': 'Yazıcı' });
    const tumu = h('input', { type: 'checkbox', 'aria-label': 'Görünenlerin hepsini seç' });
    const sayac = h('span', { class: 'muted' });
    const onizleBtn = h('button', { class: GORUNTULE ? 'btn btn--p' : 'btn' }, GORUNTULE ? 'Seçilenleri görüntüle' : 'Önizle');
    const yazBtn = h('button', { class: 'btn btn--p' }, svg(IC.yazici), 'Yazdır');
    const durBtn = h('button', { class: 'btn', style: 'display:none' }, 'Durdur');
    const ilerleme = h('i', { style: 'width:0%' });
    const ilerSatir = h('div', { style: 'display:none;align-items:center;gap:12px;padding:12px 16px;border-bottom:1px solid var(--line)' }, h('div', { class: 'progress' }, ilerleme), sayac.cloneNode());
    const bilgi = h('div');
    const tbody = h('tbody');
    const fmtSeg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Fiş formatı' });
    const fmtCiz = () => fmtSeg.replaceChildren(
      h('button', { class: formatYeni() ? 'on' : '', 'aria-pressed': String(formatYeni()), onclick: () => { localStorage.setItem(K.format, 'yeni'); fmtCiz(); } }, 'Yeni format'),
      h('button', { class: !formatYeni() ? 'on' : '', 'aria-pressed': String(!formatYeni()), onclick: () => { localStorage.setItem(K.format, 'sistem'); fmtCiz(); } }, 'Sistem formatı'));
    fmtCiz();

    const gorunen = () => { const q = trKey(ara.value).split(/\s+/).filter(Boolean); return A.filter(a => { const s = trKey(`${a.block} ${a.no} ${a.fullName}`); return q.every(w => s.includes(w)); }); };
    const hedef = () => A.filter(a => secili.has(a.id) && (!ara.value.trim() || gorunen().includes(a)));
    function tabloCiz() {
      const g = gorunen();
      tumu.checked = g.length > 0 && g.every(a => secili.has(a.id));
      tbody.replaceChildren(...(g.length ? g.map(a => {
        const cb = h('input', { type: 'checkbox', checked: secili.has(a.id), 'aria-label': `${a.block} / ${a.no} seç`, onchange: e => { e.target.checked ? secili.add(a.id) : secili.delete(a.id); durumCiz(); tr.className = 'row' + (secili.has(a.id) ? ' sel' : ''); } });
        const em = h('input', { type: 'checkbox', checked: yontem.has(a.id), 'aria-label': `${a.block} / ${a.no} sayaç uyarısı`, onchange: e => { e.target.checked ? yontem.set(a.id, true) : yontem.delete(a.id); tabloCiz(); } });
        const f = S.fisler[fisKey(pid, a.id)];
        const tr = h('tr', { class: 'row' + (secili.has(a.id) ? ' sel' : '') },
          h('td', { style: 'width:36px' }, cb), h('td', null, h('b', null, `${a.block || ''} / ${a.no || ''}`)), h('td', { class: 'name' }, a.fullName || ''),
          h('td', null, f ? h('span', { class: 'chip ' + (f.r.dogrulandi ? 'chip--ok' : 'chip--warn') }, f.r.dogrulandi ? 'Yeni formata uygun' : (GORUNTULE ? 'Sistem formatı' : 'Sistem formatı basılır')) : h('span', { class: 'muted' }, '—'), f && f.r.dogrulandi && SABLON.asgariNot && SABLON.asgariNot(f.r) && !yontem.has(a.id) ? h('span', { class: 'chip', style: 'margin-left:6px', title: 'Isınma tüketimi 0; fişe sayaç uyarısı otomatik basılır' }, 'Otomatik uyarı') : null),
          GORUNTULE ? null : h('td', { title: 'Sayacı okunamayan / emsal uygulanan dairenin fişine "Sayaç bilgisi · önemli" uyarısı basar' }, h('label', { class: 'check' }, em, 'Sayaç uyarısı')),
          h('td', { class: 'n' }, h('button', { class: 'btn btn--sm', onclick: () => onizle([a]) }, GORUNTULE ? 'Görüntüle' : 'Önizle')));
        return tr;
      }) : [h('tr', null, h('td', { colspan: 6, class: 'empty' }, 'Aramaya uygun daire yok.'))]));
      durumCiz();
    }
    function durumCiz() { const n = hedef().length; yazBtn.lastChild.textContent = `Yazdır (${n})`; if (GORUNTULE) onizleBtn.textContent = `Seçilenleri görüntüle (${n})`; yazBtn.disabled = onizleBtn.disabled = !n || calisiyor; sayac.textContent = `${n} / ${A.length} daire seçili`; }
    tumu.addEventListener('change', () => { gorunen().forEach(a => tumu.checked ? secili.add(a.id) : secili.delete(a.id)); tabloCiz(); });
    ara.addEventListener('input', tabloCiz);
    yaziciSec.addEventListener('change', () => { S.printer = yaziciSec.value; localStorage.setItem(K.printer, S.printer); });
    (async () => {
      try { S.printers = window.printerApi ? await window.printerApi.listPrinters() : []; } catch (_) { S.printers = []; }
      const kayitli = S.printers.find(p => p.name === S.printer);
      if (!kayitli && S.printers.length) S.printer = (S.printers.find(p => p.isDefault) || S.printers[0]).name;
      yaziciSec.replaceChildren(...(S.printers.length ? S.printers.map(p => h('option', { value: p.name, selected: p.name === S.printer }, p.name + (p.isDefault ? ' (varsayılan)' : ''))) : [h('option', { value: S.printer }, S.printer || 'Yazıcı bulunamadı')]));
    })();

    async function yazdir(liste) {
      if (GORUNTULE) return;
      if (!window.printerApi) { bilgi.replaceChildren(h('div', { class: 'note note--err' }, 'Yazdırma yalnız masaüstü uygulamasında çalışır.')); return; }
      localStorage.setItem(K.printer, S.printer || '');
      calisiyor = true; durdur = false; durumCiz(); durBtn.style.display = ''; ilerSatir.style.display = 'flex';
      const hatali = []; let tamam = 0, sistem = 0;
      for (let i = 0; i < liste.length; i++) {
        if (durdur) break;
        const a = liste[i];
        ilerSatir.lastChild.textContent = `Yazdırılıyor ${i + 1} / ${liste.length} · ${a.block} / ${a.no}`;
        ilerleme.style.width = Math.round(i / liste.length * 100) + '%';
        try {
          const f = await fisAl(pid, a.id, true);
          const b = basilacak(f, yontem.get(a.id));
          if (!b.yeni) sistem++;
          const ok = await window.printerApi.printHtml(b.html, S.printer);
          if (!ok) throw new Error('Yazıcı işi kabul etmedi');
          tamam++;
          if (!window.printerApi.web) await new Promise(r => setTimeout(r, 300));
        } catch (e) { hatali.push({ a, m: e.message }); }
      }
      if (window.printerApi.flush) { ilerSatir.lastChild.textContent = 'Yazdırma penceresi açılıyor…'; try { await window.printerApi.flush(); } catch (_) {} }
      ilerleme.style.width = '100%'; ilerSatir.lastChild.textContent = durdur ? 'Durduruldu' : 'Tamamlandı';
      calisiyor = false; durBtn.style.display = 'none'; durumCiz(); tabloCiz();
      const notlar = [h('div', { class: 'note ' + (hatali.length ? 'note--warn' : 'note--ok') }, `${tamam} fiş ${window.printerApi.web ? 'yazdırma penceresine gönderildi' : 'yazdırıldı'}${durdur ? ' (durduruldu)' : ''}${hatali.length ? `, ${hatali.length} fiş yazdırılamadı` : ''}.${sistem ? ` ${sistem} fiş okunamadığı için sistem formatında basıldı.` : ''}`)];
      if (hatali.length) notlar.push(h('div', { class: 'note note--err', style: 'margin-top:8px' }, 'Yazdırılamayanlar: ', hatali.map(x => `${x.a.block}/${x.a.no} (${x.m})`).join(', '), ' ', h('button', { class: 'btn btn--sm', onclick: () => yazdir(hatali.map(x => x.a)) }, 'Tekrar dene')));
      bilgi.replaceChildren(...notlar);
    }
    durBtn.addEventListener('click', () => { durdur = true; durBtn.disabled = true; setTimeout(() => durBtn.disabled = false, 800); });
    yazBtn.addEventListener('click', () => { const l = hedef(); if (l.length > 1 && !confirm(window.printerApi.web ? `${l.length} fiş tek belge olarak yazdırma penceresinde açılacak (yazıcı veya PDF). Devam edilsin mi?` : `${l.length} fiş ${S.printer || 'seçili yazıcıya'} gönderilecek. Devam edilsin mi?`)) return; yazdir(l); });
    onizleBtn.addEventListener('click', () => onizle(hedef()));

    function onizle(liste) {
      if (!liste.length) return;
      let i = 0;
      const frame = h('iframe', { title: 'Termal fiş önizleme', sandbox: 'allow-same-origin' });
      const baslik = h('h2'), alt = h('p', { class: 'muted', style: 'margin:2px 0 0' }), uyari = h('div');
      const sira = h('span', { class: 'muted' });
      const onc = h('button', { class: 'btn btn--sm' }, '‹ Önceki'), snr = h('button', { class: 'btn btn--sm' }, 'Sonraki ›');
      const yaz1 = h('button', { class: 'btn btn--p' }, 'Bunu yazdır');
      const yazHep = h('button', { class: 'btn btn--d' }, `Tümünü yazdır (${liste.length})`);
      frame.addEventListener('load', () => { const d = frame.contentDocument; if (d && d.body) frame.style.height = Math.max(d.body.scrollHeight + 8, 120) + 'px'; });
      async function goster() {
        const a = liste[i];
        baslik.textContent = `${a.block} / ${a.no}`; alt.textContent = a.fullName || ''; sira.textContent = `${i + 1} / ${liste.length}`;
        onc.disabled = i === 0; snr.disabled = i >= liste.length - 1; uyari.replaceChildren();
        frame.srcdoc = '<p style="font:14px sans-serif;padding:16px">Yükleniyor…</p>';
        try {
          const f = await fisAl(pid, a.id, true);
          const b = basilacak(f, yontem.get(a.id));
          frame.srcdoc = b.html;
          if (formatYeni() && b.yeni && f.r.duzeltme) uyari.append(h('div', { class: 'note' }, f.r.duzeltme));
          if (formatYeni() && !b.yeni) uyari.append(h('div', { class: 'note note--warn' }, (GORUNTULE ? 'Bu fiş yeni formatta okunamadı; sistemin kendi fişi gösteriliyor. Eksik: ' : 'Bu fiş yeni formatta okunamadı; sistemin kendi fişi basılacak. Eksik: ') + (f.r.eksik.join(', ') || 'toplam tutmadı')));
        } catch (e) { frame.srcdoc = ''; uyari.append(h('div', { class: 'note note--err' }, 'Önizleme yüklenemedi. ' + e.message)); }
      }
      onc.addEventListener('click', () => { if (i > 0) { i--; goster(); } });
      snr.addEventListener('click', () => { if (i < liste.length - 1) { i++; goster(); } });
      const kapat = () => { ov.remove(); document.removeEventListener('keydown', esc); tabloCiz(); };
      const esc = e => { if (e.key === 'Escape') kapat(); };
      yaz1.addEventListener('click', () => { kapat(); yazdir([liste[i]]); });
      yazHep.addEventListener('click', () => { kapat(); yazdir(liste); });
      const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) kapat(); } },
        h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Fiş önizleme' },
          h('div', { class: 'dialog__h' }, h('div', { style: 'flex:1' }, h('p', { class: 'eyebrow' }, GORUNTULE ? 'Fiş görüntüleme' : 'Fiş önizleme · 80 mm'), baslik, alt), h('button', { class: 'btn btn--ghost btn--sm', 'aria-label': 'Kapat', onclick: kapat }, '✕')),
          h('div', { style: 'padding:0 20px' }, uyari),
          h('div', { class: 'dialog__b' }, h('div', { class: 'paper' }, frame)),
          h('div', { class: 'dialog__f' }, liste.length > 1 ? [onc, sira, snr] : null, h('span', { style: 'flex:1' }), h('button', { class: 'btn', onclick: kapat }, 'Kapat'), GORUNTULE ? null : yaz1, liste.length > 1 && !GORUNTULE ? yazHep : null)));
      document.body.append(ov); document.addEventListener('keydown', esc);
      goster();
    }

    tabloCiz();
    return h('div', { class: 'card' },
      h('div', { class: 'tbar' }, ara, h('label', { class: 'check' }, tumu, 'Görünenleri seç'), sayac, h('span', { style: 'flex:1' }), fmtSeg, GORUNTULE ? null : h('label', { class: 'check' }, 'Yazıcı ', yaziciSec)),
      GORUNTULE ? null : h('div', { class: 'tbar' }, h('button', { class: 'btn btn--sm', onclick: () => { const l = hedef(); l.forEach(a => yontem.set(a.id, true)); tabloCiz(); toast(`${l.length} daireye sayaç uyarısı eklendi`); } }, 'Seçili dairelere sayaç uyarısı ekle'), h('button', { class: 'btn btn--sm', onclick: () => { const l = hedef(); l.forEach(a => yontem.delete(a.id)); tabloCiz(); toast(`${l.length} daireden kaldırıldı`); } }, 'Kaldır'), h('span', { class: 'muted', style: 'font-size:12px' }, 'Sayacı okunamayan veya emsal uygulanan dairelere işaretleyin. Tüketimi 0 olan dairelere uyarı otomatik basılır.')),
      h('div', { class: 'tbar' }, h('span', { class: 'muted', style: 'font-size:13px' }, GORUNTULE ? 'Fişler yalnızca görüntülenir. Yeni formatta değerler sistem fişinden aynen alınır; okunamayan fiş sistemin kendi formatında gösterilir.' : 'Yeni formatta değerler sistem fişinden aynen alınır; fiş okunamazsa sistemin kendi fişi basılır.'), h('span', { style: 'flex:1' }), GORUNTULE ? null : durBtn, onizleBtn, GORUNTULE ? null : yazBtn),
      ilerSatir, bilgi.childNodes.length ? bilgi : h('div', { style: 'padding:0 16px' }, bilgi),
      h('div', { class: 'tbl-wrap' }, h('table', null, h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Blok / daire'), h('th', null, 'Ad soyad'), h('th', null, 'Fiş'), GORUNTULE ? null : h('th', null, 'Fiş notu'), h('th', null, ''))), tbody)));
  }

  /* ---------- dönem analizi + OKUAI ---------- */
  function analizAlani(pid, D) {
    const A = S.daireler[pid];
    const kutu = h('div', { style: 'display:flex;flex-direction:column;gap:18px' });
    const okunan = () => A.filter(a => S.fisler[fisKey(pid, a.id)]);
    let sirala = { k: 'daire', y: 1 };
    let filtre = 'hepsi';

    async function hepsiniOku(btn, bar, yazi) {
      btn.disabled = true;
      for (let i = 0; i < A.length; i++) {
        yazi.textContent = `Fişler okunuyor ${i + 1} / ${A.length}`;
        bar.style.width = Math.round(i / A.length * 100) + '%';
        try { await fisAl(pid, A[i].id); } catch (_) { S.fisler[fisKey(pid, A[i].id)] = { html: '', r: { dogrulandi: false, eksik: ['indirilemedi'], t: {} } }; }
      }
      bar.style.width = '100%'; ciz2();
    }
    function itemler() { return okunan().filter(a => S.fisler[fisKey(pid, a.id)].r.dogrulandi).map(a => FIS.kalem(a, S.fisler[fisKey(pid, a.id)].r)); }

    function ciz2() {
      const O = okunan();
      if (O.length < A.length) {
        const bar = h('i', { style: 'width:0%' }), yazi = h('span', { class: 'muted' }, `${O.length} / ${A.length} fiş okundu`);
        const btn = h('button', { class: 'btn btn--p', onclick: () => hepsiniOku(btn, bar, yazi) }, 'Dönemin fişlerini oku ve analiz et');
        kutu.replaceChildren(h('div', { class: 'card card__b', style: 'display:flex;flex-direction:column;gap:12px' },
          h('h2', { style: 'margin:0;font-size:16px' }, 'Dönem analizi'),
          h('p', { class: 'muted', style: 'margin:0' }, `Analiz için ${A.length} dairenin fişi sistemden okunur. Hiçbir değer değiştirilmez; yalnızca karşılaştırma ve OKUAI açıklaması için kullanılır.`),
          h('div', { style: 'display:flex;gap:12px;align-items:center' }, btn, h('div', { class: 'progress' }, bar), yazi)));
        return;
      }
      const items = itemler();
      const sat = O.map(a => ({ a, r: S.fisler[fisKey(pid, a.id)].r }));
      const top = (f) => sat.filter(x => x.r.dogrulandi).reduce((s, x) => s + (isFinite(f(x.r)) ? f(x.r) : 0), 0);
      const toplamTl = top(r => r.odenecek), toplamKwh = top(r => r.isinmaKwh), toplamM2 = top(r => r.m2);
      const ortKwhM2 = toplamM2 > 0 ? toplamKwh / toplamM2 : NaN;
      const kwhM2s = sat.filter(x => x.r.dogrulandi && isFinite(x.r.kwhM2)).map(x => x.r.kwhM2).sort((a, b) => a - b);
      const medyan = kwhM2s.length ? kwhM2s[Math.floor(kwhM2s.length / 2)] : NaN;
      const isaret = x => {
        if (!x.r.dogrulandi) return { k: 'err', t: 'Fiş okunamadı' };
        if (!(x.r.isinmaKwh > 0)) return { k: 'warn', t: 'Isınma tüketimi 0' };
        if (isFinite(medyan) && x.r.kwhM2 > medyan * 3) return { k: 'err', t: 'Çok yüksek (3×)' };
        if (isFinite(medyan) && x.r.kwhM2 > medyan * 1.5) return { k: 'warn', t: 'Ortalamanın üstünde' };
        return null;
      };
      sat.forEach(x => { x.i = isaret(x); });
      const dikkat = sat.filter(x => x.i).length;
      const kolon = [
        ['daire', 'Blok / daire', x => `${x.a.block}/${x.a.no}`, null], ['ad', 'Ad soyad', x => x.a.fullName || '', null],
        ['m2', 'm²', x => x.r.m2, n => sayi(n)], ['kwh', 'Isınma kWh', x => x.r.isinmaKwh, n => sayi(n, 2)], ['kwhm2', 'kWh/m²', x => x.r.kwhM2, n => sayi(n, 1)],
        ['isinma', 'Isınma ₺', x => x.r.isinmaTl, tl], ['ortak', 'Ortak ₺', x => x.r.ortakTl, tl], ['su', 'Su m³ (sıcak/soğuk)', x => (x.r.sicakM3 || 0) + (x.r.sogukM3 || 0), (n, x) => `${sayi(x.r.sicakM3, 2)} / ${sayi(x.r.sogukM3, 2)}`],
        ['toplam', 'Ödenecek', x => x.r.odenecek, tl]];
      let goster = sat.filter(x => filtre === 'hepsi' || (filtre === 'dikkat' && x.i));
      const kol = kolon.find(c => c[0] === sirala.k);
      goster.sort((p, q) => { const a = kol[2](p), b = kol[2](q); return (typeof a === 'number' && typeof b === 'number' ? (isFinite(a) ? a : -1) - (isFinite(b) ? b : -1) : (sirala.k === 'daire' ? daireSira(p.a, q.a) : String(a).localeCompare(String(b), 'tr'))) * sirala.y; });
      const th = c => h('th', { class: ['ad', 'daire'].includes(c[0]) ? '' : 'n', 'aria-sort': sirala.k === c[0] ? (sirala.y > 0 ? 'ascending' : 'descending') : null }, h('button', { onclick: () => { sirala = { k: c[0], y: sirala.k === c[0] ? -sirala.y : (['ad', 'daire'].includes(c[0]) ? 1 : -1) }; ciz2(); } }, c[1] + (sirala.k === c[0] ? (sirala.y > 0 ? ' ▲' : ' ▼') : '')));
      const csv = () => {
        const satirlar = [kolon.map(c => c[1]).concat('Uyarı')].concat(goster.map(x => kolon.map(c => { const v = c[2](x); return c[0] === 'su' ? `${x.r.sicakM3 || 0} / ${x.r.sogukM3 || 0}` : (typeof v === 'number' ? (isFinite(v) ? String(v).replace('.', ',') : '') : v); }).concat(x.i ? x.i.t : '')));
        const metin = '\ufeff' + satirlar.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\r\n');
        const a = h('a', { href: URL.createObjectURL(new Blob([metin], { type: 'text/csv;charset=utf-8' })), download: `${(D.binaAd || 'bina').replace(/[^\wçğıöşüÇĞİÖŞÜ -]/g, '')} - ${(D.name || 'donem').replace(/[^\wçğıöşüÇĞİÖŞÜ -]/g, '')}.csv` });
        document.body.append(a); a.click(); a.remove();
      };
      kutu.replaceChildren(
        h('div', { class: 'kpis' },
          h('div', { class: 'kpi' }, h('span', null, 'Dönem toplamı'), h('b', null, tl(toplamTl)), h('small', null, `${sat.filter(x => x.r.dogrulandi).length} dairenin fişinden`)),
          h('div', { class: 'kpi' }, h('span', null, 'Isınma tüketimi'), h('b', null, sayi(toplamKwh) + ' kWh'), h('small', null, isFinite(ortKwhM2) ? `Ortalama ${sayi(ortKwhM2, 1)} kWh/m²` : '')),
          h('div', { class: 'kpi' }, h('span', null, 'Dikkat isteyen daire'), h('b', { style: dikkat ? 'color:var(--warn)' : '' }, sayi(dikkat)), h('small', null, 'Sıfır tüketim, yüksek tüketim, okunamayan fiş')),
          h('div', { class: 'kpi' }, h('span', null, 'Okunamayan fiş'), h('b', { style: sat.some(x => !x.r.dogrulandi) ? 'color:var(--err)' : '' }, sayi(sat.filter(x => !x.r.dogrulandi).length)), h('small', null, 'Analize ve yeni formata alınmaz'))),
        h('div', { class: 'card' },
          h('div', { class: 'tbar' },
            h('div', { class: 'seg', role: 'group', 'aria-label': 'Filtre' }, h('button', { class: filtre === 'hepsi' ? 'on' : '', onclick: () => { filtre = 'hepsi'; ciz2(); } }, `Tümü (${sat.length})`), h('button', { class: filtre === 'dikkat' ? 'on' : '', onclick: () => { filtre = 'dikkat'; ciz2(); } }, `Dikkat (${dikkat})`)),
            h('span', { class: 'muted', style: 'font-size:13px' }, 'Bir satıra tıklayınca OKUAI o dairenin faturasını açıklar.'), h('span', { style: 'flex:1' }),
            h('button', { class: 'btn btn--sm', onclick: () => { O.forEach(a => delete S.fisler[fisKey(pid, a.id)]); ciz2(); } }, 'Yeniden oku'), h('button', { class: 'btn btn--sm', onclick: csv }, 'Excel için indir (CSV)'), (() => { const n = S.sikayetler.filter(x => x.pid === pid).length; return h('button', { class: 'btn btn--sm btn--p', 'data-skrapor': String(pid), disabled: !n, title: 'Bu dönemde OKUAI ile yanıtlanan şikâyetler', onclick: () => raporAc(S.sikayetler.filter(x => x.pid === pid), D) }, `Şikâyet raporu (${n})`); })()),
          h('div', { class: 'tbl-wrap' }, h('table', null,
            h('thead', null, h('tr', null, kolon.map(th), h('th', null, 'Uyarı'))),
            h('tbody', null, goster.map(x => h('tr', { class: 'row', style: 'cursor:pointer', tabindex: '0', onclick: () => okuaiCekmece(pid, D, x.a, items), onkeydown: e => { if (e.key === 'Enter') okuaiCekmece(pid, D, x.a, items); } },
              kolon.map(c => { const v = c[2](x); return h('td', { class: (['ad', 'daire'].includes(c[0]) ? '' : 'n') + (c[0] === 'ad' ? ' name' : '') }, c[0] === 'daire' ? h('b', null, v) : (c[3] ? c[3](v, x) : v)); }),
              h('td', null, x.i ? h('span', { class: 'chip chip--' + x.i.k }, x.i.t) : h('span', { class: 'muted' }, '—')))))))));
    }
    ciz2();
    return kutu;
  }

  /* ---------- OKUAI: daire açıklaması + şikâyet yanıtı + rapor ---------- */
  const sakinMetni = t => String(t || '')
    .replace(/Aşağıdaki bilgiler konsoldaki paylaşım kayıtlarından alınmıştır\.\s*/g, 'Aşağıdaki bilgiler paylaşım kayıtlarından alınmıştır. ')
    .replace(/konsoldaki paylaşım ve sayaç kayıtlarının/g, 'paylaşım ve sayaç kayıtlarının')
    .replace(/\s*\(konsol paylaşımı\)/g, '').replace(/konsol(daki|da|un|a)?\s+/gi, '');
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const bugun = () => new Date().toLocaleString('tr-TR', { dateStyle: 'long', timeStyle: 'short' });
  function raporHtml(liste, D) {
    const site = (S.site && S.site.name) || sessionStorage.getItem(K.site) || '';
    const blok = liste.map((x, i) => `<section class="sk">
      <h2>${i + 1}. ${esc(x.daire)} <span>${esc(x.adSoyad || '')}</span></h2>
      <table class="kv"><tr><th>Dönem</th><td>${esc(x.donem)}</td><th>Ödenecek</th><td>${esc(x.odenecek || '—')}</td></tr>
      <tr><th>Şikâyet türü</th><td colspan="3">${esc(x.turAd || '—')}</td></tr></table>
      <h3>Sakinin şikâyeti</h3><div class="kutu">${esc(x.metin || '(metin girilmedi)').replace(/\n/g, '<br>')}</div>
      <h3>OKUAI yanıtı</h3><div class="kutu yanit">${esc(x.cevap).replace(/\n/g, '<br>')}</div>
      ${x.ilgili && x.ilgili.length ? `<h3>İlgili bilgi</h3><ul>${x.ilgili.map(r => `<li><b>${esc(r.s)}</b> — ${esc(r.y.length > 420 ? r.y.slice(0, 420) + '…' : r.y)} <i>(${esc(r.kaynak)})</i></li>`).join('')}</ul>` : ''}
      <p class="mini">Yanıt tarihi: ${esc(x.tarih)}</p></section>`).join('');
    return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>OKUAI Şikâyet Yanıt Raporu</title><style>
      @page{size:A4;margin:16mm 14mm}body{font-family:Arial,"Segoe UI",sans-serif;color:#111;font-size:10.5pt;line-height:1.45;margin:0}
      header{border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:12px}header b{font-size:22pt;letter-spacing:1px}header div{font-size:8pt;font-weight:700}
      h1{font-size:15pt;margin:10px 0 2px}.alt{color:#555;margin:0 0 10px}
      .sk{border-top:1px solid #bbb;padding-top:10px;margin-top:14px;break-inside:avoid-page}
      h2{font-size:12.5pt;margin:0 0 6px}h2 span{font-weight:400;color:#555}h3{font-size:10.5pt;margin:10px 0 4px}
      .kv{border-collapse:collapse;width:100%;font-size:9.5pt}.kv th{text-align:left;color:#555;font-weight:600;padding:2px 8px 2px 0;width:16%}.kv td{padding:2px 8px 2px 0}
      .kutu{border:1px solid #ccc;border-radius:6px;padding:8px 10px;white-space:normal}.yanit{border-color:#111}
      ul{padding-left:18px;margin:4px 0}li{margin:3px 0;font-size:9.5pt}.mini{font-size:8.5pt;color:#666}
      footer{margin-top:18px;border-top:1px solid #bbb;padding-top:6px;font-size:8pt;color:#555}
    </style></head><body>
      <header><b>OKUPAY</b><div>YAZILIM VE BİLİŞİM HİZ. SAN. TİC. LİMİTED ŞİRKETİ</div></header>
      <h1>OKUAI Şikâyet Yanıt Raporu</h1>
      <p class="alt">${esc(site)}${D && D.binaAd ? ' · ' + esc(D.binaAd) : ''}${D && D.name ? ' · ' + esc(D.name) : ''} · ${liste.length} şikâyet · Rapor tarihi: ${esc(bugun())}</p>
      ${blok}
      <footer>Yanıtlar OKUAI tarafından sistemdeki paylaşım kayıtları ve OKUPAY kütüphanesi esas alınarak hazırlanmıştır; tutar üretmez, kayıtlardaki tutarları açıklar. Gönderilmeden önce kontrol edilmelidir. Başka daireye ait bilgi sakine iletilmez.<br>14.04.2008 tarihli, 26847 sayılı Isı Gider Paylaşım Yönetmeliği · OKUPAY YAZ. VE BİL. HİZ. LTD. ŞTİ. · Yetki Belge No: 188 · 0850 242 04 61 · paylasim@okupay.com.tr</footer>
    </body></html>`;
  }
  function indir(ad, icerik, tur) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff', icerik], { type: tur })); a.download = ad; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
  function raporAc(liste, D) {
    if (!liste.length) return;
    const html = raporHtml(liste, D);
    const dosya = ('OKUAI-sikayet-raporu-' + ((D && D.name) || 'donem') + (liste.length === 1 ? '-' + liste[0].daire : '')).replace(/[çğıöşüÇĞİÖŞÜ]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', Ç: 'C', Ğ: 'G', İ: 'I', Ö: 'O', Ş: 'S', Ü: 'U' }[c])).replace(/[^\w.-]+/g, '-').replace(/-+/g, '-');
    const frame = h('iframe', { title: 'Rapor önizleme', sandbox: 'allow-same-origin', style: 'width:100%;height:62vh;border:1px solid var(--line);border-radius:10px;background:#fff' });
    frame.srcdoc = html;
    const kapat = () => ov.remove();
    const ov = h('div', { class: 'overlay', onclick: e => { if (e.target === ov) kapat(); } },
      h('div', { class: 'dialog', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Şikâyet raporu', style: 'max-width:900px' },
        h('div', { class: 'dialog__h' }, h('div', { style: 'flex:1' }, h('p', { class: 'eyebrow' }, 'OKUAI'), h('h2', null, 'Şikâyet yanıt raporu'), h('p', { class: 'muted', style: 'margin:2px 0 0' }, `${liste.length} şikâyet`)), h('button', { class: 'btn btn--ghost btn--sm', 'aria-label': 'Kapat', onclick: kapat }, '✕')),
        h('div', { class: 'dialog__b' }, frame),
        h('div', { class: 'dialog__f' }, h('span', { class: 'muted', style: 'font-size:12px;flex:1' }, 'PDF için açılan pencerede "PDF olarak kaydet"i seçin.'),
          h('button', { class: 'btn', onclick: kapat }, 'Kapat'),
          h('button', { class: 'btn', onclick: () => indir(dosya + '.doc', html, 'application/msword') }, 'Word olarak indir'),
          h('button', { class: 'btn btn--p', onclick: () => tarayicidaYazdir(html) }, 'PDF olarak indir / yazdır'))));
    document.body.append(ov);
  }

  function okuaiCekmece(pid, D, a, items) {
    const f = S.fisler[fisKey(pid, a.id)];
    const govde = h('div', { class: 'drawer__b' });
    const kapat = () => { dr.remove(); ov.remove(); };
    const ov = h('div', { class: 'overlay', style: 'background:rgba(15,23,42,.25)', onclick: kapat });
    const dr = h('aside', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'OKUAI daire açıklaması ve şikâyet yanıtı' },
      h('div', { class: 'dialog__h' }, h('div', { style: 'flex:1' }, h('p', { class: 'eyebrow' }, 'OKUAI · daire ve şikâyet'), h('h2', null, `${a.block} / ${a.no}`), h('p', { class: 'muted', style: 'margin:2px 0 0' }, `${D.binaAd || ''} · ${D.name || ''}`)), h('button', { class: 'btn btn--ghost btn--sm', 'aria-label': 'Kapat', onclick: kapat }, '✕')), govde);
    document.body.append(ov, dr);
    const r = f.r;
    govde.append(h('div', { class: 'kv' },
      ...[['Ödenecek', r.t.odenecek], ['Isınma', r.t.isinmaTl], ['Ortak kullanım', r.t.ortakTl], ['Isınma tüketimi', r.t.isinmaKwh], ['Mesken alanı', r.t.mesken], ['kWh/m²', sayi(r.kwhM2, 1)]].map(x => h('div', null, h('span', null, x[0]), h('b', null, x[1] || '—')))));
    if (!r.dogrulandi) { govde.append(h('div', { class: 'note note--warn' }, 'Bu dairenin fişi okunamadı (' + (r.eksik || []).join(', ') + '). OKUAI yanıtı üretilmedi; konuyu 0850 242 04 61 üzerinden OKUPAY ile inceleyin.')); return; }
    if (!AI) { govde.append(h('div', { class: 'note note--err' }, 'OKUAI yüklenemedi.')); return; }
    let an;
    try { an = AI.analiz({ donem: { code: String(pid), name: D.name || ('Dönem ' + pid), kis: r.isinmaKwh > 0 || r.isinmaTl > 0, items }, hedef: { apartmentId: a.id }, gecmis: [] }); }
    catch (e) { govde.append(h('div', { class: 'note note--err' }, 'Analiz yapılamadı: ' + e.message)); return; }
    const TURLER = (window.OKUAI_BILGI && window.OKUAI_BILGI.TURLER || []).filter(t => t.id !== 'diger');
    const secTur = new Set();
    const sikayet = h('textarea', { class: 'input', rows: 4, placeholder: 'Sakinin şikâyetini yazın veya yapıştırın. Örnek: "Evde yoktum ama fatura çok yüksek geldi, komşum benden az ödüyor."', 'aria-label': 'Sakinin şikâyeti', style: 'width:100%;min-height:104px;height:auto;padding:10px 12px;resize:vertical;font:inherit;line-height:1.45' });
    const turKutu = h('div', { style: 'display:flex;flex-wrap:wrap;gap:6px' });
    const turCiz = () => turKutu.replaceChildren(...TURLER.map(t => h('button', { type: 'button', class: 'chip ' + (secTur.has(t.id) ? 'chip--ok' : ''), style: 'cursor:pointer;border:1px solid var(--line)', 'aria-pressed': String(secTur.has(t.id)), onclick: () => { secTur.has(t.id) ? secTur.delete(t.id) : secTur.add(t.id); turCiz(); } }, t.ad)));
    sikayet.addEventListener('input', () => { const bul = AI.turBul ? AI.turBul(sikayet.value) : []; if (bul.length) { secTur.clear(); bul.slice(0, 3).forEach(t => secTur.add(t.id)); turCiz(); } });
    turCiz();
    const cikti = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    function uret() {
      const metin = sikayet.value.trim();
      if (!metin) { cikti.replaceChildren(h('div', { class: 'note note--warn' }, 'Önce sakinin şikâyetini yazın veya yapıştırın, sonra "OKUAI ile yanıtla"ya basın.')); sikayet.focus(); return; }
      if (!secTur.size && AI.turBul) AI.turBul(metin).slice(0, 3).forEach(t => { if (t.id !== 'diger') secTur.add(t.id); });
      turCiz();
      const turIds = secTur.size ? [...secTur] : ['yuksek'];
      let c;
      try { c = AI.cevapYaz(an, turIds, {}); } catch (e) { cikti.replaceChildren(h('div', { class: 'note note--err' }, 'Yanıt üretilemedi: ' + e.message)); return; }
      const ilgili = KUT ? KUT.ara(metin, 3).map(x => ({ s: x.e.s, y: x.e.y, k: x.e.k, kaynak: KUT.kaynakAd(x.e.k) })) : [];
      const kisaKayit = KUT ? (KUT.ara(metin, 8).find(x => x.e.k === 'ADA' || x.e.k === 'SSS') || null) : null;
      // Yanıt şikâyete göre başlar: kütüphanedeki en uygun kısa yanıt, ardından dairenin dönem verisiyle ayrıntılı açıklama
      let govdeMetin = sakinMetni(c.cevap);
      if (kisaKayit) {
        const kisa = kisaKayit.e.y.trim();
        govdeMetin = govdeMetin.replace(/^Sayın sakinimiz,\s*/, `Sayın sakinimiz,\n\nİlettiğiniz konu: "${metin.length > 220 ? metin.slice(0, 220) + '…' : metin}"\n\nKısa yanıt: ${kisa}\n\nAyrıntılı açıklama:\n`);
      }
      const cevap = govdeMetin;
      const kayit = { pid, daire: `${a.block} / ${a.no}`, adSoyad: a.fullName || '', donem: D.name || '', odenecek: r.t.odenecek, metin: sikayet.value.trim(), turAd: turIds.map(id => (TURLER.find(t => t.id === id) || {}).ad || id).join(', '), cevap, ilgili, tarih: bugun() };
      const ekle = h('button', { class: 'btn btn--sm' }, 'Dönem raporuna ekle');
      ekle.addEventListener('click', () => { S.sikayetler.push(kayit); ekle.disabled = true; ekle.textContent = 'Rapora eklendi'; document.querySelectorAll(`[data-skrapor="${pid}"]`).forEach(b => { const n = S.sikayetler.filter(x => x.pid === pid).length; b.disabled = !n; b.textContent = `Şikâyet raporu (${n})`; }); toast(`Dönem raporunda ${S.sikayetler.filter(x => x.pid === pid).length} şikâyet var`); });
      cikti.replaceChildren(
        h('div', { style: 'display:flex;align-items:center;gap:8px;flex-wrap:wrap' }, h('h3', { style: 'margin:0;font-size:15px;flex:1' }, 'OKUAI yanıtı'), h('button', { class: 'btn btn--sm', onclick: () => kopyala(cevap) }, 'Kopyala'), ekle, h('button', { class: 'btn btn--sm btn--p', onclick: () => raporAc([kayit], D) }, 'Raporu indir')),
        h('div', { class: 'pre' }, cevap),
        ilgili.length ? h('details', null, h('summary', { style: 'cursor:pointer;font-weight:600' }, `Kütüphaneden ilgili bilgi (${ilgili.length})`), ...ilgili.map(x => h('div', { class: 'res', style: 'margin-top:8px' }, h('div', { class: 'res__src' }, x.kaynak), h('p', { style: 'font-weight:600;margin:0 0 4px' }, x.s), h('p', { style: 'margin:0' }, x.y)))) : null,
        h('p', { class: 'muted', style: 'font-size:12px;margin:0' }, 'OKUAI yalnız sistemdeki tutarları okur ve karşılaştırır; tutar üretmez. Göndermeden önce kontrol edin. Komşu daire bilgisi sakine iletilmez.'));
      cikti.scrollIntoView({ behavior: 'smooth', block: 'start' });
      toast('OKUAI yanıtı hazırlandı');
    }
    govde.append(
      h('div', { style: 'display:flex;gap:8px;align-items:center' }, h('span', { class: 'chip chip--' + (an.durum === 'A' ? 'ok' : an.durum === 'D' ? 'err' : 'warn') }, an.durumAd || an.durum), h('span', { class: 'muted', style: 'font-size:13px' }, an.plan || '')),
      h('h3', { style: 'margin:4px 0 0;font-size:15px' }, 'Sakinin şikâyeti'), sikayet,
      h('div', { class: 'muted', style: 'font-size:12px' }, 'Şikâyet türü (metinden otomatik seçilir, değiştirebilirsiniz):'), turKutu,
      h('div', null, (() => { const b = h('button', { class: 'btn btn--p', type: 'button' }, 'OKUAI ile yanıtla'); b.addEventListener('click', () => { b.disabled = true; b.textContent = 'Hazırlanıyor…'; setTimeout(() => { try { uret(); } finally { b.disabled = false; b.textContent = 'OKUAI ile yanıtla'; } }, 30); }); return b; })()),
      cikti);
    cikti.append(h('div', { class: 'note' }, 'Sakinin şikâyetini yazın, şikâyet türünü kontrol edin ve "OKUAI ile yanıtla"ya basın.'));
  }

  /* ---------- Geçmiş dönemler: bina dönem listesi + daire geçmişi ---------- */
  function gecmisEkrani() {
    crumb([{ ad: 'Geçmiş dönemler' }]);
    S.gecmisSec = S.gecmisSec || {};
    const binaSec = h('select', { class: 'input', 'aria-label': 'Bina', style: 'min-width:220px' });
    const daireSec = h('select', { class: 'input', 'aria-label': 'Daire', style: 'min-width:200px' });
    const adetSec = h('select', { class: 'input', 'aria-label': 'Kaç dönem' }, ...[6, 12, 24].map(n => h('option', { value: n, selected: n === 12 }, `Son ${n} dönem`)));
    const getirBtn = h('button', { class: 'btn btn--p' }, 'Daire geçmişini getir');
    const liste = h('div'), gecmis = h('div');
    let P = [];
    async function binaYukle() {
      const bid = +binaSec.value; S.gecmisSec.bid = bid; liste.replaceChildren(h('p', { class: 'muted' }, 'Dönemler yükleniyor…')); gecmis.replaceChildren(); daireSec.replaceChildren();
      try {
        P = await donemlerAl(bid);
        const ad = (S.bina[bid] && S.bina[bid].name) || ('Bina #' + bid);
        const onayli = P.filter(p => p.isAccepted).length;
        liste.replaceChildren(h('div', { class: 'card' },
          h('div', { class: 'tbar' }, h('b', null, `${ad} · ${P.length} dönem`), h('span', { class: 'muted' }, `${onayli} onaylı · ${P.length - onayli} bekliyor`)),
          P.length ? h('div', { class: 'tbl-wrap', style: 'max-height:420px' }, h('table', null,
            h('thead', null, h('tr', null, h('th', null, 'Dönem'), h('th', null, 'Fatura tarihi'), h('th', null, 'Son ödeme'), h('th', null, 'Durum'), h('th', null, ''))),
            h('tbody', null, P.map(p => { const ac = sek => () => { S.donem[p.id] = Object.assign({}, p, { binaAd: ad, binaId: bid }); git('/donem/' + p.id + (sek ? '/' + sek : '')); };
              return h('tr', { class: 'row' }, h('td', null, h('b', null, p.name || ('Dönem #' + p.id))), h('td', null, tarih(p.invoiceDate)), h('td', null, tarih(p.lastPayDate)),
                h('td', null, h('span', { class: 'chip ' + (p.isAccepted ? 'chip--ok' : 'chip--warn') }, p.isAccepted ? 'Onaylı' : 'Bekliyor')),
                h('td', { class: 'n' }, h('button', { class: 'btn btn--sm', onclick: ac('analiz') }, 'Analiz · OKUAI'), ' ', h('button', { class: 'btn btn--sm', onclick: ac('') }, 'Fişler'))); })))) : h('div', { class: 'empty' }, 'Bu binada dönem yok.')));
        if (P.length) {
          const son = P[0];
          if (!S.daireler[son.id]) S.daireler[son.id] = (await api.daireler(son.id)).slice().sort(daireSira);
          daireSec.replaceChildren(...S.daireler[son.id].map(a => h('option', { value: `${a.block}|${a.no}`, selected: `${a.block}|${a.no}` === S.gecmisSec.daire }, `${a.block || ''} / ${a.no || ''}${a.fullName ? ' · ' + a.fullName : ''}`)));
        }
      } catch (e) { liste.replaceChildren(h('div', { class: 'note note--err' }, 'Dönemler yüklenemedi. ' + e.message)); }
    }
    async function daireGecmisi() {
      const [blok, no] = String(daireSec.value || '').split('|'); if (!blok && !no) return;
      S.gecmisSec.daire = daireSec.value;
      const secP = P.slice(0, +adetSec.value);
      const sat = []; let durdur = false;
      const ilerleme = h('i', { style: 'width:0%' }), yazi = h('span', { class: 'muted' });
      const dur = h('button', { class: 'btn btn--sm', onclick: () => { durdur = true; } }, 'Durdur');
      gecmis.replaceChildren(h('div', { class: 'card card__b', style: 'display:flex;gap:12px;align-items:center' }, h('div', { class: 'progress', style: 'flex:1' }, ilerleme), yazi, dur));
      getirBtn.disabled = true;
      for (let i = 0; i < secP.length && !durdur; i++) {
        const p = secP[i]; yazi.textContent = `${i + 1} / ${secP.length} · ${p.name || ''}`; ilerleme.style.width = Math.round(i / secP.length * 100) + '%';
        try {
          if (!S.daireler[p.id]) S.daireler[p.id] = (await api.daireler(p.id)).slice().sort(daireSira);
          const a = S.daireler[p.id].find(x => String(x.block) === blok && String(x.no) === no);
          if (!a) { sat.push({ p, yok: true }); continue; }
          const f = await fisAl(p.id, a.id);
          sat.push({ p, a, r: f.r });
        } catch (e) { sat.push({ p, hata: e.message }); }
      }
      getirBtn.disabled = false;
      const ok = sat.filter(x => x.r && x.r.dogrulandi);
      const enCok = Math.max(1, ...ok.map(x => x.r.odenecek || 0));
      const satir = x => {
        if (x.yok) return h('tr', null, h('td', null, x.p.name || ''), h('td', { colspan: 8, class: 'muted' }, 'Bu dönemde bu daire yok'));
        if (x.hata) return h('tr', null, h('td', null, x.p.name || ''), h('td', { colspan: 8, class: 'muted' }, 'Fiş alınamadı: ' + x.hata));
        const r = x.r;
        if (!r.dogrulandi) return h('tr', null, h('td', null, x.p.name || ''), h('td', { colspan: 8, class: 'muted' }, 'Fiş okunamadı (sistem fişini "Fişler" ekranından açın)'));
        return h('tr', { class: 'row' }, h('td', null, h('b', null, x.p.name || '')),
          h('td', { class: 'n' }, h('div', { style: 'display:flex;align-items:center;gap:8px;justify-content:flex-end' }, h('span', { style: `display:inline-block;height:8px;border-radius:4px;background:var(--accent,#e8590c);width:${Math.max(4, Math.round(80 * (r.odenecek || 0) / enCok))}px` }), tl(r.odenecek))),
          h('td', { class: 'n' }, tl(r.isinmaTl)), h('td', { class: 'n' }, tl(r.ortakTl)), h('td', { class: 'n' }, sayi(r.isinmaKwh, 0)), h('td', { class: 'n' }, sayi(r.kwhM2, 1)),
          h('td', { class: 'n' }, tl(r.sicakTl)), h('td', { class: 'n' }, tl(r.sogukTl)), h('td', null, r.t.sonOdeme || ''));
      };
      const csv = () => {
        const s2 = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
        const n2 = v => isFinite(v) ? String(Math.round(v * 100) / 100).replace('.', ',') : '';
        const rows = [['Dönem', 'Ödenecek', 'Isınma', 'Ortak kullanım', 'Isınma kWh', 'kWh/m²', 'Sıcak su', 'Soğuk su', 'Son ödeme']].concat(ok.map(x => [x.p.name, n2(x.r.odenecek), n2(x.r.isinmaTl), n2(x.r.ortakTl), n2(x.r.isinmaKwh), n2(x.r.kwhM2), n2(x.r.sicakTl), n2(x.r.sogukTl), x.r.t.sonOdeme || '']));
        indir(`daire-gecmisi-${blok}-${no}.csv`.replace(/[^\w.-]+/g, '-'), rows.map(r => r.map(s2).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
      };
      const ilk = ok[ok.length - 1], sonu = ok[0];
      const degisim = ilk && sonu && ilk !== sonu && ilk.r.odenecek ? Math.round((sonu.r.odenecek - ilk.r.odenecek) / ilk.r.odenecek * 100) : null;
      gecmis.replaceChildren(h('div', { class: 'card' },
        h('div', { class: 'tbar' }, h('b', null, `${blok} / ${no} · daire geçmişi`), h('span', { class: 'muted' }, `${ok.length} dönem okundu` + (degisim != null ? ` · ilk dönemden son döneme ödenecek tutar ${degisim > 0 ? '+' : ''}${degisim}%` : '')), h('span', { style: 'flex:1' }), h('button', { class: 'btn btn--sm', disabled: !ok.length, onclick: csv }, 'Excel için indir (CSV)')),
        h('div', { class: 'tbl-wrap', style: 'max-height:none' }, h('table', null,
          h('thead', null, h('tr', null, ...['Dönem', 'Ödenecek', 'Isınma', 'Ortak kullanım', 'Isınma kWh', 'kWh/m²', 'Sıcak su', 'Soğuk su', 'Son ödeme'].map((t, i) => h('th', { class: i && i < 8 ? 'n' : null }, t)))),
          h('tbody', null, sat.map(satir)))),
        h('p', { class: 'muted', style: 'font-size:12px;padding:0 16px 14px;margin:0' }, 'Değerler her dönemin sistem fişinden okunur. Daire, blok ve daire numarasıyla eşleştirilir.')));
    }
    getirBtn.addEventListener('click', daireGecmisi);
    binaSec.addEventListener('change', binaYukle);
    (async () => {
      try {
        const B = await binalarAl();
        binaSec.replaceChildren(...B.map(b => h('option', { value: b.id, selected: b.id === S.gecmisSec.bid }, b.name || ('Bina #' + b.id))));
        if (B.length) binaYukle(); else liste.replaceChildren(h('div', { class: 'empty' }, 'Bina bulunamadı.'));
      } catch (e) { liste.replaceChildren(h('div', { class: 'note note--err' }, 'Binalar yüklenemedi. ' + e.message)); }
    })();
    return h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Arşiv'), h('h1', null, 'Geçmiş dönemler'), h('p', { class: 'sub' }, 'Binanın tüm fatura dönemleri ve bir dairenin dönemler boyunca tutar ve tüketim geçmişi.'))),
      h('div', { class: 'card card__b', style: 'display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;margin-bottom:16px' }, secici('Bina', binaSec), secici('Daire', daireSec), secici('Dönem sayısı', adetSec), getirBtn),
      gecmis, h('div', { style: 'height:16px' }), liste);
  }

  /* ---------- OKUAI soru-cevap (OKUPAY kütüphanesi; sakin sayfasıyla aynı) ---------- */
  /* ---------- ortak seçiciler: bina + dönem ---------- */
  const donemSira = (a, b) => a.createdAt && b.createdAt ? new Date(b.createdAt) - new Date(a.createdAt) : b.id - a.id;
  async function binalarAl() { if (!S.binalar) S.binalar = await api.binalar(); S.binalar.forEach(b => { S.bina[b.id] = b; }); return S.binalar; }
  async function donemlerAl(bid) { S.donemListe = S.donemListe || {}; if (!S.donemListe[bid]) S.donemListe[bid] = (await api.donemler(bid)).slice().sort(donemSira); return S.donemListe[bid]; }
  function secici(etiket, sec) { return h('label', { class: 'check', style: 'display:flex;flex-direction:column;align-items:flex-start;gap:4px;font-size:13px;color:var(--muted)' }, etiket, sec); }

  /* ---------- OKUAI: dönem analizi + şikâyet yanıtı (bina / dönem seçerek) ---------- */
  function okuaiAnaliz() {
    S.okuaiSec = S.okuaiSec || {};
    const binaSec = h('select', { class: 'input', 'aria-label': 'Bina', style: 'min-width:220px' });
    const donemSec = h('select', { class: 'input', 'aria-label': 'Dönem', style: 'min-width:220px' });
    const alan = h('div', null);
    async function donemYukle() {
      const bid = +binaSec.value, pid = +donemSec.value; if (!bid || !pid) return;
      S.okuaiSec = { bid, pid };
      const p = (S.donemListe[bid] || []).find(x => x.id === pid) || { id: pid };
      const ad = (S.bina[bid] && S.bina[bid].name) || ('Bina #' + bid);
      const D = S.donem[pid] = Object.assign({}, p, { binaAd: ad, binaId: bid });
      alan.replaceChildren(h('p', { class: 'muted' }, 'Daireler yükleniyor…'));
      try {
        if (!S.daireler[pid]) S.daireler[pid] = (await api.daireler(pid)).slice().sort(daireSira);
        alan.replaceChildren(
          h('div', { class: 'note', style: 'margin-bottom:14px' }, 'Dönemin fişlerini okuyun, sonra şikâyet eden daireye tıklayın: sakinin şikâyetini yazıp "OKUAI ile yanıtla" deyin. Yanıtları rapora ekleyip PDF veya Word olarak indirebilirsiniz.'),
          analizAlani(pid, D));
      } catch (e) { alan.replaceChildren(h('div', { class: 'note note--err' }, 'Daireler yüklenemedi. ' + e.message)); }
    }
    async function donemDoldur() {
      const bid = +binaSec.value; donemSec.replaceChildren(h('option', { value: '' }, 'Yükleniyor…'));
      try {
        const P = await donemlerAl(bid);
        donemSec.replaceChildren(...(P.length ? P.map(p => h('option', { value: p.id, selected: p.id === S.okuaiSec.pid }, `${p.name || 'Dönem #' + p.id}${p.isAccepted ? '' : ' (onay bekliyor)'}`)) : [h('option', { value: '' }, 'Bu binada dönem yok')]));
        if (P.length) donemYukle(); else alan.replaceChildren();
      } catch (e) { donemSec.replaceChildren(h('option', { value: '' }, 'Dönemler yüklenemedi')); }
    }
    binaSec.addEventListener('change', () => { S.okuaiSec.pid = null; donemDoldur(); });
    donemSec.addEventListener('change', donemYukle);
    (async () => {
      try {
        const B = await binalarAl();
        binaSec.replaceChildren(...B.map(b => h('option', { value: b.id, selected: b.id === S.okuaiSec.bid }, b.name || ('Bina #' + b.id))));
        if (B.length) donemDoldur(); else alan.replaceChildren(h('div', { class: 'empty' }, 'Bina bulunamadı.'));
      } catch (e) { alan.replaceChildren(h('div', { class: 'note note--err' }, 'Binalar yüklenemedi. ' + e.message)); }
    })();
    return h('div', null, h('div', { class: 'card card__b', style: 'display:flex;gap:14px;flex-wrap:wrap;align-items:flex-end;margin-bottom:16px' }, secici('Bina', binaSec), secici('Dönem', donemSec)), alan);
  }

  function okuaiEkrani(sekme) {
    crumb([{ ad: 'OKUAI asistan' }, { ad: sekme === 'sor' ? 'Soru-cevap' : 'Dönem analizi ve şikâyet yanıtı' }]);
    const sekmeler = h('div', { class: 'tabs', role: 'navigation', 'aria-label': 'OKUAI sekmeleri' },
      h('button', { class: sekme !== 'sor' ? 'on' : '', onclick: () => git('/okuai') }, 'Dönem analizi · şikâyet yanıtı'),
      h('button', { class: sekme === 'sor' ? 'on' : '', onclick: () => git('/okuai/sor') }, 'Soru-cevap'));
    if (sekme !== 'sor') return h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Dijital asistan'), h('h1', null, 'OKUAI'), h('p', { class: 'sub' }, 'Bina ve dönem seçin; dönem analizini görün, şikâyetlere OKUAI ile yanıt verin ve raporlayın.'))),
      sekmeler, okuaiAnaliz());
    return okuaiSoru(sekmeler);
  }
  function okuaiSoru(sekmeler) {
    const soru = h('textarea', { placeholder: 'Örnek: Evde yoktum, neden fatura geldi?', 'aria-label': 'Soru' });
    const sonuc = h('div', { style: 'display:flex;flex-direction:column;gap:10px' });
    const oneriler = h('div', { class: 'sugg' });
    const kart = (x, bas) => { const e = x.e; return h('div', { class: 'res' }, h('div', { class: 'res__src' }, (bas ? bas + ' · ' : '') + KUT.kaynakAd(e.k) + (e.bl && e.k !== 'ADA' && e.k !== 'SSS' ? ' · ' + e.bl : '')), h('p', { style: 'font-weight:600;margin:0 0 4px' }, e.s), h('p', { style: 'margin:0;white-space:pre-line' }, e.y), h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn btn--sm', onclick: () => kopyala(e.y) }, 'Kopyala'))); };
    const sor = () => {
      const q = soru.value.trim(); if (!q) return;
      sonuc.replaceChildren();
      if (!KUT) return sonuc.append(h('div', { class: 'note note--err' }, 'OKUAI kütüphanesi yüklenemedi.'));
      if (KUT.acil(q)) sonuc.append(h('div', { class: 'note note--warn' }, h('b', null, 'Acil durum: '), 'gaz kokusu, yangın veya dumanda önce güvenlik — alanı boşaltın ve 112’yi arayın.'));
      const r = KUT.ara(q, 8);
      if (!r.length) { sonuc.append(h('div', { class: 'note note--info' }, 'Kütüphanede bu soruya uygun bir kayıt bulunamadı. OKUPAY: 0850 242 04 61.')); return; }
      sonuc.append(kart(r[0], 'Yanıt'));
      const mev = r.slice(1).find(x => KUT.mevzuatMi(x.e.k) && !KUT.mevzuatMi(r[0].e.k));
      if (mev) sonuc.append(kart(mev, 'İlgili mevzuat'));
      r.slice(1).filter(x => x !== mev).slice(0, 4).forEach(x => sonuc.append(kart(x)));
    };
    soru.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sor(); } });
    const baslangic = ['Evde yoktum, neden fatura geldi?', '15 derece kuralı nedir?', 'Komşum benden az ödüyor, neden?', 'Ortak kullanım nedir?', 'Sayacım okunamadıysa ne olur?', 'Faturama nasıl itiraz edebilirim?', 'Kiracı mı ev sahibi mi öder?', 'Yönetim kurulu paylaşım oranını değiştirebilir mi?'];
    oneriler.replaceChildren(...baslangic.map(s => h('button', { onclick: () => { soru.value = s; sor(); } }, s)));
    return h('div', { class: 'wrap' },
      h('div', { class: 'head' }, h('div', null, h('p', { class: 'eyebrow' }, 'Dijital asistan'), h('h1', null, 'OKUAI'), h('p', { class: 'sub' }, 'Isı ve su gider paylaşımıyla ilgili soruları OKUPAY kütüphanesinden yanıtlar' + (KUT ? ` (${sayi(KUT.sayi())} kayıt).` : '.')))),
      sekmeler,
      h('div', { class: 'ai' },
        h('div', { class: 'card card__b', style: 'display:flex;flex-direction:column;gap:14px' },
          h('div', { class: 'ask' }, soru, h('button', { class: 'btn btn--p', onclick: sor, style: 'height:46px' }, 'Sor')),
          sonuc),
        h('div', { class: 'card card__b', style: 'display:flex;flex-direction:column;gap:10px;align-self:start' },
          h('h2', { style: 'margin:0;font-size:15px' }, 'Hazır sorular'), oneriler,
          h('p', { class: 'muted', style: 'font-size:12px;margin:6px 0 0' }, 'Bir sakinin şikâyetini yanıtlamak için üstteki "Dönem analizi · şikâyet yanıtı" sekmesinde bina ve dönemi seçip daireye tıklayın.'))));
  }

  ciz();
})();
