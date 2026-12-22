/* OKUAI kütüphane araması — sakin sayfası ve yönetici paneli ortak kullanır. Çevrimdışı; arama tarayıcıda yapılır. */
(function (root) {
  'use strict';
  const LIB = (window.OKUPAY_KUTUPHANE || { kaynaklar: {}, kayit: [] });
  const KAYNAK = LIB.kaynaklar;
  const ONCELIK = { ADA: 1.05, SSS: 1, EXT: 0.95, MEV: 1, ONR: 0.95, RES: 0.85, KMK: 0.7, EVK: 0.7, OAK: 0.7 };
  const MEVZ = new Set(['MEV', 'RES', 'KMK', 'EVK', 'OAK']);
  const katla = s => String(s || '').toLocaleLowerCase('tr-TR').replace(/[çğıöşüâîû]/g, c => ({ ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u' }[c])).replace(/[^a-z0-9 ]+/g, ' ');
  const DUR = new Set('ve veya ile bir bu su o da de mi mu ne neden nasil icin gibi ama cok daha en ben bana benim siz size sizin var yok midir dir olan olarak kadar her hangi nedir nelerdir mudur bunun buna'.split(' '));
  const kok = w => w.length > 5 ? w.slice(0, 5) : w;
  const kelimeler = s => katla(s).split(/\s+/).filter(w => w.length > 1 && !DUR.has(w)).map(kok);
  const IDX = LIB.kayit.map(e => {
    const bas = kelimeler(e.s + ' ' + (e.b || '') + ' ' + (e.bl || '')), gov = kelimeler(e.y);
    return { e, baslik: new Set(kelimeler(e.s)), sorular: [e.s, ...String(e.b || '').split('|')].map(x => katla(x).replace(/\s+/g, ' ').trim()), bas: new Set(bas), govde: new Set(gov), n: gov.length };
  });
  const DF = {}; IDX.forEach(x => new Set([...x.bas, ...x.govde]).forEach(w => { DF[w] = (DF[w] || 0) + 1; }));
  const idf = w => Math.log(1 + IDX.length / (DF[w] || 1));
  function ara(q, adet) {
    const ws = [...new Set(kelimeler(q))], qk = katla(q).replace(/\s+/g, ' ').trim();
    if (!ws.length) return [];
    const tavan = ws.reduce((t, w) => t + 3 * idf(w), 0);
    return IDX.map(x => {
      let p = 0, isabet = 0, basIsabet = 0;
      ws.forEach(w => { if (x.bas.has(w)) { p += 3 * idf(w); isabet++; basIsabet += idf(w); } else if (x.govde.has(w)) { p += idf(w); isabet++; } });
      if (qk && x.sorular.some(t => t === qk)) p += tavan;
      const baslikTam = ws.every(w => x.baslik.has(w));                 // sorunun tüm kelimeleri başlıkta
      const baslikOran = ws.filter(w => x.baslik.has(w)).reduce((t, w) => t + idf(w), 0) / ws.reduce((t, w) => t + idf(w), 0);
      p = p / tavan * (ONCELIK[x.e.k] || 0.8) * (0.6 + 0.4 * isabet / ws.length) * (baslikTam ? 1.6 : 0.8 + 0.5 * baslikOran);
      if (x.n > 220) p *= 0.85;                                   // çok uzun metin (kanun maddesi) biraz geriye
      return { e: x.e, p };
    }).filter(x => x.p >= 0.22).sort((a, b) => b.p - a.p).slice(0, adet || 8);
  }
  const ACIL_RE = /gaz koku|gaz kacag|yangin|duman|kivilcim|elektrik carp|su basti|patla|zehirlen|karbonmonoksit/;
  root.OKUPAY_ARA = { ara, acil: q => ACIL_RE.test(katla(q)), kaynakAd: k => KAYNAK[k] || k, mevzuatMi: k => MEVZ.has(k), sayi: () => IDX.length };
})(window);
