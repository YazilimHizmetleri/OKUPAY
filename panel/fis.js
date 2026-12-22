/* Termal fiş okuyucu — sunucudan gelen fiş HTML'ini DEĞİŞTİRMEZ, yalnızca içindeki etiket/değer çiftlerini okur.
   Değerler sunucunun yazdığı metin olarak (ham) saklanır; yeni şablon bu metni aynen basar, yeniden biçimlendirmez.
   Zorunlu alan eksikse ya da kalemler ödenecek tutarı vermiyorsa fiş "doğrulanamadı" sayılır: yeni şablon kullanılmaz,
   sistemin kendi fişi basılır; OKUAI analizi de bu fişi dışarıda bırakır. */
(function (root) {
  'use strict';

  const norm = s => String(s || '')
    .replace(/\u00a0/g, ' ')
    .toLocaleUpperCase('tr-TR')
    .replace(/[.:]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  function sayi(v) {
    if (v == null) return NaN;
    const m = String(v).replace(/\u00a0/g, ' ').match(/-?\d[\d.]*(,\d+)?/);
    if (!m) return NaN;
    const n = parseFloat(m[0].replace(/\./g, '').replace(',', '.'));
    return isNaN(n) ? NaN : n;
  }

  function belge(html) { return new DOMParser().parseFromString(String(html || ''), 'text/html'); }

  function tokenlar(doc) {
    const out = [];
    const yuru = el => {
      for (const c of el.childNodes) {
        if (c.nodeType === 3) {
          const t = c.textContent.replace(/\s+/g, ' ').trim();
          if (t) out.push(t);
        } else if (c.nodeType === 1 && !/^(SCRIPT|STYLE|HEAD|TITLE|NOSCRIPT)$/.test(c.tagName)) {
          if (c.tagName === 'BR') continue;
          yuru(c);
        }
      }
    };
    yuru(doc.body || doc.documentElement);
    return out;
  }

  const BOLUMLER = [
    ['isinma', /^ISINMA GİDERLERİ$/],
    ['fark', /^FARK BEDELİ$/],
    ['ortak', /^ORTAK KULLANIM$/],
    ['sicak', /^SICAK SU GİDERLERİ$/],
    ['soguk', /^SOĞUK SU GİDERLERİ$/],
    ['diger', /^DİĞER GİDERLER$/],
    ['sayaclar', /^SAYAÇLAR$/],
    ['donem', /^DÖNEM BİLGİLERİ$/],
    ['odenecek', /^ÖDENECEK TUTAR$/]
  ];

  function oku(html) {
    const doc = belge(html);
    const T = tokenlar(doc);
    const N = T.map(norm);
    const bas = {};
    N.forEach((t, i) => { for (const [k, re] of BOLUMLER) if (bas[k] == null && re.test(t)) bas[k] = i; });
    const sirali = Object.entries(bas).sort((a, b) => a[1] - b[1]);
    const son = k => { const i = sirali.findIndex(x => x[0] === k); return i >= 0 && i + 1 < sirali.length ? sirali[i + 1][1] : T.length; };

    // label'dan sonraki ilk değer (rakam içeren) — ham metin olarak
    function deger(re, from, to, ileri, rakamsiz) {
      from = from == null ? 0 : from; to = to == null ? T.length : to;
      for (let i = from; i < to; i++) {
        if (!re.test(N[i])) continue;
        for (let j = i + 1; j < Math.min(to, i + 1 + (ileri || 3)); j++) {
          if (/^[-–—]$/.test(T[j])) return '';                                    // boş değer ("-")
          if (!rakamsiz && !/\d/.test(T[j]) && /^[A-ZÇĞİÖŞÜ .]+$/.test(T[j])) return '';  // sıradaki etikete gelindi
          if (rakamsiz || /\d/.test(T[j])) return T[j];
        }
        return '';
      }
      return '';
    }
    const bolum = k => bas[k] != null ? deger(BOLUMLER.find(b => b[0] === k)[1], bas[k], Math.min(son(k), bas[k] + 3), 2) : '';
    const icinde = (k, re, rakamsiz) => bas[k] != null ? deger(re, bas[k] + 1, son(k), 3, rakamsiz) : '';
    const genel = (re, rakamsiz) => deger(re, 0, T.length, 3, rakamsiz);

    // Başlık: "Blok ÇA15 \ Daire 5" ve dönem başlığı
    let baslikDonem = '';
    const bIdx = N.findIndex(t => /^ISI GİDERLERİ PAYLAŞIM BİLDİRİMİ$/.test(t));
    if (bIdx >= 0 && T[bIdx + 1] && !/^BLOK/i.test(N[bIdx + 1])) baslikDonem = T[bIdx + 1];

    // Sayaç tablosu: başlık satırından sonra 4'lü gruplar
    const sayaclar = [];
    let sayacTamam = false;
    if (bas.sayaclar != null) {
      const h = N.findIndex((t, i) => i > bas.sayaclar && /^SON ENDEKS$/.test(t));
      const bitis = son('sayaclar');
      if (h > 0) {
        const hucre = T.slice(h + 1, bitis);
        if (hucre.length % 4 === 0) {
          for (let i = 0; i < hucre.length; i += 4) sayaclar.push({ no: hucre[i], tip: hucre[i + 1], ilk: hucre[i + 2], son: hucre[i + 3] });
          sayacTamam = true;
        }
      }
    }

    const t = {
      donemBaslik: baslikDonem,
      aboneNo: genel(/^ABONE NO$/, true),
      blok: genel(/^BLOK$/, true),
      daire: genel(/^DAİRE$/, true),
      adSoyad: genel(/^AD SOYAD$/, true),
      isinmaTl: bolum('isinma'),
      isinmaKwh: icinde('isinma', /^TOPLAM T$/),
      isinmaBirim: icinde('isinma', /^BİRİM FİYAT$/),
      asgariFark: icinde('isinma', /^ASGARİ T FARKI$/),
      yontem: icinde('isinma', /^YÖNTEM$/, true),
      farkTl: bolum('fark'),
      ortakTl: bolum('ortak'),
      mesken: icinde('ortak', /^MESKEN A$/),
      ortakBirim: icinde('ortak', /^BİRİM FİYAT$/),
      sicakTl: bolum('sicak'),
      sicakM3: icinde('sicak', /^TOPLAM T$/),
      sicakBirim: icinde('sicak', /^BİRİM FİYAT$/),
      sogukTl: bolum('soguk'),
      sogukM3: icinde('soguk', /^TOPLAM T$/),
      sogukBirim: icinde('soguk', /^BİRİM FİYAT$/),
      digerTl: bolum('diger'),
      hizmetTl: icinde('diger', /^HİZMET BEDELİ$/),
      odenecek: bolum('odenecek'),
      donem: genel(/^DÖNEM$/, true),
      sonOdeme: genel(/^SON ÖDEME$/),
      ilkOkuma: genel(/^İLK OKUMA$/),
      sonOkuma: genel(/^SON OKUMA$/),
      tarih: genel(/^TARİH$/),
      yakitFat: genel(/^YAKIT FAT$/),
      kapaliAlan: genel(/^KAPALI ALAN$/),
      ortakKul: genel(/^ORTAK KUL$/),
      bolge: genel(/^BÖLGE$/, true),
      toplamTuk: genel(/^TOPLAM TÜK$/),
      ortTuk: genel(/^ORT TÜK$/),
      enYukTuk: genel(/^EN YÜK TÜK$/)
    };

    const r = {
      t, sayaclar,
      aboneNo: t.aboneNo, blok: t.blok, daire: t.daire, adSoyad: t.adSoyad,
      isinmaTl: sayi(t.isinmaTl), isinmaKwh: sayi(t.isinmaKwh), farkTl: sayi(t.farkTl), ortakTl: sayi(t.ortakTl),
      m2: sayi(t.mesken), sicakTl: sayi(t.sicakTl), sicakM3: sayi(t.sicakM3), sogukTl: sayi(t.sogukTl), sogukM3: sayi(t.sogukM3),
      digerTl: sayi(t.digerTl), hizmetTl: sayi(t.hizmetTl), odenecek: sayi(t.odenecek),
      binaOrtKwh: sayi(t.ortTuk), binaToplamKwh: sayi(t.toplamTuk), kapaliAlanM2: sayi(t.kapaliAlan)
    };
    const z = x => (isFinite(x) ? x : 0);
    r.kalemToplam = Math.round((z(r.isinmaTl) + z(r.farkTl) + z(r.ortakTl) + z(r.sicakTl) + z(r.sogukTl) + z(r.digerTl)) * 100) / 100;
    r.toplamTutuyor = isFinite(r.odenecek) && Math.abs(r.kalemToplam - r.odenecek) <= 1;
    // Konsol kuralı (Robot engine.decompose ile aynı): hotWaterCost = SICAK SU + ORTAK KULLANIM; sıcak su yoksa ortak
    // kullanım ISINMA kalemine gömülür. Sistem fişi bu birleşik tutarı basıp ortak kullanımı ayrıca da gösterirse
    // kalemler ortak kullanım kadar fazla çıkar → ortak kullanımı gömülü kalemden düş. Ödenecek tutara dokunulmaz.
    // Konsol kuralı (Robot engine.decompose ile aynı): heatingCost = ISINMA + FARK BEDELİ; hotWaterCost = SICAK SU + ORTAK KULLANIM
    // (sıcak su yoksa ortak kullanım ISINMA'ya gömülür). Sistem fişi birleşik tutarı basıp gömülü kalemi ayrıca da gösterirse
    // kalemler o kadar fazla çıkar → gömülü kalemi ait olduğu satırdan düş. Ödenecek tutara dokunulmaz.
    r.duzeltme = '';
    if (!r.toplamTutuyor && isFinite(r.odenecek)) {
      const kur = x => (Math.round(x * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
      const fark = r.farkTl > 0 ? r.farkTl : 0, ortak = r.ortakTl > 0 ? r.ortakTl : 0, fazla = r.kalemToplam - r.odenecek;
      const yakin = v => v > 0 && Math.abs(fazla - v) <= 1;
      const dus = []; // [alan, tutar, ad]
      if (yakin(fark) && r.isinmaTl >= fark - 0.005) dus.push(['isinmaTl', fark, 'fark bedeli']);
      else if (yakin(ortak)) { const a = r.sicakTl >= ortak - 0.005 ? 'sicakTl' : (r.isinmaTl >= ortak - 0.005 ? 'isinmaTl' : ''); if (a) dus.push([a, ortak, 'ortak kullanım']); }
      else if (yakin(fark + ortak) && r.isinmaTl >= fark - 0.005) {
        dus.push(['isinmaTl', fark, 'fark bedeli']);
        const a = r.sicakTl >= ortak - 0.005 ? 'sicakTl' : (r.isinmaTl - fark >= ortak - 0.005 ? 'isinmaTl' : '');
        if (a) dus.push([a, ortak, 'ortak kullanım']); else dus.length = 0;
      }
      if (dus.length) {
        const notlar = [];
        const ad = { isinmaTl: 'Isınma', sicakTl: 'Sıcak su' };
        const gruplu = {};
        dus.forEach(([a, v, n]) => { (gruplu[a] = gruplu[a] || []).push([v, n]); });
        Object.entries(gruplu).forEach(([a, l]) => {
          const eski = r[a], top = l.reduce((t, x) => t + x[0], 0);
          r.t[a + 'Konsol'] = r.t[a];
          r[a] = Math.round((eski - top) * 100) / 100; r.t[a] = kur(r[a]);
          if (l.every(x => x[1] === 'fark bedeli')) return;   // fark ısınmanın içinde gösterilir; not gerekmez
          notlar.push(`${ad[a]} kalemi sistem fişinde ${r.t[a + 'Konsol']} (${l.map(x => x[1]).join(' ve ')} dahil) görünüyordu; ${l.map(x => x[1]).join(' ve ')} ayrı satırda olduğu için ${r.t[a]} olarak gösterildi.`);
        });
        r.kalemToplam = Math.round((r.kalemToplam - dus.reduce((t, x) => t + x[1], 0)) * 100) / 100;
        r.toplamTutuyor = Math.abs(r.kalemToplam - r.odenecek) <= 1;
        r.duzeltme = notlar.join(' ');
      }
    }
    const zorunlu = ['aboneNo', 'blok', 'daire', 'isinmaTl', 'ortakTl', 'mesken', 'odenecek', 'sonOdeme'];
    r.eksik = zorunlu.filter(k => !t[k]);
    if (!sayacTamam) r.eksik.push('sayaclar');
    r.dogrulandi = r.toplamTutuyor && r.eksik.length === 0;
    r.kwhM2 = isFinite(r.isinmaKwh) && r.m2 > 0 ? r.isinmaKwh / r.m2 : NaN;
    // Sunucunun sayfa ayarı (@page, kâğıt boyu) aynen korunur
    r.basStil = Array.from(doc.querySelectorAll('head style')).map(s => s.textContent).join('\n');
    r.baslikEtiketi = (doc.querySelector('title') || {}).textContent || '';
    return r;
  }

  // OKUAI motorunun beklediği daire kalemi
  function kalem(apt, r) {
    const z = x => (isFinite(x) ? x : 0);
    const hizmet = z(r.hizmetTl);
    return {
      apartmentId: apt.id, block: apt.block || r.blok || '', no: apt.no != null ? String(apt.no) : (r.daire || ''), fullName: apt.fullName || '',
      squareMeter: z(r.m2), kIsinma: z(r.isinmaTl), kFark: z(r.farkTl), kOrtakKul: z(r.ortakTl),
      kSicak: z(r.sicakTl), kSoguk: z(r.sogukTl), kHizmet: hizmet, kDiger: Math.max(0, z(r.digerTl) - hizmet), kYazGaz: 0,
      kKwh: z(r.isinmaKwh), kHotM3: z(r.sicakM3), kColdM3: z(r.sogukM3), totalCost: z(r.odenecek)
    };
  }

  root.OKUPAY_FIS = { oku, kalem, sayi, norm };
})(typeof self !== 'undefined' ? self : this);
