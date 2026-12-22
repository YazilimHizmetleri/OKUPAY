/* OKUAI motoru — kurallı, çevrimdışı, deterministik. Ekrandan bağımsız (module.exports var; sunucuya taşınabilir).
   İlke (OKUPAY AI planı §1, kurgu §7): OKUAI hesap motoru DEĞİLDİR. Konsolun yazdığı tutarları ve konsolun okuduğu tüketimi
   okur, karşılaştırır, yönetmelik / OKUPAY kuralıyla kaynaklandırır. Konsolda olmayan rakam üretmez; veri yoksa "veri yok" der.
   Girdi kalemleri ENGINE.decompose'dan geçmiş konsol daire kalemleridir (kIsinma, kFark, kOrtakKul, kSicak, kSoguk, kDiger,
   kHizmet, kYazGaz, kKwh, kHotM3, kColdM3; squareMeter, totalCost, block, no). */
(function (root) {
  'use strict';
  const B = (typeof module !== 'undefined' && module.exports) ? require('./bilgi.js') : root.OKUAI_BILGI;

  const VARSAYILAN_ESIK = { a: 10, b1: 20, b2: 40, sicrama: 200, benzer: 10, benzerMin: 3, gecmisN: 3, yuksekKat: 3, sayacKat: 10, sayacM3: 50, kwhUst: 4000, sicakUst: 8, sogukUst: 25 };   // v7.17: dönemlik kullanım uyarı eşikleri (kWh / sıcak su m³ / soğuk su m³)
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const r1 = n => Math.round(n * 10) / 10;
  const num = v => { if (v == null || v === '') return NaN; if (typeof v === 'number') return v; let s = String(v).replace(/−/g, '-').replace(/[^0-9.,-]/g, ''); if (!s || s === '-') return NaN; s = s.replace(/\./g, '').replace(',', '.'); const n = parseFloat(s); return isNaN(n) ? NaN : n; };
  const pos = v => { const n = num(v); return n > 0 ? n : 0; };
  const tl = n => (isNaN(n) || n == null) ? '—' : n.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
  const sayi = (n, d) => (isNaN(n) || n == null) ? '—' : n.toLocaleString('tr-TR', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
  const yuzde = n => '%' + sayi(Math.abs(Math.round(n)));
  const keyOf = it => String(it.block || '') + '|' + String(it.no != null ? it.no : it.fullName);

  // Türkçe metni aramaya hazırla: küçük harf, aksansız, tek boşluk
  function norm(s) {
    return String(s || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' })[c]).replace(/[^a-z0-9%²³ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  // Kişisel veri temizliği (deftere / dış katmana giderken): telefon, e-posta, TC no benzeri uzun sayılar
  function temizle(s) {
    return String(s || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[e-posta]').replace(/(\+?90[\s-]?)?0?5\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}/g, '[telefon]').replace(/\b\d{11}\b/g, '[numara]');
  }

  /* ---------------- 1) Şikayet türü ---------------- */
  function turBul(metin) {
    const t = ' ' + norm(metin) + ' ';
    const puan = B.TURLER.map(tr => ({ id: tr.id, ad: tr.ad, puan: tr.kelime.reduce((a, k) => a + (t.includes(k) ? 1 : 0), 0) })).filter(x => x.puan > 0).sort((a, b) => b.puan - a.puan);
    if (!puan.length) return [{ id: 'yuksek', ad: 'Yüksek fatura', puan: 0, varsayilan: true }];
    // "diğer" yalnız başka tür yoksa kalır
    const asil = puan.filter(x => x.id !== 'diger');
    return asil.length ? asil : puan;
  }

  /* ---------------- 2) Mevzuat bilgi bankası araması ---------------- */
  function dayanakYaz(p) { return `${B.KAYNAK.kisa} md. ${p.madde}${p.fikra ? '/' + p.fikra : ''}`; }
  function mevzuatAra(metin, opts) {
    opts = opts || {};
    const t = ' ' + norm(metin) + ' ', kel = t.split(' ').filter(w => w.length > 3);
    const etiketler = new Set(opts.turler || []);
    const sonuc = B.MEVZUAT.map(p => {
      let puan = 0;
      p.anahtar.forEach(a => { if (t.includes(' ' + a) || t.includes(a + ' ') || t.includes(a)) puan += a.split(' ').length > 1 ? 3 : 2; });
      const govde = norm(p.konu + ' ' + p.metin);
      kel.forEach(w => { if (govde.includes(w.slice(0, Math.max(4, w.length - 2)))) puan += 0.5; });
      p.etiket.forEach(e => { if (etiketler.has(e)) puan += 1; });
      return { p, puan };
    }).filter(x => x.puan >= (opts.esik || 2)).sort((a, b) => b.puan - a.puan).slice(0, opts.n || 4);
    return sonuc.map(x => ({ id: x.p.id, madde: x.p.madde, fikra: x.p.fikra || null, konu: x.p.konu, metin: x.p.metin, dayanak: dayanakYaz(x.p), puan: r1(x.puan) }));
  }
  const mevzuatId = id => B.MEVZUAT.find(p => p.id === id);
  // Serbest soru → mevzuat + OKUPAY kuralı (ayrı ayrı). Kaynak bulunamazsa kesin iddia yok, uzmana yönlendir.
  // Serbest soru → (1) yönetmelik parçaları + OKUPAY kuralı, (2) kütüphane (kanunlar, 250 soru-cevap, eğitim kitabı, MMO sunumu).
  // Kaynak bulunamazsa kesin iddia yok, uzmana yönlendir. Kütüphane yoksa (kaynak.js yüklenmemiş) yalnız (1).
  const ARA = () => (typeof module !== 'undefined' && module.exports) ? (() => { try { return require('./ara.js'); } catch (_) { return null; } })() : root.OKUAI_ARA;
  function soruCevapla(soru) {
    const turler = turBul(soru).map(x => x.id);
    const m = mevzuatAra(soru, { turler, n: 3 });
    const kural = B.KURAL.filter(k => m.some(x => k.ilgili.includes(x.id))).slice(0, 2);
    const A = ARA();
    const kut = A ? A.ara(soru, { n: 6 }) : [];
    const kategori = A ? A.kategoriBul(soru) : [];
    const hazir = A ? A.hazirSorular(soru, 5) : [];
    if (!m.length && !kut.length) return { bulundu: false, mevzuat: [], kural: [], kutuphane: [], kategori, hazir, metin: 'Bu soru için bilgi bankasında ve kütüphanede dayanak bulunamadı. Kesin bir cevap verilmedi; soruyu teknik uzmana / hukuk danışmanına iletin.', kaynak: B.KAYNAK };
    const satir = [];
    if (m.length) { satir.push('YÖNETMELİK:'); m.forEach(x => satir.push(`• ${x.metin} (${x.dayanak})`)); }
    if (kural.length) satir.push('', 'OKUPAY uygulaması (mevzuat hükmü değil, konsolun kuralı):', ...kural.map(k => `• ${k.metin}`));
    const kanun = kut.filter(x => x.tur === 'kanun'), diger = kut.filter(x => x.tur !== 'kanun');
    if (diger.length) { satir.push('', 'KÜTÜPHANE (eğitim kaynakları — mevzuat hükmü değildir):'); diger.forEach(x => satir.push(`• ${x.b}${/[?.]$/.test(x.b) ? '' : ':'} ${x.m} [${x.kaynak}${x.s ? ', s. ' + x.s : ''}]`)); }
    if (kanun.length) { satir.push('', 'İLGİLİ KANUN MADDELERİ:'); kanun.forEach(x => satir.push(`• ${x.b}: ${x.m} [${x.kaynak}]`)); }
    satir.push('', `Kaynak: ${B.KAYNAK.ad}, ${B.KAYNAK.rg}. ${B.KAYNAK.uyari}`);
    return { bulundu: true, mevzuat: m, kural, kutuphane: kut, kategori, hazir, metin: satir.join('\n'), kaynak: B.KAYNAK };
  }

  /* ---------------- 3) Veri analizi ---------------- */
  const kwhOf = it => pos(it.kKwh);
  const m2Of = it => pos(it.squareMeter);
  const isinmaOf = it => pos(it.kIsinma);
  function dokum(it) {
    const k = [
      ['isinma', 'Isınma (tüketiminize göre)', pos(it.kIsinma), true],
      ['fark', 'Asgari ısınma fark bedeli', pos(it.kFark), false],
      ['ortakKul', 'Ortak kullanım (m²\'ye göre)', pos(it.kOrtakKul), false],
      ['sicak', 'Sıcak su', pos(it.kSicak), true],
      ['soguk', 'Soğuk su', pos(it.kSoguk), true],
      ['diger', 'Ortak gider / diğer', r2(pos(it.kDiger) + pos(it.kYazGaz)), false],
      ['hizmet', 'Hizmet bedeli', pos(it.kHizmet), false]
    ].map(([id, ad, tutar, kontrol]) => ({ id, ad, tutar: r2(tutar), kontrol }));
    const toplam = pos(it.totalCost);
    k.forEach(x => { x.pay = toplam > 0 ? x.tutar / toplam * 100 : 0; });
    return { toplam: r2(toplam), kalem: k.filter(x => x.tutar > 0.004).sort((a, b) => b.tutar - a.tutar) };
  }
  function medyan(a) { const s = a.filter(x => x > 0).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; }

  // Bina kıyası (kurgu 4.4 + 4.7 yöntem 1 ve 2). Kişisel veri dönmez: yalnız ortalama, medyan, sıra.
  function binaKiyas(items, hedef, kis, es) {
    const hk = keyOf(hedef), pay = items.filter(it => pos(it.totalCost) > 0 || m2Of(it) > 0);
    const out = { daireSayisi: pay.length, kis };
    if (kis && !pay.some(it => kwhOf(it) > 0) && pay.some(it => isinmaOf(it) > 0)) {
      // v7.14.1: konsol özetinde toplam kWh yok → ısınma tutarı üzerinden (bu tutar kalorimetre tüketimine göre dağıtıldığı için tüketimle orantılıdır)
      const ok = pay.filter(it => m2Of(it) > 0), sM2 = ok.reduce((a, it) => a + m2Of(it), 0), sIs = ok.reduce((a, it) => a + isinmaOf(it), 0);
      const m2 = m2Of(hedef), v = isinmaOf(hedef);
      out.olcu = 'tutar'; out.binaIsinma = r2(sIs); out.binaM2 = r1(sM2); out.daireM2 = m2; out.daireIsinma = r2(v);
      out.tlM2 = sM2 > 0 ? sIs / sM2 : 0; out.daireTlM2 = m2 > 0 ? v / m2 : 0; out.medyanTlM2 = medyan(ok.map(it => isinmaOf(it) / m2Of(it)));
      out.beklenen = m2 > 0 ? out.tlM2 * m2 : 0; out.farkYuzde = out.beklenen > 0 ? (v - out.beklenen) / out.beklenen * 100 : null;
      out.payIsinma = sIs > 0 ? v / sIs * 100 : 0; out.payM2 = sM2 > 0 ? m2 / sM2 * 100 : 0;
      const sira = ok.map(it => ({ k: keyOf(it), v: isinmaOf(it) / m2Of(it) })).sort((a, b) => b.v - a.v); out.sira = sira.findIndex(x => x.k === hk) + 1; out.siraN = sira.length;
      out.yuksekKat = out.medyanTlM2 > 0 ? out.daireTlM2 / out.medyanTlM2 : 0;
    } else if (kis) {
      const ok = pay.filter(it => m2Of(it) > 0);
      const sKwh = ok.reduce((a, it) => a + kwhOf(it), 0), sM2 = ok.reduce((a, it) => a + m2Of(it), 0), sIs = ok.reduce((a, it) => a + isinmaOf(it), 0);
      const m2 = m2Of(hedef), kwh = kwhOf(hedef);
      out.olcu = 'kWh';
      out.binaKwh = Math.round(sKwh); out.binaM2 = r1(sM2);
      out.kwhM2 = sM2 > 0 ? sKwh / sM2 : 0;
      out.tlM2 = sM2 > 0 ? sIs / sM2 : 0;
      out.medyanKwhM2 = medyan(ok.map(it => kwhOf(it) / m2Of(it)));
      out.daireKwh = Math.round(kwh); out.daireM2 = m2;
      out.daireKwhM2 = m2 > 0 ? kwh / m2 : 0;
      out.beklenen = m2 > 0 && out.kwhM2 > 0 ? out.kwhM2 * m2 : 0;
      out.beklenenTl = m2 > 0 ? out.tlM2 * m2 : 0;
      out.farkYuzde = out.beklenen > 0 ? (kwh - out.beklenen) / out.beklenen * 100 : null;
      out.payKwh = sKwh > 0 ? kwh / sKwh * 100 : 0; out.payM2 = sM2 > 0 ? m2 / sM2 * 100 : 0;
      const sira = ok.map(it => ({ k: keyOf(it), v: kwhOf(it) / m2Of(it) })).sort((a, b) => b.v - a.v);
      out.sira = sira.findIndex(x => x.k === hk) + 1; out.siraN = sira.length;
      const benzer = ok.filter(it => keyOf(it) !== hk && m2 > 0 && Math.abs(m2Of(it) - m2) <= m2 * es.benzer / 100);
      if (benzer.length >= es.benzerMin) { const bk = benzer.reduce((a, it) => a + kwhOf(it), 0) / benzer.length; out.benzer = { n: benzer.length, ortKwh: Math.round(bk), farkYuzde: bk > 0 ? (kwh - bk) / bk * 100 : null }; }
      out.yuksekKat = out.medyanKwhM2 > 0 ? out.daireKwhM2 / out.medyanKwhM2 : 0;
    } else {
      // yaz: ısıtma yok → sıcak su m³ (daire başı ortalama) üzerinden
      const m3 = pay.map(it => pos(it.kHotM3)), top = m3.reduce((a, b) => a + b, 0), ort = pay.length ? top / pay.length : 0, v = pos(hedef.kHotM3);
      out.olcu = 'm³'; out.daireHotM3 = r2(v); out.ortHotM3 = r2(ort); out.medyanHotM3 = r2(medyan(m3));
      out.beklenen = ort; out.farkYuzde = ort > 0 ? (v - ort) / ort * 100 : null; out.payHot = top > 0 ? v / top * 100 : 0;
      const sira = pay.map(it => ({ k: keyOf(it), v: pos(it.kHotM3) })).sort((a, b) => b.v - a.v); out.sira = sira.findIndex(x => x.k === hk) + 1; out.siraN = sira.length;
    }
    // su (her mevsim): sıcak + soğuk m³ ortalamaya göre
    const su = pay.map(it => pos(it.kHotM3) + pos(it.kColdM3)), suOrt = pay.length ? su.reduce((a, b) => a + b, 0) / pay.length : 0;
    out.su = { daire: r2(pos(hedef.kHotM3) + pos(hedef.kColdM3)), sicak: r2(pos(hedef.kHotM3)), soguk: r2(pos(hedef.kColdM3)), ort: r2(suOrt), medyanSicak: r2(medyan(pay.map(it => pos(it.kHotM3)))) };
    return out;
  }

  // v7.14.1 Binanın bu dönemki toplam gideri ve kalem dağılımı; dairenin payı ve m²'ye göre beklenen tutarla karşılaştırma.
  // Kişisel veri yok: yalnız bina toplamları ve ortalamalar.
  const KALEM = [['isinma', 'Isınma (tüketime göre)', it => pos(it.kIsinma)], ['ortakKul', 'Ortak kullanım (m²\'ye göre)', it => pos(it.kOrtakKul)], ['fark', 'Asgari ısınma fark bedeli', it => pos(it.kFark)],
    ['sicak', 'Sıcak su', it => pos(it.kSicak)], ['soguk', 'Soğuk su', it => pos(it.kSoguk)], ['diger', 'Ortak gider / diğer', it => pos(it.kDiger) + pos(it.kYazGaz)], ['hizmet', 'Hizmet bedeli', it => pos(it.kHizmet)]];
  function tutarKiyas(items, hedef, det) {
    const pay = items.filter(it => pos(it.totalCost) > 0), n = pay.length;
    const top = pay.reduce((a, it) => a + pos(it.totalCost), 0), sM2 = pay.reduce((a, it) => a + m2Of(it), 0), m2 = m2Of(hedef), dt = pos(hedef.totalCost);
    const payM2 = sM2 > 0 && m2 > 0 ? m2 / sM2 * 100 : null;
    const out = { binaToplam: r2(top), daireSayisi: n, binaM2: r1(sM2), ortDaire: n ? r2(top / n) : 0, daireToplam: r2(dt), payTutar: top > 0 ? dt / top * 100 : 0, payM2,
      payEsit: n ? 100 / n : 0, tlM2: sM2 > 0 ? top / sM2 : 0, daireTlM2: m2 > 0 ? dt / m2 : 0 };
    out.beklenen = payM2 != null ? r2(top * payM2 / 100) : null;
    out.farkYuzde = out.beklenen > 0 ? (dt - out.beklenen) / out.beklenen * 100 : null;
    out.ortFarkYuzde = out.ortDaire > 0 ? (dt - out.ortDaire) / out.ortDaire * 100 : null;
    const sira = pay.map(it => ({ k: keyOf(it), v: m2Of(it) > 0 ? pos(it.totalCost) / m2Of(it) : pos(it.totalCost) })).sort((a, b) => b.v - a.v); out.sira = sira.findIndex(x => x.k === keyOf(hedef)) + 1; out.siraN = sira.length;
    out.kalem = KALEM.map(([id, ad, f]) => {
      const b = pay.reduce((a, it) => a + f(it), 0), d = f(hedef); if (!(b > 0.004) && !(d > 0.004)) return null;
      const bek = payM2 != null ? b * payM2 / 100 : null;
      return { id, ad, bina: r2(b), binaPay: top > 0 ? b / top * 100 : 0, daire: r2(d), dairePay: b > 0 ? d / b * 100 : 0, beklenen: bek != null ? r2(bek) : null, farkYuzde: bek > 0.004 ? (d - bek) / bek * 100 : null };
    }).filter(Boolean);
    det = det || {};
    const g = k => { const v = num(det[k]); return v > 0 ? r2(v) : null; };
    out.fatura = { dogalgaz: g('fuelInvoice'), isitma: g('heatingAmount'), sicakSuIsitma: g('hotWaterHeatingAmount'), ortakKullanim: g('sharedUsageAmount'), kwh: g('totalEnergyConsumption') };
    return out;
  }

  // v7.17 Dairenin kendi değerleri ↔ benzer m²'deki daireler (±%benzer, en az benzerMin daire; yoksa bütün bina)
  function benzerKiyas(items, hedef, es) {
    const hk = keyOf(hedef), m2 = m2Of(hedef), ok = items.filter(it => keyOf(it) !== hk && (pos(it.totalCost) > 0 || m2Of(it) > 0));
    let grup = m2 > 0 ? ok.filter(it => m2Of(it) > 0 && Math.abs(m2Of(it) - m2) <= m2 * es.benzer / 100) : [], tur = 'benzer';
    if (grup.length < es.benzerMin) { grup = ok; tur = 'bina'; }
    const n = grup.length, ort = f => n ? grup.reduce((a, it) => a + f(it), 0) / n : null, kwhVar = items.some(it => kwhOf(it) > 0);
    const satir = (id, ad, birim, sz, o, d) => ({ id, ad, birim, siz: sz, ort: o, farkYuzde: o > 0 && sz != null ? (sz - o) / o * 100 : null, d: d == null ? 0 : d });
    const L = [satir('m2', 'Daire büyüklüğü', 'm²', m2 || null, ort(m2Of), 0)];
    if (kwhVar) { L.push(satir('kwh', 'Isınma tüketimi', 'kWh', kwhOf(hedef), ort(kwhOf), 0)); L.push(satir('kwhM2', 'm² başına ısınma', 'kWh/m²', m2 > 0 ? kwhOf(hedef) / m2 : null, ort(it => m2Of(it) > 0 ? kwhOf(it) / m2Of(it) : 0), 1)); }
    else L.push(satir('isinmaM2', 'm² başına ısınma payı', '₺/m²', m2 > 0 ? isinmaOf(hedef) / m2 : null, ort(it => m2Of(it) > 0 ? isinmaOf(it) / m2Of(it) : 0), 2));
    L.push(satir('sicak', 'Sıcak su', 'm³', pos(hedef.kHotM3), ort(it => pos(it.kHotM3)), 2));
    L.push(satir('soguk', 'Soğuk su', 'm³', pos(hedef.kColdM3), ort(it => pos(it.kColdM3)), 2));
    return { tur, n, aralik: es.benzer, satir: L };
  }
  // v7.17 Eşik üstü kullanım: kalorimetre > kwhUst kWh, sıcak su > sicakUst m³, soğuk su > sogukUst m³ (dönem başına). Yalnız yönetim raporu / iç not.
  function esikListe(items, es) {
    const kwhVar = items.some(it => kwhOf(it) > 0);
    return items.map(it => {
      const asim = [];
      if (kwhVar && kwhOf(it) > es.kwhUst) asim.push(`Isınma ${sayi(kwhOf(it))} kWh > ${sayi(es.kwhUst)}`);
      if (pos(it.kHotM3) > es.sicakUst) asim.push(`Sıcak su ${sayi(pos(it.kHotM3), 2)} m³ > ${sayi(es.sicakUst)}`);
      if (pos(it.kColdM3) > es.sogukUst) asim.push(`Soğuk su ${sayi(pos(it.kColdM3), 2)} m³ > ${sayi(es.sogukUst)}`);
      return asim.length ? { key: keyOf(it), block: it.block || '', no: it.no != null ? it.no : '', m2: m2Of(it), kwh: kwhVar ? Math.round(kwhOf(it)) : null, sicak: r2(pos(it.kHotM3)), soguk: r2(pos(it.kColdM3)), asim } : null;
    }).filter(Boolean).sort((a, b) => String(a.block).localeCompare(String(b.block), 'tr') || (+a.no - +b.no));
  }

  // Geçmiş (kurgu 4.7): kışta önce son N ısınma dönemi ortalaması, yoksa geçen yılın aynı dönemi; hiçbiri yoksa yok.
  const kodYil = (code, d) => { const m = /^(\d{4})-(\d{2})/.exec(String(code || '')); return m ? `${+m[1] + d}-${m[2]}` : null; };
  function gecmisKiyas(donem, gecmis, hedefKey, es) {
    const ayni = (gecmis || []).filter(g => g && g.items && String(g.code) < String(donem.code));
    const bul = g => g.items.find(it => keyOf(it) === hedefKey);
    const olcu = it => donem.kis ? kwhOf(it) : pos(it.kHotM3);
    const out = { yontem: null, donemler: [], ort: null, farkYuzde: null };
    const mevsim = ayni.filter(g => !!g.kis === !!donem.kis).map(g => ({ g, it: bul(g) })).filter(x => x.it && olcu(x.it) > 0).slice(0, es.gecmisN);
    if (donem.kis && mevsim.length) {
      out.yontem = `son ${mevsim.length} ısınma dönemi ortalaması`;
      out.donemler = mevsim.map(x => ({ code: x.g.code, ad: x.g.name || x.g.code, deger: Math.round(olcu(x.it)) }));
    } else {
      const gy = ayni.find(g => g.code === kodYil(donem.code, -1)), it = gy && bul(gy);
      if (it && olcu(it) > 0) { out.yontem = 'geçen yılın aynı dönemi'; out.donemler = [{ code: gy.code, ad: gy.name || gy.code, deger: Math.round(olcu(it) * (donem.kis ? 1 : 100)) / (donem.kis ? 1 : 100) }]; }
      else if (!donem.kis && mevsim.length) { out.yontem = `son ${mevsim.length} yaz dönemi ortalaması`; out.donemler = mevsim.map(x => ({ code: x.g.code, ad: x.g.name || x.g.code, deger: r2(olcu(x.it)) })); }
    }
    if (out.donemler.length) {
      out.ort = out.donemler.reduce((a, d) => a + d.deger, 0) / out.donemler.length;
      const hedefIt = donem.items.find(it => keyOf(it) === hedefKey), cur = hedefIt ? olcu(hedefIt) : 0;
      out.farkYuzde = out.ort > 0 ? (cur - out.ort) / out.ort * 100 : null;
      out.sicrama = out.farkYuzde != null && out.farkYuzde > es.sicrama;
    }
    // binanın kendi değişimi (hava etkisinin dolaylı göstergesi): aynı karşılaştırma dönemlerinde bina toplamı
    if (out.donemler.length) {
      const top = g => (g.items || []).reduce((a, it) => a + olcu(it), 0);
      const gs = out.donemler.map(d => ayni.find(g => g.code === d.code)).filter(Boolean);
      const ortB = gs.length ? gs.reduce((a, g) => a + top(g), 0) / gs.length : 0, curB = top(donem);
      out.binaFarkYuzde = ortB > 0 ? (curB - ortB) / ortB * 100 : null;
    }
    return out;
  }

  // v7.15 Son 12 ay: dairenin her dönemdeki faturası, binadaki payı ve m² payı; yıllık özet ve dikkat çeken aylar
  function yillik(donem, gecmis, hedefKey) {
    const bas = kodYil(donem.code, -1);
    const list = [donem].concat((gecmis || []).filter(g => g && g.items && String(g.code) < String(donem.code) && (!bas || String(g.code) >= bas)));
    const satir = list.map(g => {
      const it = g.items.find(x => keyOf(x) === hedefKey); if (!it) return null;
      const pay = g.items.filter(x => pos(x.totalCost) > 0), top = pay.reduce((a, x) => a + pos(x.totalCost), 0), sM2 = pay.reduce((a, x) => a + m2Of(x), 0), m2 = m2Of(it), dt = pos(it.totalCost);
      const sKwh = pay.reduce((a, x) => a + kwhOf(x), 0);
      return { code: g.code, ad: g.name || g.code, kis: !!g.kis, daire: r2(dt), isinma: r2(isinmaOf(it)), kwh: kwhOf(it) > 0 ? Math.round(kwhOf(it)) : null, sicakM3: r2(pos(it.kHotM3)),
        bina: r2(top), binaOrt: pay.length ? r2(top / pay.length) : 0, payTutar: top > 0 ? dt / top * 100 : 0, payM2: sM2 > 0 && m2 > 0 ? m2 / sM2 * 100 : null, payKwh: sKwh > 0 && kwhOf(it) > 0 ? kwhOf(it) / sKwh * 100 : null };
    }).filter(Boolean).sort((a, b) => String(a.code).localeCompare(String(b.code)));
    if (!list.length || !satir.length) return null;
    const toplam = r2(satir.reduce((a, x) => a + x.daire, 0)), binaToplam = r2(satir.reduce((a, x) => a + x.bina, 0));
    const payOrt = binaToplam > 0 ? toplam / binaToplam * 100 : 0, m2 = satir.find(x => x.payM2 != null);
    const enYuksek = satir.reduce((a, x) => (!a || x.daire > a.daire ? x : a), null);
    satir.forEach(x => { x.not = x.payM2 != null && x.payTutar > x.payM2 * 1.3 ? 'payınız m² payınızın belirgin üstünde' : (x.payM2 != null && x.payTutar < x.payM2 * 0.7 ? 'payınız m² payınızın belirgin altında' : ''); });
    const kis = satir.filter(x => x.kis), yuksekAy = satir.filter(x => x.not.includes('üstünde'));
    // v7.16 aylık birim fiyatlar ve değişim nedeni (bina düzeyi; daireden bağımsız)
    const bf = list.map(g => ({ g, f: birimFiyat(g) })).sort((a, b) => String(a.g.code).localeCompare(String(b.g.code)));
    const fiyat = bf.map((x, i) => {
      const o = { code: x.g.code, ad: x.g.name || x.g.code, kis: !!x.g.kis, gaz: x.f.gaz, kwhTl: x.f.kwh, ortakM2: x.f.ortakM2, binaKwh: x.f.binaKwh, neden: [] };
      const p = i ? bf[i - 1] : null; if (!p) { o.neden.push('Karşılaştırma için önceki dönem yok.'); return o; }
      const yd = (a, b) => (a > 0 && b > 0) ? (a - b) / b * 100 : null, dG = yd(x.f.gaz, p.f.gaz), dK = yd(x.f.kwh, p.f.kwh), dB = yd(x.f.binaKwh, p.f.binaKwh);
      o.dGaz = dG; o.dKwh = dK; o.dBina = dB;
      if (!!x.g.kis !== !!p.g.kis) o.neden.push(x.g.kis ? 'Isınma sezonu başladı: kalorimetreler saymaya başladı, kWh başı tutar ilk ayda dengesiz olabilir.' : 'Isınma sezonu bitti: ısıtma yok, gaz sıcak suya ve m²\'ye göre dağıtılıyor.');
      if (dG != null && Math.abs(dG) >= 3) o.neden.push(`Doğalgaz birim fiyatı ${dG > 0 ? 'arttı' : 'düştü'} (${dG > 0 ? '+' : '−'}%${Math.abs(Math.round(dG))}) — tarife / zam değişikliği.`);
      if (dK != null && Math.abs(dK) >= 5 && !(dG != null && Math.abs(dK - dG) < 5)) {
        if (dB != null && dB <= -15 && dK > 0) o.neden.push(`Binada ölçülen toplam ısı azaldı (−%${Math.abs(Math.round(dB))}) ama kazanın ve boruların kayıpları azalmadı; aynı gaz daha az kWh'a bölündü, kWh başı tutar yükseldi.`);
        else if (dB != null && dB >= 15 && dK < 0) o.neden.push(`Bina daha çok ısındı (+%${Math.round(dB)}); sabit kayıplar daha çok kWh'a bölündüğü için kWh başı tutar düştü.`);
        else o.neden.push(`kWh başı tutar ${dK > 0 ? 'arttı' : 'düştü'} (${dK > 0 ? '+' : '−'}%${Math.abs(Math.round(dK))}): gazın dairelere ulaşan ısıya oranı değişti (sıcak suya giden gaz, tesisat kayıpları, okuma gün sayısı).`);
      }
      if (!o.neden.length) o.neden.push('Belirgin değişiklik yok.');
      return o;
    });
    return { bas: bas, fiyat, donemler: satir, n: satir.length, toplam, binaToplam, payOrt, payM2: m2 ? m2.payM2 : null, aylikOrt: r2(toplam / satir.length), enYuksek: enYuksek ? { ad: enYuksek.ad, tutar: enYuksek.daire } : null,
      kisN: kis.length, kisToplam: r2(kis.reduce((a, x) => a + x.daire, 0)), yuksekAyN: yuksekAy.length };
  }

  // Değişim (kurgu 4.2): bir önceki onaylı dönemle kalem kalem; tüketim etkisi = Δq·p1, fiyat etkisi = q2·Δp
  function degisim(donem, onceki, hedefKey) {
    if (!onceki) return null;
    const a = onceki.items.find(it => keyOf(it) === hedefKey), b = donem.items.find(it => keyOf(it) === hedefKey);
    if (!a || !b) return null;
    const kalem = [];
    const bol = (ad, t1, t2, q1, q2, birim) => {
      t1 = pos(t1); t2 = pos(t2); q1 = pos(q1); q2 = pos(q2);
      if (t1 < 0.005 && t2 < 0.005) return;
      const x = { ad, once: r2(t1), simdi: r2(t2), fark: r2(t2 - t1) };
      if (q1 > 0 && q2 > 0) { const p1 = t1 / q1, p2 = t2 / q2; x.tuketimEtkisi = r2((q2 - q1) * p1); x.fiyatEtkisi = r2(x.fark - x.tuketimEtkisi); x.q1 = q1; x.q2 = q2; x.birim = birim; x.p1 = p1; x.p2 = p2; }
      kalem.push(x);
    };
    bol('Isınma', a.kIsinma, b.kIsinma, a.kKwh, b.kKwh, 'kWh');
    bol('Sıcak su', a.kSicak, b.kSicak, a.kHotM3, b.kHotM3, 'm³');
    bol('Soğuk su', a.kSoguk, b.kSoguk, a.kColdM3, b.kColdM3, 'm³');
    bol('Ortak kullanım', a.kOrtakKul, b.kOrtakKul);
    bol('Asgari ısınma fark bedeli', a.kFark, b.kFark);
    bol('Ortak gider / diğer', pos(a.kDiger) + pos(a.kYazGaz), pos(b.kDiger) + pos(b.kYazGaz));
    bol('Hizmet bedeli', a.kHizmet, b.kHizmet);
    const once = pos(a.totalCost), simdi = pos(b.totalCost);
    const tuk = r2(kalem.reduce((s, k) => s + (k.tuketimEtkisi || 0), 0)), fiy = r2(kalem.reduce((s, k) => s + (k.fiyatEtkisi || 0), 0));
    const sabit = r2(kalem.filter(k => k.tuketimEtkisi == null).reduce((s, k) => s + k.fark, 0));
    return { onceCode: onceki.code, onceAd: onceki.name || onceki.code, once: r2(once), simdi: r2(simdi), fark: r2(simdi - once), tuketimEtkisi: tuk, fiyatEtkisi: fiy, sabitEtkisi: sabit, kalem, mevsimFarkli: !!onceki.kis !== !!donem.kis };
  }

  // Birim fiyatlar (kurgu 4.3): konsol özetindeki değerler; yoksa kalemlerden (tutar ÷ tüketim)
  function birimFiyat(d) {
    if (!d) return null;
    const det = d.det || {}, its = d.items || [];
    const pick = (...ks) => { for (const k of ks) { const v = num(det[k]); if (v > 0) return v; } return null; };
    const sKwh = its.reduce((a, it) => a + kwhOf(it), 0), sIs = its.reduce((a, it) => a + isinmaOf(it), 0), sM2 = its.reduce((a, it) => a + m2Of(it), 0), sOk = its.reduce((a, it) => a + pos(it.kOrtakKul), 0);
    return {
      gaz: pick('fuelUnitPrice'),
      kwh: sKwh > 0 ? sIs / sKwh : null,
      ortakM2: pick('sharedUsagePerSquareMeter') || (sM2 > 0 && sOk > 0 ? sOk / sM2 : null),
      su: pick('waterUnitPrice'),
      binaKwh: sKwh > 0 ? Math.round(sKwh) : pick('totalEnergyConsumption')
    };
  }
  function birimDegisim(cur, prev) {
    if (!cur || !prev) return null;
    const ad = { gaz: 'Doğalgaz birim fiyatı (₺/m³)', kwh: 'Isınmada kWh başına tutar', ortakM2: 'Ortak kullanım m² tutarı', su: 'Su birim fiyatı (₺/m³)' };
    const liste = Object.keys(ad).filter(k => cur[k] > 0 && prev[k] > 0).map(k => ({ id: k, ad: ad[k], once: prev[k], simdi: cur[k], yuzde: (cur[k] - prev[k]) / prev[k] * 100 }));
    liste.sort((a, b) => Math.abs(b.yuzde) - Math.abs(a.yuzde));
    return { liste, baslica: liste.length && Math.abs(liste[0].yuzde) >= 1 ? liste[0] : null, binaKwhOnce: prev.binaKwh, binaKwhSimdi: cur.binaKwh };
  }

  // Sayaç sağlığı (kurgu 4.5) — yalnız iç not
  function saglik(donem, hedef, bina, gecmis, es, sayaclar) {
    const isaret = [];
    if (donem.kis && (bina.olcu === 'tutar' ? !(isinmaOf(hedef) > 0) && bina.binaIsinma > 0 : !(kwhOf(hedef) > 0) && bina.binaKwh > 0)) isaret.push({ agir: true, d: true, kod: 'isi0', metin: 'Isınma tüketimi 0 / kalorimetre okunamamış görünüyor; konsolda yöntem seçimiyle (en düşük 15 °C ya da emsal) paylaşılmış olabilir.', dayanak: 'm11-1' });
    if (!donem.kis && !(pos(hedef.kHotM3) + pos(hedef.kColdM3) > 0) && bina.su.ort > 0) isaret.push({ agir: true, d: true, kod: 'su0', metin: 'Su tüketimi 0 — sayaç okunmamış ya da daire boş olabilir.', dayanak: 'm11-1' });
    if (gecmis && gecmis.sicrama) isaret.push({ agir: true, metin: `Ani artış: ${gecmis.yontem} ${sayi(gecmis.ort, donem.kis ? 0 : 2)} → bu dönem ${donem.kis ? sayi(kwhOf(hedef)) + ' kWh' : sayi(pos(hedef.kHotM3), 2) + ' m³'} (↑ ${yuzde(gecmis.farkYuzde)}; Robot eşiği %${es.sicrama}).`, dayanak: 'm6' });
    if (donem.kis && bina.yuksekKat >= es.yuksekKat) isaret.push({ agir: false, metin: `m² başına ${bina.olcu === 'tutar' ? 'ısınma tutarı' : 'tüketim'} bina medyanının ${sayi(bina.yuksekKat, 1)} katı (Robot "yüksek" eşiği ${es.yuksekKat} kat).`, dayanak: 'm6' });
    const hs = pos(hedef.kHotM3), hm = bina.su.medyanSicak;
    if (hm > 0 && hs > Math.max(es.sayacKat * hm, es.sayacM3)) isaret.push({ agir: true, metin: `Sıcak su ${sayi(hs, 2)} m³ — bina medyanının ${sayi(hs / hm, 1)} katı; sayaç / okuma hatası şüphesi.`, dayanak: 'm6' });
    if (hs > 0 && pos(hedef.kColdM3) > 0 && hs > 3 * pos(hedef.kColdM3) && hs > 5) isaret.push({ agir: false, metin: `Sıcak su (${sayi(hs, 2)} m³) soğuk sudan (${sayi(pos(hedef.kColdM3), 2)} m³) olağan dışı fazla.`, dayanak: 'm6' });
    ['totalCost', 'heatingCost', 'hotWaterCost', 'coldWaterCost', 'otherCost'].forEach(k => { const v = num(hedef[k]); if (v < 0 || Object.is(v, -0)) isaret.push({ agir: true, d: true, metin: `Eksi tutar (${k}: ${tl(v)}) — faturada eksi kalem olamaz; paylaşım yeniden kontrol edilmeli.`, dayanak: null }); });
    (sayaclar || []).forEach(c => {
      const t = c.lastReadingDate || c.readingDate || c.lastValueDate; if (!t || !donem.bitis) return;
      const gun = (new Date(donem.bitis) - new Date(t)) / 864e5;
      if (gun > 45) isaret.push({ agir: false, metin: `Sayaç ${c.counterNo || ''} son okuma tarihi (${String(t).slice(0, 10)}) dönem sonundan ${Math.round(gun)} gün önce.`, dayanak: 'm5-3' });
    });
    return isaret;
  }

  // Durum (kurgu 4.7): D > C' > C > B2 > B1 > A
  function durumBul(veri) {
    const { bina, gecmis, eksik, saglikIsaret } = veri, es = veri.esik;
    if (eksik.length || saglikIsaret.some(x => x.d)) return 'D';
    if (gecmis && gecmis.sicrama) return 'Cp';
    const f = bina.farkYuzde;
    if (f == null) return 'D';
    if (f > es.b2) return 'C';
    if (f > es.b1) return 'B2';
    if (f > es.a) return 'B1';
    return 'A';
  }
  const DURUM_AD = { A: 'A — Normal', B1: 'B1 — Biraz yüksek', B2: 'B2 — Yüksek', C: 'C — Teknik inceleme', Cp: 'C′ — Ani artış', D: 'D — İnceleme bekliyor' };
  const DURUM_PLAN = { A: 'Uygun / açıklanabilir', B1: 'Uygun / açıklanabilir', B2: 'Uygun / açıklanabilir', C: 'İnceleme gerekli', Cp: 'Saha müdahalesi', D: 'İnceleme gerekli' };

  /* v7.26 Sayaç görseli + endeks kontrolü. Görseli OKUAI okumaz (dış yapay zekâ yok): personel görselden okuduğu endeksi yazar,
     OKUAI bunu konsoldaki son endeksle karşılaştırır. Sonuç "görselden okunan, personel girişi" olarak etiketlenir; konsol verisi gibi sunulmaz.
     gv: { tur:'kalori'|'sicak'|'soguk'|'diger', endeks:Number, seri?:String, tarih?:'YYYY-MM-DD', dosya?:String } */
  const ENDEKS_TOL = { kalori: 1, sicak: 0.05, soguk: 0.05, diger: 1 };
  const ENDEKS_TUR = { kalori: ['Kalorimetre (ısı sayacı)', /kalori|isi/], sicak: ['Sıcak su sayacı', /sicak/], soguk: ['Soğuk su sayacı', /soguk/], diger: ['Sayaç', null] };
  const seriN = x => String(x == null ? '' : x).toUpperCase().replace(/[^A-Z0-9]/g, '');
  const sayacAdi = c => c.counterTypeName || (c.counterType && c.counterType.name) || '';
  // v8.0.1: seri no karşılaştırması — büyük / küçük harf, boşluk, tire ve baştaki sıfırlar fark sayılmaz (konsol.js normSerial ile aynı)
  const seriEs = (a, b) => { const x = seriN(a).replace(/^0+/, ''), y = seriN(b).replace(/^0+/, ''); return !!x && x === y; };
  /* v8.0.1 seri no kontrolü (personel girişi ↔ konsol): görselde okunan seri no, dairenin konsoldaki sayaçlarıyla karşılaştırılır.
     durum: 'uyumlu' (seçilen tipte eşleşti) · 'baska-tip' (başka tipteki sayaçla eşleşti — tip yanlış seçilmiş olabilir) · 'uyumsuz' (konsolda bu seri yok)
     · 'kayitsiz' (konsolda bu tipte sayaç yok) · 'seri-yok' (konsoldaki sayacın seri numarası boş). Seri girilmediyse null. Hesap yok, konsola gitmez. */
  function seriKontrol(seri, sayaclar, turKod) {
    if (!seriN(seri)) return null;
    const tur = ENDEKS_TUR[turKod] ? turKod : 'diger', tAd = ENDEKS_TUR[tur][0], re = ENDEKS_TUR[tur][1], tum = sayaclar || [];
    const adaylar = tum.filter(c => !re || re.test(norm(sayacAdi(c)))), konsol = adaylar.map(c => String(c.counterNo || '').trim()).filter(Boolean);
    const es = adaylar.find(c => seriEs(c.counterNo, seri));
    if (es) return { seri: String(seri).trim(), durum: 'uyumlu', uyari: false, konsol, metin: `Seri no konsoldaki ${tAd.toLocaleLowerCase('tr-TR')} ile eşleşti (${es.counterNo}).` };
    const baska = tum.find(c => seriEs(c.counterNo, seri));
    if (baska) return { seri: String(seri).trim(), durum: 'baska-tip', uyari: true, konsol, metin: `Bu seri no (${seri}) konsolda bu dairenin "${sayacAdi(baska) || 'başka tip'}" sayacı olarak kayıtlı — "Hangi sayaç" seçimini kontrol edin.` };
    if (!adaylar.length) return { seri: String(seri).trim(), durum: 'kayitsiz', uyari: true, konsol, metin: `Konsolda bu dairede ${tAd.toLocaleLowerCase('tr-TR')} kaydı yok; seri no (${seri}) karşılaştırılamadı.` };
    if (!konsol.length) return { seri: String(seri).trim(), durum: 'seri-yok', uyari: true, konsol, metin: `Konsoldaki ${tAd.toLocaleLowerCase('tr-TR')} kaydında seri no boş; görseldeki seri no (${seri}) doğrulanamadı.` };
    return { seri: String(seri).trim(), durum: 'uyumsuz', uyari: true, konsol, metin: `Seri no uyuşmuyor: görselde ${seri}, konsolda ${konsol.join(' / ')}. Sayaç değişmiş ya da konsol kaydı yanlış olabilir — sahada teyit edin.` };
  }
  // v7.27: seçilen sayaç tipine göre konsoldaki sayaçların son değeri (görsel alanında gösterilir; hesap yok, konsol değeri aynen)
  function sayacSon(sayaclar, turKod) {
    const tur = ENDEKS_TUR[turKod] ? turKod : 'diger', re = ENDEKS_TUR[tur][1];
    return (sayaclar || []).filter(c => !re || re.test(norm(sayacAdi(c)))).map(c => {
      const k = c.lastValue, v = typeof k === 'number' ? k : num(k), t = c.lastReadingDate || c.readingDate || c.lastValueDate || null;
      return { no: c.counterNo || '', ad: sayacAdi(c), endeks: isFinite(v) && k != null && k !== '' ? v : null, tarih: t ? String(t).slice(0, 10) : null };
    });
  }
  /* v8.0.2 seri no tutmuyorsa rapor ve mahsup: sk = seriKontrol sonucu; o = { karisma: { apartmentId, block, no, counterNo, counterTypeName, ayniBlok } | null,
     hedef (dönem kalemi), items (dönem kalemleri), tur, bf (birimFiyat), donemAd, hedefSeri:[…] }. Karışma = seri no başka bir dairenin sayacı.
     Mahsup YALNIZ öneridir (konsola yazılmaz): fark × son paylaşımın birim fiyatı. Sakin metni öteki daireyi / tüketimini ANMAZ (kişisel veri, daireler arası kıyas yok). */
  function seriRapor(sk, o) {
    if (!sk || !sk.uyari) return null;
    o = o || {}; const tur = ENDEKS_TUR[o.tur] ? o.tur : 'diger', tAd = ENDEKS_TUR[tur][0], tk = tAd.toLocaleLowerCase('tr-TR'), br = tur === 'kalori' ? 'kWh' : 'm³', dg = tur === 'kalori' ? 0 : 2;
    const d = x => sayi(x, Number.isInteger(x) ? 0 : dg), adOf = x => x ? [x.block, x.no != null && x.no !== '' ? 'Daire ' + x.no : ''].filter(Boolean).join(' · ') : '';
    const tuk = it => !it ? null : tur === 'kalori' ? kwhOf(it) : tur === 'sicak' ? pos(it.kHotM3) : tur === 'soguk' ? pos(it.kColdM3) : null;
    const fy = tur === 'kalori' ? (o.bf && o.bf.kwh) : (tur === 'sicak' || tur === 'soguk') ? (o.bf && o.bf.su) : null, f4 = fy > 0 ? Math.round(fy * 10000) / 10000 : null;
    const fyaz = f4 != null ? f4.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : null;
    const hAd = adOf(o.hedef) || 'Bu daire', hSeri = (o.hedefSeri && o.hedefSeri.length ? o.hedefSeri : sk.konsol || []).join(' / ') || '—', seri = String(sk.seri || '').trim();
    const k = o.karisma, adimlar = [];
    let metin, sakin, mahsup = null;
    if (k) {
      const kAd = adOf(k) || 'başka bir daire', kIt = k.ayniBlok !== false ? (o.items || []).find(it => it.apartmentId != null && String(it.apartmentId) === String(k.apartmentId)) : null;
      const tH = tuk(o.hedef), tD = tuk(kIt), fark = tH != null && tD != null ? Math.round((tD - tH) * 1000) / 1000 : null, tol = ENDEKS_TOL[tur] || 0;
      const tutar = fark != null && f4 != null ? r2(Math.abs(fark) * f4) : null, lehine = fark == null || Math.abs(fark) <= tol ? null : fark < 0 ? 'hedef' : 'diger';
      mahsup = { birim: br, hedefKayitli: tH, hedefGercek: tD, digerKayitli: tD, digerGercek: tH, fark, birimFiyat: f4, tutar, lehine, hedefAd: hAd, digerAd: kAd, digerAbone: k.apartmentId != null ? String(k.apartmentId) : null };
      metin = `Seri no karışıklığı: ${hAd} dairesinde fotoğraflanan ${tk} (seri ${seri}) konsolda ${kAd}${k.apartmentId != null ? ' (abone ' + k.apartmentId + ')' : ''} dairesine kayıtlı${k.counterTypeName ? ' (' + k.counterTypeName + ')' : ''}; ${hAd} dairesine konsolda kayıtlı sayaç: ${hSeri}. İki dairenin sayaçları yer değiştirmiş ya da kayıtları karışmış olabilir.`;
      adimlar.push(`Sahada teyit: ${hAd} dairesindeki sayacın seri no'su (${seri}) ve ${kAd} dairesindeki sayacın seri no'su (konsoldaki kayda göre ${hSeri} olmalı) fotoğrafla doğrulanır.`);
      adimlar.push(`Konsolda düzeltme: ${seri} seri no'lu sayaç ${hAd} dairesine, ${hSeri} seri no'lu sayaç ${kAd} dairesine bağlanır (sayaç–daire eşleşmesi; yetkili personel).`);
      if (tH != null && tD != null) adimlar.push(`Bu dönem${o.donemAd ? ' (' + o.donemAd + ')' : ''}: ${hAd} dairesine ${d(tH)} ${br} yazılmış, kendi sayacına göre tüketimi ${d(tD)} ${br}; ${kAd} dairesine ${d(tD)} ${br} yazılmış, kendi sayacına göre tüketimi ${d(tH)} ${br} (sayaçlar yer değiştirmişse).`);
      else adimlar.push(`Bu dönem: ${kAd} dairesi ${k.ayniBlok === false ? 'başka blokta' : 'bu dönemin paylaşımında bulunamadı'}; iki dairenin bu dönemki ${br} değerleri o bloğun / dönemin kaydından alınıp karşılaştırılır.`);
      if (lehine && tutar != null) adimlar.push(`Mahsup: fark ${d(Math.abs(fark))} ${br} × ${fyaz} ₺/${br} (son paylaşımın birim fiyatı) = ${tl(tutar)}. ${lehine === 'hedef' ? hAd + ' fazla ödemiştir: ' + tl(tutar) + ' gelecek dönem paylaşımında bu daireden düşülür, ' + kAd + ' dairesine eklenir' : hAd + ' eksik ödemiştir: ' + tl(tutar) + ' gelecek dönem paylaşımında bu daireye eklenir, ' + kAd + ' dairesinden düşülür'}; bina toplamı değişmez.${tur === 'sicak' ? ' Yalnız suyun bedeli; sıcak suyun ısıtma payı ayrıca hesaplanır.' : ''}`);
      else if (fark != null && !lehine) adimlar.push(`Mahsup: bu dönem iki dairenin tüketimi aynı (fark ${d(Math.abs(fark))} ${br}); tutar farkı yok, yalnız kayıt düzeltilir.`);
      else if (fark != null) adimlar.push(`Mahsup: fark ${d(Math.abs(fark))} ${br}; son paylaşımın birim fiyatı bulunamadı — tutar konsoldaki birim fiyatla hesaplanıp iki daire arasında ters yönde mahsup edilir.`);
      sakin = `Dairenizde fotoğraflanan ${tk} seri numarası, konsolda dairenize kayıtlı sayaçla eşleşmemektedir; sayaç kayıtlarının başka bir daireyle karışmış olabileceği görülmüştür. Sayaç kayıtları sahada teyit edilecektir; kaydın yanlış olduğu doğrulanırsa dairenize yansıyan fark bir sonraki dönem paylaşımında mahsup edilecek ve sonuç size yazılı olarak bildirilecektir.`;
    } else {
      metin = sk.metin;
      adimlar.push(`Sahada teyit: ${hAd} dairesindeki sayacın seri no'su fotoğrafla doğrulanır (görselde ${seri || '—'}, konsolda ${hSeri}).`);
      if (sk.durum === 'baska-tip') adimlar.push('Sayaç tipi kontrol edilir: seri no bu dairenin başka tipteki sayacına ait; OKUAI\'de "Hangi sayaç" doğru seçilip yeniden yorumlanır.');
      else adimlar.push(`Sayaç değiştiyse konsolda yeni sayaç kaydı açılır (seri ${seri || '—'}, montaj tarihi, ilk endeks) ve eski sayaç kapatılır; konsol kaydı yanlışsa seri no düzeltilir.`);
      adimlar.push(`Mahsup: değişim tarihinden bu yana eski sayaca yazılan okumalar yeni sayacın endeksine göre yeniden hesaplanır; fark (${br}) × son paylaşımın birim fiyatı${fyaz ? ' (' + fyaz + ' ₺/' + br + ')' : ''} kadar tutar gelecek dönem paylaşımında daire lehine düşülür ya da eklenir.`);
      sakin = `Dairenizde fotoğraflanan ${tk} seri numarası, konsolda dairenize kayıtlı sayaçla eşleşmemektedir. Sayaç kaydı sahada teyit edilecektir; kaydın yanlış olduğu doğrulanırsa dairenize yansıyan fark bir sonraki dönem paylaşımında mahsup edilecek ve sonuç size yazılı olarak bildirilecektir.`;
    }
    adimlar.push('Önceki dönemler: kaydın yanlış olduğu ilk dönem (sayaç montaj / değişim tarihi) bulunur; o tarihten bu yana her dönem için aynı fark hesaplanıp mahsuba eklenir.');
    adimlar.push(k ? 'İki daireye de yazılı bilgi verilir; mahsup sonraki paylaşımda "sayaç kaydı düzeltmesi" olarak gösterilir.' : 'Daireye yazılı bilgi verilir; mahsup sonraki paylaşımda "sayaç kaydı düzeltmesi" olarak gösterilir.');
    return { durum: k ? 'karisma' : sk.durum, seri, turAd: tAd, konsolSeri: hSeri, karisma: k ? { ad: adOf(k), abone: k.apartmentId != null ? String(k.apartmentId) : null, counterNo: k.counterNo || '', tip: k.counterTypeName || '', ayniBlok: k.ayniBlok !== false } : null,
      mahsup, adimlar, metin, sakin, isaret: { agir: true, kod: 'seri', metin: 'Sayaç seri no (personel girişi): ' + metin, dayanak: 'm6' } };
  }
  function endeksKontrol(gv, sayaclar, bf) {
    if (!gv || gv.endeks == null || gv.endeks === '') return null;
    const e = typeof gv.endeks === 'number' ? gv.endeks : num(gv.endeks); if (!isFinite(e)) return null;
    const tur = ENDEKS_TUR[gv.tur] ? gv.tur : 'diger', tAd = ENDEKS_TUR[tur][0], re = ENDEKS_TUR[tur][1], tol = ENDEKS_TOL[tur];
    const adaylar = (sayaclar || []).filter(c => !re || re.test(norm(sayacAdi(c))));
    const sn = seriN(gv.seri);
    let c = sn ? adaylar.find(x => seriEs(x.counterNo, gv.seri)) || null : null, seriUyumsuz = false;
    if (!c && adaylar.length === 1) { c = adaylar[0]; if (sn && !seriEs(c.counterNo, gv.seri)) seriUyumsuz = true; }
    const gor = { endeks: e, seri: gv.seri || null, tarih: gv.tarih || null, dosya: gv.dosya || null };
    const bos = (sonuc, metin, govde, soz) => ({ sonuc, tur, turAd: tAd, gorsel: gor, konsol: null, fark: null, tol, agir: false, metin, sakin: govde + (soz ? ' ' + soz : ''), sakinBilgi: govde, isaret: { agir: false, metin: 'Sayaç görseli: ' + metin, dayanak: null } });
    if (!adaylar.length) return bos('yok', `${tAd} için konsolda sayaç kaydı bulunamadı; görseldeki endeks (${sayi(e, 3)}) karşılaştırılamadı.`, `${tAd} için konsolda sayaç kaydı bulunamadığından görseldeki endeks karşılaştırılamamıştır.`, 'Kayıt teyit edildikten sonra sonuç yazılı olarak iletilecektir.');
    if (!c && sn) return Object.assign(bos('belirsiz', `Konsolda birden çok ${tAd.toLocaleLowerCase('tr-TR')} var ve görseldeki seri no (${gv.seri}) hiçbiriyle (${adaylar.map(x => x.counterNo || '—').join(' / ')}) uyuşmuyor; eşleştirilemedi.`, `Görseldeki sayaç seri numarası konsoldaki sayaç kayıtlarıyla eşleşmemektedir; kayıt sahada teyit edilecektir.`, ''), { seriUyumsuz: true });   // v8.0.1
    if (!c) return bos('belirsiz', `Konsolda birden çok ${tAd.toLocaleLowerCase('tr-TR')} var; seri numarası girilmediği için eşleştirilemedi.`, `Birden çok sayaç kaydı bulunduğundan görseldeki sayaç seri numarasıyla eşleştirme yapılması gerekmektedir.`, 'Sonuç yazılı olarak iletilecektir.');
    const kRaw = c.lastValue, k = typeof kRaw === 'number' ? kRaw : num(kRaw), kt = c.lastReadingDate || c.readingDate || c.lastValueDate || null;
    const kon = { endeks: isFinite(k) ? k : null, tarih: kt ? String(kt).slice(0, 10) : null, no: c.counterNo || '' };
    if (!isFinite(k)) return Object.assign(bos('konsolYok', `Konsolda ${c.counterNo || tAd} için son endeks değeri yok; karşılaştırılamadı.`, `Konsoldaki sayaç kaydında son endeks değeri bulunmadığından karşılaştırma yapılamamıştır.`, 'Kayıt tamamlandığında sonuç yazılı olarak iletilecektir.'), { konsol: kon });
    const fark = Math.round((e - k) * 1000) / 1000, d = x => sayi(x, Number.isInteger(x) ? 0 : 3);
    const gun = gv.tarih && kon.tarih ? (new Date(gv.tarih) - new Date(kon.tarih)) / 864e5 : null;
    let sonuc, agir = false, metin, sakin, soz = '';
    if (Math.abs(fark) <= tol) { sonuc = 'uyumlu'; metin = `Görselden okunan endeks (${d(e)}) konsoldaki son endeksle (${d(k)}) uyumlu.`; sakin = `${tAd} görselinden okunan endeks (${d(e)}) konsol kaydındaki son endeksle (${d(k)}) uyumludur.`; }
    else if (fark > 0) {
      if (gun != null && gun > 0) { sonuc = 'yeni'; metin = `Görsel konsol okumasından (${kon.tarih}) sonra çekilmiş; endeks ${d(fark)} yüksek — normal ilerleme.`; sakin = `${tAd} görselinden okunan endeks (${d(e)}), konsoldaki son okumadan (${d(k)}) sonraki bir tarihe aittir; aradaki ${d(fark)} birimlik artış sayacın ilerlemesi ile uyumludur.`; }
      else if (gun != null) { sonuc = 'tutarsiz'; agir = true; metin = `Görsel konsol okumasından önce / aynı gün çekilmiş görünüyor ama endeks ${d(fark)} yüksek (görsel ${d(e)}, konsol ${d(k)}) — tarih ya da okuma hatası.`; sakin = `${tAd} görselindeki endeks (${d(e)}), konsoldaki son okuma (${d(k)}) ile tarih açısından tutarsız görünmektedir.`; soz = 'Sayaç ve okuma kaydı için teknik kontrol planlanmıştır, sonuç yazılı olarak iletilecektir.'; }
      else { sonuc = 'yuksek'; metin = `Görseldeki endeks (${d(e)}) konsoldakinden (${d(k)}) ${d(fark)} yüksek. Görselin tarihi girilmedi: görsel okumadan sonra çekildiyse normal; değilse konsol endeksi eksik / hatalı olabilir.`; sakin = `${tAd} görselinden okunan endeks (${d(e)}), konsoldaki son endeksten (${d(k)}) ${d(fark)} birim fazladır.`; soz = 'Görselin çekim tarihi teyit edilecek ve sonuç yazılı olarak iletilecektir.'; }
    } else {
      if (gun != null && gun < 0) { sonuc = 'eski'; metin = `Görsel konsol okumasından (${kon.tarih}) önce çekilmiş; endeks ${d(Math.abs(fark))} düşük — beklenen.`; sakin = `${tAd} görselindeki endeks (${d(e)}), konsoldaki son okumadan (${d(k)}) önceki bir tarihe aittir; aradaki fark sayacın ilerlemesi ile uyumludur.`; }
      else { sonuc = 'dusuk'; agir = true; metin = `Görseldeki endeks (${d(e)}) konsoldakinden (${d(k)}) ${d(Math.abs(fark))} düşük — endeks geriye gitmez: konsol okuması hatalı, görsel yanlış okunmuş ya da sayaç değişmiş / sıfırlanmış olabilir.`; sakin = `${tAd} görselinden okunan endeks (${d(e)}), konsoldaki son endeksten (${d(k)}) ${d(Math.abs(fark))} birim düşüktür.`; soz = 'Sayaç endeksinin geriye gitmesi beklenmediğinden sayaç ve okuma kaydı için teknik kontrol planlanmıştır; sonuç yazılı olarak iletilecektir.'; }
    }
    // Mahsup (daire lehine): görseldeki endeks konsoldakinden küçükse konsol fazla saymıştır; fark, son paylaşımın birim fiyatıyla gelecek dönem paylaşımında düşülür
    let mahsup = null, mahsupS = '';
    if (sonuc === 'dusuk') {
      const br = tur === 'kalori' ? 'kWh' : 'm³', fy = tur === 'kalori' ? (bf && bf.kwh) : (tur === 'sicak' || tur === 'soguk') ? (bf && bf.su) : null, miktar = Math.abs(fark);
      const f4 = fy > 0 ? Math.round(fy * 10000) / 10000 : null, tutar = f4 != null ? r2(miktar * f4) : null, fyaz = f4 != null ? f4.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) : null;
      mahsup = { yon: 'daire lehine', birim: br, miktar, birimFiyat: f4, tutar, not: tur === 'sicak' ? 'Yalnız suyun bedeli; sıcak suyun ısıtma payı hariç.' : (f4 == null ? 'Son paylaşımın birim fiyatı bulunamadı.' : '') };
      metin += tutar != null ? ` Mahsup (daire lehine): ${d(miktar)} ${br} × ${fyaz} ₺/${br} = ${tl(tutar)} — son paylaşımın birim fiyatıyla gelecek dönem paylaşımında düşülür.${mahsup.not ? ' ' + mahsup.not : ''}` : ` Mahsup: ${d(miktar)} ${br} fazla sayılmış; ${mahsup.not}`;
      mahsupS = tutar != null ? ` Görseldeki endeksin doğrulanması halinde, aradaki ${d(miktar)} ${br} fark bir sonraki dönem paylaşımında son paylaşımın birim fiyatı (${fyaz} ₺/${br}) üzerinden ${tl(tutar)} tutarında mahsup edilecektir.` : ` Görseldeki endeksin doğrulanması halinde, aradaki ${d(miktar)} ${br} fark bir sonraki dönem paylaşımında mahsup edilecektir.`;
    }
    if (seriUyumsuz) { agir = true; metin += ` Ayrıca görseldeki seri no (${gv.seri}) konsoldaki sayaç no ile (${c.counterNo}) uyuşmuyor.`; sakin += ' Ayrıca görseldeki sayaç seri numarası konsol kaydıyla eşleşmemektedir.'; soz += (soz ? ' ' : '') + 'Sayaç kontrolü planlanmıştır.'; }
    // v7.30: sakin metni iki halli — sakin: teknik kontrol / sonuç iletilecek sözü dahil; sakinBilgi: yalnız bulgu (teknik inceleme işaretli değilse bu kullanılır)
    const sakinBilgi = sakin + mahsupS; sakin = sakin + (soz ? ' ' + soz : '') + mahsupS;
    return { sonuc, tur, turAd: tAd, gorsel: gor, konsol: kon, fark, tol, agir, seriUyumsuz, mahsup, metin, sakin, sakinBilgi, isaret: { agir, metin: 'Sayaç görseli (personel girişi): ' + metin, dayanak: agir ? 'm6' : null } };
  }

  /* girdi: { hedef:{block,no} | {apartmentId}, donem:{code,name,kis,det,items,bitis?}, gecmis:[...] (yeniden eskiye), sayaclar?, beyan?:{bos}, esik? } */
  function analiz(g) {
    const es = Object.assign({}, VARSAYILAN_ESIK, g.esik || {});
    const donem = g.donem || {}, items = donem.items || [];
    const eksik = [];
    const hedef = items.find(it => (g.hedef.apartmentId != null && String(it.apartmentId) === String(g.hedef.apartmentId)) || (String(it.block || '') === String(g.hedef.block || '') && String(it.no != null ? it.no : it.fullName) === String(g.hedef.no)));
    if (!items.length) eksik.push('Seçilen dönemin daire kalemleri konsoldan okunamadı.');
    if (!hedef) { eksik.push('Daire bu dönemin paylaşımında bulunamadı.'); return { esik: es, eksik, durum: 'D', durumAd: DURUM_AD.D, plan: DURUM_PLAN.D, donem: { code: donem.code, ad: donem.name || donem.code, kis: !!donem.kis }, hedef: { block: g.hedef.block || '', no: g.hedef.no != null ? g.hedef.no : '' }, saglik: [], sayaclar: [], beyan: g.beyan || {}, gecmis: null, bina: null }; }
    if (!(m2Of(hedef) > 0)) eksik.push('Dairenin m²\'si konsolda yok — bina kıyası yapılamaz.');
    const notlar = [];
    if (donem.kis && !items.some(it => kwhOf(it) > 0)) { if (items.some(it => isinmaOf(it) > 0)) notlar.push('Konsol özetinde binanın toplam enerjisi (kWh) yok — tüketim kıyası ısınma tutarı (kalorimetreye göre dağıtılan %70) üzerinden yapıldı.'); else eksik.push('Bu dönemde binada tüketime göre dağıtılmış ısınma tutarı yok — tüketim kıyası yapılamaz.'); }
    const k = keyOf(hedef);
    const bina = binaKiyas(items, hedef, !!donem.kis, es);
    const gec = gecmisKiyas(donem, g.gecmis, k, es);
    const onceki = (g.gecmis || []).find(x => x && x.items && String(x.code) < String(donem.code)) || null;
    const deg = degisim(donem, onceki, k);
    const gy = (g.gecmis || []).find(x => x && x.code === kodYil(donem.code, -1)) || null;
    const degYil = deg && deg.mevsimFarkli && gy ? degisim(donem, gy, k) : null;
    const bfCur = birimFiyat(donem), bfPrev = birimFiyat(onceki);
    const sag = saglik(donem, hedef, bina, gec, es, g.sayaclar);
    const ek = endeksKontrol(g.gorsel, g.sayaclar, bfCur); if (ek) sag.push(ek.isaret);
    const sr = g.seri ? seriRapor(g.seri.kontrol || seriKontrol(g.seri.seri, g.sayaclar, g.seri.tur), { karisma: g.seri.karisma || null, hedef, items, tur: g.seri.tur, bf: bfCur, donemAd: donem.name || donem.code, hedefSeri: sayacSon(g.sayaclar, g.seri.tur).map(x => x.no).filter(Boolean) }) : null;   // v8.0.2
    if (sr) sag.push(sr.isaret);
    const esikL = esikListe(items, es), kendi = esikL.find(x => x.key === k);
    if (kendi) sag.push({ agir: false, metin: `Kullanım uyarı eşiği aşıldı: ${kendi.asim.join(' · ')} (dönem başına).`, dayanak: null });
    const v = { esik: es, eksik, bina, gecmis: gec, saglikIsaret: sag };
    const durum = durumBul(v);
    return {
      esik: es, eksik, durum, durumAd: DURUM_AD[durum], plan: DURUM_PLAN[durum], esikUstu: !!kendi, esikAsim: kendi ? kendi.asim : [],
      donem: { code: donem.code, ad: donem.name || donem.code, kis: !!donem.kis },
      hedef: { block: hedef.block || '', no: hedef.no != null ? hedef.no : '', m2: m2Of(hedef), apartmentId: hedef.apartmentId, abone: hedef.apartmentId != null ? String(hedef.apartmentId) : null },
      dokum: dokum(hedef), tutar: tutarKiyas(items, hedef, donem.det), benzer: benzerKiyas(items, hedef, es), esikListe: esikL, yil: yillik(donem, g.gecmis, k), notlar, bina, gecmis: gec, degisim: deg, degisimYil: degYil,
      birim: birimDegisim(bfCur, bfPrev), birimSimdi: bfCur,
      saglik: sag, endeksKontrol: ek, seri: sr, beyan: g.beyan || {}, sayaclar: (g.sayaclar || []).map(c => ({ no: c.counterNo || '', tur: c.counterTypeName || (c.counterType && c.counterType.name) || '', son: isFinite(num(c.lastValue)) ? num(c.lastValue) : null, sonTarih: String(c.lastReadingDate || '').slice(0, 10) || null }))
    };
  }

  /* ---------------- 4) Cevap + iç not (kurgu §6, plan §8.3) ---------------- */
  /* v7.31 Isı verimliliği kullanıcı önerileri: cevabın ve sakin PDF'in en altına eklenen eğitim bloğu.
     secenek: 'yok' | 'kisa' | 'standart' (varsayılan, OKUPAY metni aynen) | 'ayrintili' (standart + her madde için "Nasıl uygularım?" + sonucu görme yolu).
     Yapı döner (PDF aynı yapıyı çizer); metin cevap için düz yazıdır. */
  const VERIM_KAPSAM = ['havalandırma', 'sıcaklık', 'petek', 'vana', 'havlupan'];
  const verimSecenek = x => { const ids = B.VERIMLILIK.secenekler.map(o => o.id); return ids.includes(x) ? x : B.VERIMLILIK.varsayilan; };
  function verimlilik(secenek) {
    const sec = verimSecenek(secenek), V = B.VERIMLILIK;
    if (sec === 'yok') return null;
    return {
      secenek: sec, baslik: V.baslik, giris: sec === 'kisa' ? '' : V.giris,
      maddeler: V.maddeler.map(m => ({ no: m.no, baslik: m.baslik, metin: sec === 'kisa' ? m.kisa : m.metin, uygula: sec === 'ayrintili' ? m.uygula : '' })),
      onemli: V.onemli, sonuc: sec === 'ayrintili' ? V.sonuc : ''
    };
  }
  function verimlilikMetin(secenek) {
    const v = verimlilik(secenek); if (!v) return '';
    const g = v.maddeler.map(m => v.secenek === 'kisa' ? `• ${m.baslik}: ${m.metin}` : `${m.no}. ${m.baslik}: ${m.metin}${m.uygula ? '\n   Nasıl uygularım? ' + m.uygula : ''}`).join('\n');
    return `${v.baslik}\n${v.giris ? v.giris + '\n\n' : ''}${g}\n\nÖnemli: ${v.onemli}${v.sonuc ? '\n\n' + v.sonuc : ''}`;
  }
  function oneriSec(durum, turler) {
    const no = (B.ONERI_SECIM[durum] || []).slice(0, 3);
    return no.map(n => B.ONERI.find(o => o.no === n)).filter(Boolean);
  }
  /* v7.26 Sakine giden metinlerin dili (tek yerde): sonuç odaklı, teknik, açıklayıcı, kurumsal.
     Faturanın geçerliliği ya da ödeme süreci hakkında karar / vaat içermez; "inceleme başlattık", "kesin değerlendirme yapmıyoruz",
     "kesinleşmiş saymıyoruz" türü söyleyiş kullanılmaz. Başka dairelerle kıyas yok: dayanak dairenin kendi geçmişi, endeksleri ve teknik kontrol sonuçlarıdır. */
  const DIL = {
    kapsam: 'Bu bilgilendirme faturanın tutarı ya da ödeme süreci hakkında bir karar içermez; konsoldaki paylaşım ve sayaç kayıtlarının teknik açıklamasıdır.',
    dokumYok: (donem, daire, inc) => `${donem} dönemi ${daire} faturanıza ilişkin başvurunuz kayda alınmıştır. Dönem kaydında paylaşım dökümü bulunmadığından tutar kalemleri bu aşamada açıklanamamaktadır${inc ? '; kayıt tamamlandığında sonuç yazılı olarak iletilecektir' : ''}. ` + DIL.kapsam,
    eksik: (donem, daire, inc, neden) => `${donem} dönemi ${daire} faturanızı inceledik. Kayıtlarda tamamlanması gereken bir bilgi var${neden ? ': ' + neden : ''}. ${inc ? 'Bu bilgiyi kontrol edip (teyidiyle) sonucu size yazılı olarak bildireceğiz' : 'Tüketim değerlendirmesi bu bilginin teyidine bağlıdır'}. Aşağıdaki bilgiler konsoldaki paylaşım kayıtlarından alınmıştır. ` + DIL.kapsam,
    // v7.37 (17.12.2026, kullanıcı isteği): ısınma okuması 0 olan dairede personel konsolda uygulanan yöntemi seçer → rapor muallakta kalmaz.
    cozum: {
      emsal: { ad: 'Emsal uygulandı', kisa: 'Bu dönem ısı sayacınızdan okuma alınamadı. Isınma payınız, yönetmeliğin okunamayan sayaçlar için öngördüğü emsal yöntemiyle hesaplandı. Sayacınız kontrol edilecek; sonraki dönemlerde yine sayacınızdan okunan değer esas alınır.', ic: 'Isınma okuması yok — konsolda EMSAL yöntemi uygulandı (personel seçimi). Sayaç kontrol edilmeli.' },
      min15: { ad: '15 °C altında kaldı', kisa: 'Bu dönem ısı sayacınızda tüketim yok; daireniz ısıtılmamış görünüyor. Yönetmeliğe göre ısıtılmayan daireler de en az 15 °C sıcaklığa göre ısınma payı öder, çünkü ortak duvar ve tesisat yoluyla binanın ısısından yararlanılır. Faturanızdaki ısınma payı bu kurala göre hesaplandı.', ic: 'Isınma tüketimi 0 — konsolda EN AZ 15 °C kuralı uygulandı (personel seçimi).' }
    },
    C: 'Tüketim değerleriniz OKUPAY teknik kontrol ölçütleri kapsamında ayrıca değerlendirmeye alınmıştır. Dairenize ait sayaç ve tesisat için teknik kontrol planlanmıştır; gerektiğinde sayaç üretici firma tarafından kontrol edilecektir. Kontrol sonucu yazılı olarak iletilecektir.',
    Cp: 'Tüketim değerinizde önceki dönemlere göre ani bir artış görülmüştür. Sayaç ve okuma kayıtlarınızın teknik kontrolü planlanmıştır; sonuç yazılı olarak iletilecektir.',
    sayacBulgu: 'Sayaç verinizde teknik kontrol gerektiren bir bulgu tespit edilmiştir. Sayaç kontrolü planlanmıştır; sonuç yazılı olarak iletilecektir.',
    // teknik inceleme işaretli değilken (v7.30) kullanılan bilgi cümleleri: kontrol / inceleme sözü içermez
    CpB: 'Tüketim değerinizde önceki dönemlere göre artış görülmüştür; değer sayacınızdan okunan tüketime dayanmaktadır.',
    sayacBulguB: 'Sayaç verinizde bir bulgu kaydedilmiştir; bulgu konsoldaki sayaç kayıtlarındaki değerlere dayanmaktadır.',
    sayacTemiz: 'Sayaç ve endeks kayıtlarınızda teknik açıdan olağan dışı bir bulgu tespit edilmemiştir. Talep halinde sayacınız yerinde kontrol edilebilir; ölçüm cihazlarının muayene ve kalibrasyonu yetkili kuruluşlarca yapılır.',
    komsu: 'Faturanızdaki tutar; dairenizin kendi sayaç değerleri, m² payı ve binanın toplam gideri üzerinden hesaplanır. Diğer dairelerin bilgileri kişisel veri olduğu için paylaşılmaz ve bu bilgilendirmede daireler arası karşılaştırma yapılmaz.',
    kontrolTamam: 'Sayaç ve okuma kaydınız için teknik kontrol planlanmıştır; kontrol sonucu yazılı olarak iletilecektir.'
  };
  /* v7.30 teknik inceleme kararı: sakin metinlerinde "teknik kontrol planlanmıştır / sonuç iletilecektir" gibi bir söz YALNIZ teknik inceleme yapılacaksa yazılır.
     Varsayılan: dairenin kullanımı uyarı eşiğini (ısınma kWh / sıcak su m³ / soğuk su m³) aştıysa evet, aşmadıysa hayır; personel düğmeyle değiştirebilir (opts.inceleme). */
  const incVar = (a, opts) => opts && opts.inceleme != null ? !!opts.inceleme : !!a.esikUstu || !!(a && a.seri);   // v8.0.2: seri no tutmuyorsa sahada teyit (inceleme) varsayılan
  // v7.37: D durumunda sade neden cümlesi; ısınma okuması 0 ise personel yöntemi seçebilir (emsal | min15) → metin kesinleşir
  const eksikCozulebilir = a => !!(a && a.durum === 'D' && (a.saglik || []).some(x => x.kod === 'isi0'));
  const cozumOf = (a, opts) => opts && DIL.cozum[opts.cozum] && eksikCozulebilir(a) ? opts.cozum : null;
  function eksikNeden(a) { const sg = (a.saglik || []).find(x => x.d) || {}; if (sg.kod === 'isi0') return 'ısı sayacınızdan bu dönem tüketim okunmadı'; if (sg.kod === 'su0') return 'su sayacınızdan bu dönem tüketim okunmadı'; if (/^Eksi tutar/.test(sg.metin || '')) return 'paylaşımda eksi tutarlı bir kalem var'; return String(a.eksik && a.eksik[0] || sg.metin || 'sayaç verisi eksik').replace(/\.$/, '').toLocaleLowerCase('tr-TR'); }
  function cevapYaz(a, turlerIn, opts) {
    opts = opts || {}; const inc = incVar(a, opts);
    const turler = (turlerIn && turlerIn.length ? turlerIn : ['yuksek']).map(t => typeof t === 'string' ? t : t.id);
    const S = []; const dayanak = []; const mevzuat = new Set();
    const daire = `${a.hedef.block ? a.hedef.block + ' ' : ''}Daire ${a.hedef.no}`;
    if (turler.includes('diger') && turler.length === 1) {
      return { cevap: `Sayın sakinimiz,\n\nSorunuz ısı ve su gider paylaşımının hesabıyla ilgili değil (ödeme / yönetim konusu). Talebinizi ilgili birime iletiyoruz.\n\n${B.IMZA}`, icNot: 'OKUAI kapsam dışı: ödeme / yönetim konusu. İlgili birime aktarın.', mevzuat: [], durum: a.durum };
    }
    const ust = x => x >= 0 ? 'üstünde' : 'altında', fy = x => `${yuzde(x)} ${ust(x)}`, fyd = x => `${yuzde(x)} ${x >= 0 ? 'üstündedir' : 'altındadır'}`, ayniMi = x => x == null || Math.abs(x) < 1;
    if (!a.dokum) {
      S.push(DIL.dokumYok(a.donem.ad, daire, inc));
    } else {
      const d = a.dokum, b = a.bina, t = a.tutar;
      const cz = cozumOf(a, opts);
      if (a.durum === 'D') S.push(cz ? `${a.donem.ad} dönemi ${daire} faturanızı inceledik. ${DIL.cozum[cz].kisa}` : DIL.eksik(a.donem.ad, daire, inc, eksikNeden(a)));
      // 1) Binanın faturası ve dağılımı
      const f = t.fatura, fl = [];
      if (f.dogalgaz) fl.push(`doğalgaz faturası ${tl(f.dogalgaz)}`);
      if (f.isitma) fl.push(`ısıtmaya ayrılan ${tl(f.isitma)}`);
      if (f.sicakSuIsitma) fl.push(`sıcak su ısıtmasına ayrılan ${tl(f.sicakSuIsitma)}`);
      S.push(`1) Binanın bu dönemki gideri\nBinanızın ${a.donem.ad} dönemi toplam paylaştırılan gideri ${tl(t.binaToplam)} (${t.daireSayisi} daire${t.binaM2 > 0 ? `, toplam ${sayi(t.binaM2, 1)} m²` : ''}).${fl.length ? ` Bu tutarın içinde ${fl.join(', ')} vardır.` : ''}${t.tlM2 > 0 ? ` Binanın m² başına gideri ${tl(t.tlM2)}'dir.` : ''}\nKalem kalem bina toplamı ve sizin payınız:\n` +
        t.kalem.map(k => `• ${k.ad}: bina ${tl(k.bina)} (giderin %${sayi(Math.round(k.binaPay))}) — sizin payınız ${tl(k.daire)} (%${sayi(k.dairePay, 1)})`).join('\n'));
      // 2) Dairenin binadaki payı
      const p2 = [`Faturanız ${tl(t.daireToplam)}; binanın toplam giderindeki payınız %${sayi(t.payTutar, 1)}.`];
      if (t.payM2 != null) p2.push(`Dairenizin binadaki m² payı %${sayi(t.payM2, 1)}. Kalemlerin hangisinin tüketime, hangisinin m²'ye göre dağıtıldığı yukarıda belirtilmiştir.`);
      
      
      S.push('2) Dairenizin binadaki payı\n' + p2.join(' '));
      // 3) Tüketim
      if (a.donem.kis && b.olcu === 'kWh') {
        S.push(`3) Isınma tüketiminiz\nKalorimetrenizden (ısı sayacı) bu dönem ${sayi(b.daireKwh)} kWh (harcanan ısı miktarı) okunmuştur; dairenizin ${sayi(b.daireM2)} m²'si için bu, m² başına ${sayi(b.daireKwhM2, 1)} kWh eder. Bu değer binanın toplam ${sayi(b.binaKwh)} kWh tüketiminde %${sayi(b.payKwh, 1)} pay demektir; m² payınız ise %${sayi(b.payM2, 1)}.`);
        dayanak.push(`Daire: ${sayi(b.daireKwh)} kWh, ${sayi(b.daireM2)} m² (${sayi(b.daireKwhM2, 1)} kWh/m²) · Bina toplamı: ${sayi(b.binaKwh)} kWh`);
      } else if (a.donem.kis && b.olcu === 'tutar') {
        S.push(`3) Isınma tüketiminiz\nIsınma giderinin tüketime göre dağıtılan kısmında (kalorimetre okumasına göre) sizin payınız ${tl(b.daireIsinma)}; bu, binada tüketime göre dağıtılan ${tl(b.binaIsinma)} tutarın %${sayi(b.payIsinma, 1)} kadarıdır, m² payınız ise %${sayi(b.payM2, 1)}. Dairenizin m² başına ısınma payı ${tl(b.daireTlM2)}'dir.`);
        dayanak.push(`Isınma (tüketim payı): daire ${tl(b.daireIsinma)}, ${sayi(b.daireM2)} m² · bina ${tl(b.binaIsinma)} (konsol özetinde kWh yok)`);
      } else if (b.olcu === 'm³') {
        S.push(`3) Sıcak su tüketiminiz\nBu dönem sıcak su sayacınızdan ${sayi(b.daireHotM3, 2)} m³ okunmuştur.`);
        dayanak.push(`Sıcak su: daire ${sayi(b.daireHotM3, 2)} m³`);
      }
      dayanak.push(`Bina toplam gideri ${tl(t.binaToplam)} · daire ${tl(t.daireToplam)} (%${sayi(t.payTutar, 1)}) · m² payı ${t.payM2 != null ? '%' + sayi(t.payM2, 1) : '—'}`);
    }
    if (a.dokum && a.durum !== 'D') {
      if (a.gecmis && a.gecmis.donemler.length) {
        const g = a.gecmis, br = a.donem.kis ? 'kWh' : 'm³';
        const ayni = x => Math.abs(x) < 1;
        S.push(`4) Önceki dönemlerle karşılaştırma\nGeçmişinizle karşılaştırıldığında (${g.yontem}: ${sayi(g.ort, a.donem.kis ? 0 : 2)} ${br}) bu dönemki tüketiminiz ${ayni(g.farkYuzde) ? 'aynı seviyededir' : `${yuzde(g.farkYuzde)} ${g.farkYuzde >= 0 ? 'fazladır' : 'azdır'}`}.${g.binaFarkYuzde != null ? ` Aynı karşılaştırmada binanın toplam tüketimi ${ayni(g.binaFarkYuzde) ? 'değişmemiştir' : `${yuzde(g.binaFarkYuzde)} ${g.binaFarkYuzde >= 0 ? 'artmıştır' : 'azalmıştır'}`}.` : ''}`);
        dayanak.push(`Karşılaştırılan dönemler: ${g.donemler.map(x => `${x.ad} (${sayi(x.deger, a.donem.kis ? 0 : 2)} ${br})`).join(', ')}`);
      } else dayanak.push('Karşılaştırılacak geçmiş dönem yok; yalnız bu ayın bina ortalaması kullanıldı.');
      // tür bazlı bölümler
      if (turler.includes('yuksek') || turler.includes('gecenYil')) {
        const dg = turler.includes('gecenYil') && a.degisimYil ? a.degisimYil : a.degisim;
        if (dg && Math.abs(dg.fark) >= 0.01) {
          const p = [];
          if (Math.abs(dg.tuketimEtkisi) >= 0.01) p.push(`${tl(Math.abs(dg.tuketimEtkisi))} tüketiminizin ${dg.tuketimEtkisi >= 0 ? 'artmasından' : 'azalmasından'}`);
          if (Math.abs(dg.fiyatEtkisi) >= 0.01) p.push(`${tl(Math.abs(dg.fiyatEtkisi))} birim fiyatın ${dg.fiyatEtkisi >= 0 ? 'artmasından' : 'düşmesinden'}`);
          if (Math.abs(dg.sabitEtkisi) >= 0.01) p.push(`${tl(Math.abs(dg.sabitEtkisi))} tüketimden bağımsız kalemlerden (ortak kullanım, fark bedeli, ortak gider, hizmet)`);
          S.push(`${dg.onceAd} dönemine göre faturanız ${tl(dg.once)} → ${tl(dg.simdi)} (${dg.fark >= 0 ? '+' : '−'}${tl(Math.abs(dg.fark))}).${p.length ? ` Farkın kaynağı: ${p.join('; ')}.` : ''}`);
          if (dg.mevsimFarkli) S.push('Not: karşılaştırılan dönem farklı mevsimdedir (ısınma / ısınmasız), fark büyük ölçüde mevsimden gelir.');
        }
        mevzuat.add('m8-1');
      }
      if (turler.includes('birimFiyat') || turler.includes('gecenYil')) {
        const bd = a.birim;
        if (bd && bd.liste.length) {
          const dg = bd.liste.filter(x => Math.abs(x.yuzde) >= 1);
          S.push(dg.length ? 'Önceki döneme göre birim fiyatlar: ' + dg.map(x => `${x.ad} ${sayi(x.once, 2)} ₺ → ${sayi(x.simdi, 2)} ₺ (${x.yuzde >= 0 ? '+' : '−'}${yuzde(x.yuzde)})`).join('; ') + '.' : 'Önceki döneme göre birim fiyatlarda belirgin (%1\'den büyük) bir değişiklik yok.');
          if (bd.baslica && bd.baslica.id === 'kwh') S.push('Isınmada kWh başına tutar, binanın toplam gaz faturasının dairelerde ölçülen toplam ısıya bölünmesiyle bulunur; tesisat kayıpları ve sıcak suya giden gaz nedeniyle aynı gaz fiyatında da aydan aya değişebilir (olası neden).');
          if (bd.baslica && bd.baslica.id === 'ortakM2') S.push('Ortak kullanım m² tutarı binanın toplam gazına bağlıdır; daireniz az yaksa da bina çok yaktıysa artar.');
        } else S.push('Birim fiyat karşılaştırması için önceki dönemin özet bilgisi konsolda bulunamadı.');
        mevzuat.add('m8-1');
      }
      if (turler.includes('hicKullanmadim')) {
        const sabit = a.dokum.kalem.filter(x => ['fark', 'ortakKul', 'hizmet', 'diger'].includes(x.id));
        const st = r2(sabit.reduce((s, x) => s + x.tutar, 0));
        S.push(`Faturanızdaki ${tl(st)} tüketiminizden bağımsız kalemlerdir: ${sabit.map(x => `${x.ad.toLocaleLowerCase('tr-TR')} ${tl(x.tutar)}`).join(', ') || '—'}. Merkezî sistemde radyatörler kapalı olsa da daire en az 15 °C ısınmış sayılır; ortak alan ve tesisat kayıpları da m²'ye göre paylaştırılır.`);
        ['m5-6', 'm7-1', 'm8-1'].forEach(x => mevzuat.add(x));
        if (a.beyan.bos) S.push('Dairenin bu dönem boş olduğu bilgisini kaydettik; bu, tüketimden bağımsız kalemleri değiştirmez.');
      }
      if (a.yil && a.yil.n >= 2) {
        const y = a.yil;
        S.push(`5) Son 12 ay (${y.n} dönem)\nBu sürede toplam ${tl(y.toplam)} ödediniz (aylık ortalama ${tl(y.aylikOrt)}); aynı dönemlerde binanın toplam gideri ${tl(y.binaToplam)}. Bir yılda binanın giderindeki ortalama payınız %${sayi(y.payOrt, 1)}${y.payM2 != null ? `, m² payınız %${sayi(y.payM2, 1)}` : ''}.${y.enYuksek ? ` En yüksek faturanız ${y.enYuksek.ad} dönemi (${tl(y.enYuksek.tutar)}).` : ''}${y.yuksekAyN ? ` ${y.yuksekAyN} dönemde payınız m² payınızın belirgin (%30'dan fazla) üstünde.` : ''}`);
      }
      if (turler.includes('komsu')) { S.push(DIL.komsu); mevzuat.add('m8-3'); }
      if (turler.includes('su')) {
        const su = a.bina.su;
        S.push(`Bu dönem sıcak su ${sayi(su.sicak, 2)} m³, soğuk su ${sayi(su.soguk, 2)} m³ okunmuştur. Sıcak suyun bedeli, suyun kendisi ile onu ısıtmak için harcanan gazın toplamıdır.`);
        mevzuat.add('m8-4');
      }
      if (turler.includes('sayac')) {
        S.push(a.saglik.some(x => x.agir) ? (inc ? DIL.sayacBulgu : DIL.sayacBulguB) : DIL.sayacTemiz);
        ['m6', 'm11-1'].forEach(x => mevzuat.add(x));
      }
      if (a.endeksKontrol) S.push('Sayaç görseli ve endeks kontrolü\n' + (inc ? a.endeksKontrol.sakin : a.endeksKontrol.sakinBilgi));
      if (a.seri) S.push('Sayaç seri numarası\n' + a.seri.sakin);   // v8.0.2
      if (a.durum === 'C' && inc) S.push(DIL.C);
      if (a.durum === 'Cp') S.push(inc ? DIL.Cp : DIL.CpB);
    }
    // öneriler
    const vSec = verimSecenek(opts.verimlilik);   // v7.31: ısı verimliliği bloğu varsa gövdedeki kısa öneri listesi tekrar etmesin
    const oneri = oneriSec(a.durum);
    if (oneri.length && vSec === 'yok') S.push('Tasarruf için önerilerimiz:\n' + oneri.map(o => '• ' + o.metin).join('\n'));
    
    // sakin açıkça "nasıl tasarruf ederim" dediyse durum ne olursa olsun hazır mesaj (kurgu 4.8)
    let tasarrufMesaji = '';
    if (turler.includes('tasarruf')) { const T = B.TASARRUF_MESAJI; tasarrufMesaji = `\n\n${T.baslik}:\n${T.maddeler.map(n => B.ONERI.find(o => o.no === n)).filter(o => o && (vSec === 'yok' || !VERIM_KAPSAM.includes(o.etiket))).map(o => '• ' + o.metin).join('\n')}\n${T.imza}`; }
    // mevzuat dayanağı
    (B.TUR_MEVZUAT[turler[0]] || []).forEach(x => mevzuat.add(x));
    const mz = [...mevzuat].map(mevzuatId).filter(Boolean);
    const kapanis = opts.kapanis ? '\n' + opts.kapanis : '';
    const dayanakMetni = ['Dayanak:', `• Dönem: ${a.donem.ad} (konsol paylaşımı), ${daire}${a.sayaclar.length ? ' · sayaç: ' + a.sayaclar.map(s => `${s.tur} ${s.no}`.trim()).join(', ') : ''}`, ...dayanak.map(x => '• ' + x), ...mz.map(p => `• ${dayanakYaz(p)} — ${p.konu}`)].join('\n');
    const verimBlok = vSec === 'yok' ? '' : '\n\n' + verimlilikMetin(vSec);
    const cevap = `Sayın sakinimiz,\n\n${S.join('\n\n')}${kapanis}\n\n${dayanakMetni}\n\n${B.IMZA}${tasarrufMesaji}${verimBlok}`;
    return { cevap, inceleme: inc, verimlilik: vSec, icNot: icNotYaz(a, inc) + (cozumOf(a, opts) ? '\n' + DIL.cozum[cozumOf(a, opts)].ic : ''), cozum: cozumOf(a, opts), mevzuat: mz.map(p => ({ id: p.id, dayanak: dayanakYaz(p), konu: p.konu, metin: p.metin })), oneri, durum: a.durum };
  }
  /* v7.16 Kişisel teknik yorum: sade, net, o daireye özel. Kalıp cümle havuzundan değil, verinin durumuna göre kurulur;
     aynı anlam için birkaç söyleyiş vardır, hangisinin seçileceği rapora özgü tohumla belirlenir (aynı rapor hep aynı metni verir).
     Yalnız analizdeki rakamlar kullanılır. */
  function yorumYaz(a, turlerIn, metin, tohum, opts) {
    const inc = incVar(a, opts);
    const turler = (turlerIn && turlerIn.length ? turlerIn : ['yuksek']).map(t => typeof t === 'string' ? t : t.id);
    let h = 0; String(tohum || (a.hedef.block + a.hedef.no + a.donem.code)).split('').forEach(c => { h = (h * 31 + c.charCodeAt(0)) >>> 0; });
    const sec = (...x) => x[(h = (h * 1103515245 + 12345) >>> 0) % x.length];
    const t = a.tutar || {}, b = a.bina || {}, d = a.dokum || { kalem: [] }, y = a.yil, dg = a.degisim, mt = norm(metin || '');
    const kal = id => (d.kalem.find(x => x.id === id) || { tutar: 0, pay: 0 });
    const B_ = []; const bolum = (baslik, ...p) => { const g = p.filter(Boolean); if (g.length) B_.push({ baslik, metin: g.join(' ') }); };
    const f = b.farkYuzde, yuz = x => yuzde(x), ayn = x => x == null || Math.abs(x) < 3;
    const tuketimPay = b.olcu === 'kWh' ? b.payKwh : b.olcu === 'tutar' ? b.payIsinma : null;
    // 1) Kısa cevap
    const g0 = a.gecmis && a.gecmis.donemler && a.gecmis.donemler.length ? a.gecmis : null, br0 = a.donem.kis ? 'kWh' : 'm³';
    const kendiCumle = g0 ? (Math.abs(g0.farkYuzde) < 3 ? `Bu dönemki tüketiminiz kendi önceki dönemlerinizle (${g0.yontem}: ${sayi(g0.ort, a.donem.kis ? 0 : 2)} ${br0}) aynı seviyededir.` : `Bu dönemki tüketiminiz kendi önceki dönemlerinizin (${g0.yontem}: ${sayi(g0.ort, a.donem.kis ? 0 : 2)} ${br0}) ${yuz(g0.farkYuzde)} ${g0.farkYuzde > 0 ? 'üstündedir' : 'altındadır'}.`) : '';
    let kisa;
    const cz = cozumOf(a, opts);
    if (a.durum === 'D') kisa = cz ? DIL.cozum[cz].kisa : `Bu dönem kaydınızda eksik bir bilgi var: ${eksikNeden(a)}. ${inc ? 'Kontrol edip (teyidiyle) sonucu size yazılı olarak bildireceğiz.' : 'Değerlendirme bu bilginin teyidine bağlıdır.'}`;
    else if (a.durum === 'Cp') kisa = inc ? `${kendiCumle || 'Tüketim değerinizde önceki dönemlere göre ani bir artış görülmüştür.'} Bu ölçüdeki bir artışta ilk teknik kontrol sayaç ve okuma kaydıdır; kontrol planlanmıştır, sonuç yazılı olarak iletilecektir.` : `${kendiCumle || 'Tüketim değerinizde önceki dönemlere göre artış görülmüştür.'} Değer, sayacınızdan okunan tüketime dayanmaktadır.`;
    else if (a.durum === 'C') kisa = inc ? `${kendiCumle ? kendiCumle + ' ' : ''}Tüketim değerleriniz OKUPAY teknik kontrol ölçütleri kapsamında ayrıca değerlendirmeye alınmıştır. Sayaç ve tesisat için teknik kontrol planlanmıştır; sonuç yazılı olarak iletilecektir.` : `Faturanızın hesabında hata görülmemiştir; tutar, sayacınızdan okunan tüketim ve birim fiyatlara göre oluşmuştur. ${kendiCumle}`.trim();
    else if (a.durum === 'B2' || a.durum === 'B1') kisa = `Faturanızın hesabında hata görülmemiştir; tutar, sayacınızdan okunan tüketim ve birim fiyatlara göre oluşmuştur. ${kendiCumle}`.trim();
    else kisa = `Faturanız doğru hesaplanmış; kalemler konsol kayıtlarıyla uyumlu, kontrol gerektiren bir durum yok. ${kendiCumle}`.trim();
    if (a.seri && a.durum !== 'D') kisa = `Dairenizde fotoğraflanan sayacın seri numarası konsoldaki sayaç kaydınızla eşleşmemektedir; bu nedenle faturanızdaki tüketimin dairenize ait sayaçtan geldiği sahada teyit edilecektir. Kayıt düzeltilir ve dairenize yanlış tüketim yansıdığı görülürse fark bir sonraki dönem paylaşımında mahsup edilir; sonuç size yazılı olarak bildirilecektir.`;   // v8.0.2
    else if (a.durum !== 'D' && dg && dg.fark > 0.5 && dg.fiyatEtkisi > Math.max(dg.tuketimEtkisi, 0) * 1.2) kisa += ' ' + sec('Geçen aya göre artışın büyük kısmı sizin kullanımınızdan değil, birim fiyattan geliyor.', 'Bu ayki artışın asıl sebebi sizin tüketiminiz değil, fiyatın yükselmesi.');
    bolum('Kısa cevap', kisa);
    if (a.durum === 'D' && !cz) { bolum('Değerlendirme durumu', 'Eksik bilgi kontrol edildiğinde değerlendirmeyi tamamlayıp size yazılı olarak bildireceğiz. ' + DIL.kapsam); return B_; }
    // 2) Faturanız nereden oluşuyor
    const isn = kal('isinma'), ort = kal('ortakKul'), fark = kal('fark'), su = r2(kal('sicak').tutar + kal('soguk').tutar), sabit = r2(ort.tutar + fark.tutar + kal('diger').tutar + kal('hizmet').tutar);
    bolum('Faturanız neden bu tutar?',
      isn.tutar > 0 ? `Faturanızın ${tl(isn.tutar)} kadarı doğrudan sizin ısı sayacınızdan geliyor; ne kadar ısınırsanız bu kısım o kadar artar.` : `Bu dönem sayacınıza göre ısınma payınız yok.`,
      sabit > 0 ? `${tl(sabit)} ise kullanımınızdan bağımsızdır: merdiven, giriş, kazan dairesi ve borulardaki kayıplar herkese evinin m²'si kadar bölünür${fark.tutar > 0 ? `; buna en az 15 °C kuralının fark bedeli (${tl(fark.tutar)}) da dahil` : ''}.` : '',
      su > 0 ? `Su ve sıcak su ${tl(su)}.` : '',
      b.olcu === 'kWh' && b.daireKwh > 0 ? `Sayacınızdan bu dönem ${sayi(b.daireKwh)} kWh okunmuştur; dairenizin ${sayi(b.daireM2)} m²'si için bu m² başına ${sayi(b.daireKwhM2, 1)} kWh eder.` : b.olcu === 'tutar' ? `Dairenizin m² başına ısınma payı ${tl(b.daireTlM2)}'dir.` : '');
      
    // 3) Geçen aya göre
    if (dg && Math.abs(dg.fark) >= 1) {
      const p = [];
      if (Math.abs(dg.tuketimEtkisi) >= 1) p.push(`${tl(Math.abs(dg.tuketimEtkisi))} ${dg.tuketimEtkisi > 0 ? 'daha çok ısınmanızdan / su kullanmanızdan' : 'daha az kullanmanızdan'}`);
      if (Math.abs(dg.fiyatEtkisi) >= 1) p.push(`${tl(Math.abs(dg.fiyatEtkisi))} birim fiyatın ${dg.fiyatEtkisi > 0 ? 'yükselmesinden' : 'düşmesinden'}`);
      if (Math.abs(dg.sabitEtkisi) >= 1) p.push(`${tl(Math.abs(dg.sabitEtkisi))} ortak / sabit kalemlerden`);
      bolum(`${dg.onceAd} dönemine göre ne değişti?`, `Faturanız ${tl(dg.once)} idi, bu dönem ${tl(dg.simdi)}: ${dg.fark > 0 ? 'artış' : 'azalış'} ${tl(Math.abs(dg.fark))}.`, p.length ? `Bunun ${p.join(', ')} geliyor.` : '', dg.mevsimFarkli ? 'İki dönem farklı mevsimde olduğu için farkın büyük kısmı mevsimden kaynaklanıyor.' : '');
    }
    // 4) Son 12 ay
    if (y && y.n >= 2) {
      const yuk = y.donemler.filter(x => x.not.includes('üstünde')).map(x => x.ad), bu = y.donemler.find(x => x.code === a.donem.code);
      const genel = y.payM2 == null ? '' : `Yıl genelinde binanın giderindeki payınız %${sayi(y.payOrt, 1)}, m² payınız ise %${sayi(y.payM2, 1)}.`;
      const buAy = bu && y.payOrt > 0 ? (bu.payTutar > y.payOrt * 1.2 ? `Bu dönem payınız (%${sayi(bu.payTutar, 1)}) kendi yıllık ortalamanızın belirgin üstünde; bu ay sizin için olağan dışı.` : bu.payTutar < y.payOrt * 0.8 ? `Bu dönem payınız (%${sayi(bu.payTutar, 1)}) kendi yıllık ortalamanızın altında.` : `Bu dönem payınız (%${sayi(bu.payTutar, 1)}) kendi yıllık ortalamanıza yakın; yani bu ay sizin için alışılmış bir ay.`) : '';
      bolum('Son 12 ayınız', `Son ${y.n} dönemde toplam ${tl(y.toplam)} ödediniz, aylık ortalama ${tl(y.aylikOrt)}.`, genel, buAy, yuk.length && yuk.length < y.n ? `Payınızın belirgin yükseldiği dönemler: ${[...new Set(yuk)].join(', ')}.` : '');
    }
    // 5) Birim fiyat neden değişti
    if (y && y.fiyat && y.fiyat.length >= 2) {
      const son = y.fiyat[y.fiyat.length - 1], ilk = y.fiyat.find(x => x.gaz > 0), bas = y.fiyat.filter(x => x.gaz > 0);
      const gz = ilk && son.gaz > 0 && ilk !== son ? `Son 12 ayda doğalgaz birim fiyatı ${sayi(ilk.gaz, 2)} ₺'den ${sayi(son.gaz, 2)} ₺'ye ${son.gaz >= ilk.gaz ? 'çıktı' : 'indi'}${ilk.gaz > 0 ? ` (${son.gaz >= ilk.gaz ? '+' : '−'}%${sayi(Math.abs(Math.round((son.gaz - ilk.gaz) / ilk.gaz * 100)))})` : ''}.` : '';
      bolum('Birim fiyat neden değişti?', `Bu dönem: ${son.neden.join(' ')}`, gz, bas.length > 1 ? 'Birim fiyatı bina belirler, daire belirlemez: binanın gaz faturası ve binanın toplam tüketimi değiştikçe herkesin birim fiyatı aynı oranda değişir.' : '');
    }
    // 6) Şikayetinize özel
    const oz = [];
    if (turler.includes('hicKullanmadim') || /bos|yoktum|kullanmad|yakmad|kapat/.test(mt)) oz.push(`"Hiç kullanmadım" demişsiniz. Petekler kapalı olsa da daire binanın içinde; komşu dairelerden ve borulardan ısı alır, ayrıca yönetmelik merkezî sistemde en az 15 °C'yi esas alır. Bu yüzden ${tl(sabit)} tutarındaki ortak kısım herkes gibi size de düşer.${isn.tutar > 0 ? ` Sayacınız yine de ${b.olcu === 'kWh' ? sayi(b.daireKwh) + ' kWh' : tl(isn.tutar) + ' tutarında'} ısı saymış; bu, peteklerin tam kapanmadığını ya da bir süre açık kaldığını gösterir.` : ''}`);
    if (turler.includes('komsu') || /komsu|yan daire|ust kat|alt kat/.test(mt)) oz.push(DIL.komsu + (tuketimPay != null && t.payM2 != null ? ` Sizin payınız: binanın toplam ısı tüketiminde %${sayi(tuketimPay, 1)}, m² payı %${sayi(t.payM2, 1)}.` : ''));
    if (turler.includes('sayac') || /sayac|kalorimetre|bozuk|yanlis/.test(mt)) oz.push((a.saglik || []).some(x => x.agir) ? (inc ? DIL.sayacBulgu : DIL.sayacBulguB) : DIL.sayacTemiz);
    if (turler.includes('su') || /su fatura|sicak su|soguk su/.test(mt)) { const s2 = (a.bina || {}).su || {}; oz.push(`Bu dönem ${sayi(s2.sicak, 2)} m³ sıcak, ${sayi(s2.soguk, 2)} m³ soğuk su okundu. Sıcak suyun bedelinde suyun kendisinin yanında onu ısıtan gaz da var; bu yüzden sıcak su soğuk sudan pahalıdır.`); }
    if (turler.includes('birimFiyat') || /fiyat|zam/.test(mt)) oz.push('Birim fiyatın her ay değişmesi normaldir: binanın gaz faturası, o ay binanın ne kadar ısındığı ve kazanın kayıpları her ay farklıdır. Fiyat dairenize özel değildir, bütün binaya aynıdır.');
    if (turler.includes('gecenYil') && a.degisimYil) oz.push(`Geçen yılın aynı dönemine (${a.degisimYil.onceAd}) göre faturanız ${tl(a.degisimYil.once)} → ${tl(a.degisimYil.simdi)}; farkın ${tl(Math.abs(a.degisimYil.fiyatEtkisi))} kadarı birim fiyattan, ${tl(Math.abs(a.degisimYil.tuketimEtkisi))} kadarı tüketimden.`);
    if (/kiraci|tasin|yeni gel|ev sahibi/.test(mt)) oz.push('Dönem içinde taşınma olduysa iki kullanıcı arasındaki pay ara okumaya, okuma yapılamadıysa gün sayısına göre bölünür (Yönetmelik md. 11/2). Taşınma tarihini bize iletin.');
    if (oz.length) bolum('Şikayetinize özel', ...oz);
    if (a.endeksKontrol) bolum('Sayaç görseli ve endeks kontrolü', inc ? a.endeksKontrol.sakin : a.endeksKontrol.sakinBilgi);
    if (a.seri) bolum('Sayaç seri numarası', a.seri.sakin);
    // 7) Ne yapmalısınız
    const yap = [];
    if (inc && (['C', 'Cp'].includes(a.durum) || (a.saglik || []).some(x => x.agir))) yap.push(DIL.kontrolTamam);
    if (['B2', 'C'].includes(a.durum)) yap.push(sec('Tüketimi düşürmenin en hızlı yolu: oda sıcaklığını 20–21 °C\'ye çekin, vasistası açık bırakmak yerine günde 2–3 kez 5 dakika tam havalandırın, petek önlerini açın.', 'Yapabileceğiniz en etkili üç şey: termostatik vanaları 3 kademesinde sabit tutun, kullanmadığınız odaları kısın, pencereyi uzun süre aralık bırakmayın.'));
    if (a.durum === 'B1') yap.push('Küçük bir ayar yeter: oda sıcaklığını 1 derece düşürmek ısınma payınızı belirgin azaltır.');
    if (['A'].includes(a.durum) && !a.seri) yap.push('Faturanızda düzeltilmesi gereken bir kalem görülmemiştir. Tasarruf etmek isterseniz oda sıcaklığını 20–21 °C\'de sabit tutmanız yeterli.');
    if (dg && dg.fiyatEtkisi > Math.max(dg.tuketimEtkisi, 0) * 1.2 && dg.fark > 0) yap.push('Fiyattan gelen artış sizin elinizde değil; bina yönetimi kazan ayarı ve tesisat bakımıyla binanın toplam kaybını azaltabilir.');
    bolum('Ne yapmalısınız?', ...yap);
    return B_;
  }

  function icNotYaz(a, inc) {
    if (inc === undefined) inc = incVar(a);
    const L = [`Durum: ${a.durumAd} · ${a.plan}`, inc ? `Teknik inceleme: YAPILACAK${a.esikUstu ? ' (kullanım uyarı eşiğini aştı: ' + a.esikAsim.join(' · ') + ')' : ' (personel işaretledi)'} — sakin metnine "kontrol planlanmıştır" yazıldı.` : `Teknik inceleme: yapılmayacak${a.esikUstu ? ' (personel işaretini kaldırdı)' : ' (kullanım uyarı eşiğinin altında)'} — sakin metninde inceleme / kontrol sözü yok.`];
    if (a.eksik.length) L.push('Eksik veri:', ...a.eksik.map(x => '• ' + x));
    if (a.notlar && a.notlar.length) L.push('Not:', ...a.notlar.map(x => '• ' + x));
    if (a.saglik && a.saglik.length) { L.push('İtiraz haklı olabilir — önce sayaç kontrolü:', ...a.saglik.map(x => `• ${x.metin}${x.dayanak ? ' [' + dayanakYaz(mevzuatId(x.dayanak)) + ']' : ''}`)); L.push('Önerilen işlem: sayaç / endeks / okuma kaydını kontrol edin; gerekirse Paylaşım ekranından sayacı düzeltip bloğu yeniden çalıştırın. Sayaç arızasında pay önceki dönemler ya da emsal dairelere göre belirlenir (md. 11/1).'); }
    else if (a.durum !== 'D') L.push('Sayaç verisinde olağan dışı bir şey görülmedi (bu "sayaç doğru" demek değildir).');
    if (a.seri) L.push(a.seri.metin, 'Mahsuplaştırmada yapılacaklar:', ...a.seri.adimlar.map((x, i) => `${i + 1}) ${x}`));   // v8.0.2
    if (a.endeksKontrol) L.push(`Sayaç görseli / endeks kontrolü (personel girişi): ${a.endeksKontrol.metin}${a.endeksKontrol.gorsel.dosya ? ' [görsel: ' + a.endeksKontrol.gorsel.dosya + ']' : ''}`);
    if (a.durum === 'C' && inc) L.push('Teknik inceleme: tesisat / petek / sayaç yerinde kontrol; gerekirse üretici firmadan sayaç kontrolü.');
    if (a.gecmis && !a.gecmis.donemler.length) L.push('Karşılaştırılacak geçmiş dönem yok.');
    if (a.bina && a.bina.farkYuzde != null) L.push(`Bina kıyası: beklenene göre ${a.bina.farkYuzde >= 0 ? '+' : '−'}${yuzde(a.bina.farkYuzde)}${a.bina.benzer ? ` · benzer m² (${a.bina.benzer.n} daire) ${a.bina.benzer.farkYuzde >= 0 ? '+' : '−'}${yuzde(a.bina.benzer.farkYuzde)}` : ''}${a.gecmis && a.gecmis.farkYuzde != null ? ` · geçmişe göre ${a.gecmis.farkYuzde >= 0 ? '+' : '−'}${yuzde(a.gecmis.farkYuzde)}` : ''}`);
    return L.join('\n');
  }
  // Metindeki sayıların analiz tablosunda olup olmadığını denetler (Faz 3 dil katmanı için hazır kapı)
  function sayilar(metin) { return (String(metin).match(/\d[\d.]*(,\d+)?/g) || []).map(s => s.replace(/\./g, '').replace(',', '.')); }

  const M = { eksikCozulebilir, COZUM: DIL.cozum, endeksKontrol, seriKontrol, seriRapor, sayacSon, VARSAYILAN_ESIK, DURUM_AD, norm, temizle, turBul, mevzuatAra, soruCevapla, analiz, cevapYaz, verimlilik, verimlilikMetin, icNotYaz, yorumYaz, binaKiyas, benzerKiyas, esikListe, gecmisKiyas, degisim, birimFiyat, birimDegisim, dokum, sayilar, keyOf, bilgi: B };
  root.OKUAI = M;
  if (typeof module !== 'undefined' && module.exports) module.exports = M;
})(typeof self !== 'undefined' ? self : this);
