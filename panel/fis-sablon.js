/* Yeni OKUPAY termal fiş şablonu (80 mm, siyah-beyaz). Değerler fiş okuyucunun (fis.js) sunucu fişinden aldığı HAM metinlerdir:
   hiçbir tutar yeniden hesaplanmaz ya da biçimlendirilmez. Sunucunun <style> (sayfa/kâğıt ayarı) aynen başa konur. */
(function (root) {
  'use strict';
  const S = 0.12; // tasarım pikseli → mm (576 px ≈ 69 mm baskı genişliği)
  const m = px => (px * S).toFixed(2) + 'mm';
  const e = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const ROBOT = '<svg class="okf-robot" viewBox="0 0 120 104" aria-hidden="true"><circle cx="60" cy="8" r="6" fill="#000"/><rect x="57" y="12" width="6" height="14" fill="#000"/><rect x="18" y="26" width="84" height="72" rx="22" fill="none" stroke="#000" stroke-width="7"/><rect x="5" y="48" width="12" height="28" rx="5" fill="#000"/><rect x="103" y="48" width="12" height="28" rx="5" fill="#000"/><rect x="30" y="40" width="60" height="40" rx="18" fill="none" stroke="#000" stroke-width="6"/><circle cx="47" cy="56" r="5.5" fill="#000"/><circle cx="73" cy="56" r="5.5" fill="#000"/><path d="M48 67 Q60 76 72 67" fill="none" stroke="#000" stroke-width="5" stroke-linecap="round"/></svg>';
  const OKUAI_ADRES = 'https://okupay.com.tr/okuai/';
  // Sabit QR: OKUPAY kılavuz sayfası, GitHub Pages YazilimHizmetleri/OKUPAY (arama + kılavuz + PDF; her fişte aynı, daire bilgisi yok).
  // Sayfa adresi değişirse basılı fişlerdeki QR çalışmaz.
  const QR_METIN = "https://yazilimhizmetleri.github.io/OKUPAY/";
  // Karekod: OKUAI sayfası + dairenin fiş özeti (adres '#' sonrası; telefonda okunur, sunucuya gitmez, ad soyad yok)
  function okuaiAdres(r) {
    const n = v => (isFinite(v) ? String(Math.round(v * 1000) / 1000) : '0');
    const t = r.t || {};
    const p = ['1', t.donemBaslik || t.donem || '', t.sonOdeme || '', t.aboneNo || '', t.blok || '', t.daire || '',
      n(r.m2), n(r.isinmaKwh), n(r.isinmaTl), n(r.farkTl), n(r.ortakTl), n(r.sicakTl), n(r.sicakM3), n(r.sogukTl), n(r.sogukM3), n(r.digerTl), n(r.hizmetTl), n(r.odenecek)];
    return OKUAI_ADRES + '#' + p.map(x => encodeURIComponent(x).replace(/%20/g, '+').replace(/~/g, '%7E')).join('~');
  }
  function qrSvg(metin) {
    if (typeof qrcode !== 'function') return '';
    const q = qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(metin))); q.make();   // UTF-8 bayt: Türkçe harfler bozulmasın
    const c = q.getModuleCount(); let d = '';
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    return `<svg class="okf-qr" viewBox="-2 -2 ${c + 4} ${c + 4}" role="img" aria-label="Kılavuz karekodu"><path d="${d}" fill="#000"/></svg>`;
  }
  const IKON_TEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#000"/><path d="M8.6 5.8c.4-.3 1-.2 1.3.2l1.3 2c.3.4.2 1-.2 1.3l-.9.7c.6 1.4 1.7 2.6 3.1 3.3l.7-.9c.3-.4.9-.5 1.3-.2l2 1.2c.4.3.6.8.3 1.3l-.7 1.2c-.4.7-1.2 1-2 .9-4-.8-7-3.9-7.8-7.9-.1-.8.2-1.6.9-2z" fill="#fff"/></svg>';
  const IKON_WEB = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="#000" stroke-width="1.8"><circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.2" ry="10"/><path d="M2 12h20M3.6 6.8h16.8M3.6 17.2h16.8"/></svg>';
  const css = () => `
.okf{width:100%;max-width:${m(576)};margin:0 auto;box-sizing:border-box;padding:${m(8)} ${m(6)} ${m(16)};color:#000;background:#fff;font-family:Arial,"Segoe UI",sans-serif;font-size:${m(21)};line-height:1.3;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.okf *{box-sizing:border-box}
.okf-blk{margin-top:${m(16)}}
.okf-r{display:flex;align-items:baseline;gap:${m(6)}}
.okf-l{flex:1;border-bottom:${m(2)} dotted #000;transform:translateY(-${m(5)})}
.okf-n{white-space:nowrap;font-variant-numeric:tabular-nums}
.okf-b{font-weight:700}
.okf-s{font-size:${m(18)};padding-left:${m(12)}}
.okf-h{font-weight:700;font-size:${m(23)};letter-spacing:${m(1.5)};border:${m(2)} solid #000;border-left-width:${m(8)};padding:${m(2)} ${m(10)};margin-bottom:${m(6)}}
.okf-top{display:flex;align-items:center;gap:${m(16)};border-bottom:${m(3)} solid #000;padding-bottom:${m(10)}}
.okf-logo{flex:1;text-align:center}
.okf-logo b{display:block;font-size:${m(72)};letter-spacing:${m(2)};line-height:1}
.okf-unvan{font-weight:700;font-size:${m(19)};letter-spacing:${m(0.5)};line-height:1.25;margin-top:${m(6)}};letter-spacing:${m(0.5)};line-height:1.25;padding-bottom:${m(8)};margin-bottom:${m(10)};border-bottom:${m(2)} solid #000}
.okf-yasal{font-size:${m(18)};line-height:1.35;text-align:justify}
.okf-yasal p{margin:${m(4)} 0 0}
.okf-logo svg{width:${m(220)};height:${m(14)}}
.okf-vr{width:${m(3)};align-self:stretch;background:#000}
.okf-c{text-align:center}
.okf-total{border:${m(3)} solid #000;border-radius:${m(18)};padding:${m(8)} ${m(10)} ${m(10)};text-align:center}
.okf-total .okf-big{font-size:${m(66)};font-weight:700;line-height:1.05}
.okf-id{border:${m(2)} solid #000;padding:${m(8)} ${m(12)};display:grid;grid-template-columns:1fr ${m(2)} 1fr;gap:${m(4)} ${m(12)};font-size:${m(19)}}
.okf-id .okf-sep{grid-row:span 2;background:#000}
.okf-t{width:100%;border-collapse:collapse;font-size:${m(18)};text-align:center}
.okf-t td,.okf-t th{border:${m(2)} solid #000;padding:${m(3)}}
.okf-ai{display:flex;align-items:center;gap:${m(14)}}
.okf-robot{width:${m(110)};height:${m(95)};display:block;margin:0 auto}
.okf-pill{border:${m(3)} solid #000;border-radius:${m(40)};padding:0 ${m(12)};font-weight:700;font-size:${m(20)};text-align:center;margin-top:${m(4)}}
.okf-qr{width:${m(220)};height:${m(220)};flex:none;shape-rendering:crispEdges}
.okf-kutu{border:${m(3)} solid #000;border-radius:${m(18)};padding:${m(12)} ${m(14)};margin-top:${m(12)}}
.okf-baslik{font-weight:700;font-size:${m(25)};letter-spacing:${m(.5)};border-bottom:${m(2)} solid #000;padding-bottom:${m(4)};margin-bottom:${m(6)}}
.okf-ilt{display:flex;align-items:center;gap:${m(10)};font-weight:700;font-size:${m(26)}}
.okf-ilt::before,.okf-ilt::after{content:"";flex:1;border-top:${m(3)} solid #000}
.okf-telk{display:flex;align-items:center;justify-content:center;gap:${m(12)};border:${m(3)} solid #000;border-radius:${m(60)};padding:${m(6)} ${m(14)};margin:${m(8)} 0 ${m(6)};font-weight:700;font-size:${m(40)};letter-spacing:${m(1)}}
.okf-telk svg{width:${m(42)};height:${m(42)};flex:none}
.okf-web{display:flex;align-items:center;justify-content:center;gap:${m(10)};font-weight:700;font-size:${m(26)}}
.okf-web svg{width:${m(30)};height:${m(30)}}
.okf-pq{display:inline-block;background:#000;color:#fff;border-radius:${m(40)};padding:${m(5)} ${m(16)};font-weight:700;font-size:${m(22)};margin-top:${m(8)};-webkit-print-color-adjust:exact;print-color-adjust:exact}
.okf-emsal{border:${m(3)} double #000;padding:${m(8)} ${m(12)};font-size:${m(18)}}
`;
  const satir = (ad, deger, cls) => `<div class="okf-r${cls ? ' ' + cls : ''}"><span>${e(ad)}</span><span class="okf-l"></span><span class="okf-n">${e(deger)}</span></div>`;
  const alt = metin => metin ? `<div class="okf-s">${metin}</div>` : '';
  const carpim = (a, b) => (a && b) ? `${e(a)} × ${e(b)}` : e(a || '');

  // Otomatik not: ısınma tüketimi 0 ve payın tamamı 15&nbsp;°C asgari ısınmadan (fark bedeli > 0) → yalnız ısıtma döneminde oluşur
  const asgariNot = r => !(r.isinmaKwh > 0) && r.farkTl > 0.004;
  // Paylaşım yöntemine göre sakin notu (konsoldaki "Paylaşım Yöntemi Seçimi" ile aynı seçenekler)
  const YONTEMLER = [
    ['', 'Yöntem notu yok'], ['okunan', 'Okunan değer üzerinden'], ['ortalama', 'Bina ortalamasından'], ['otoemsal', 'Otomatik emsal'],
    ['enyuksek', 'Binadaki en yüksek değerden'], ['asgari', 'En düşük değer (15 °C)'], ['gecenyil', 'Geçen yılın aynı dönemi']
  ];
  const BILGI = 'Bilgi: 0850 242 04 61';
  const sayiTr = (x, d) => (Math.round(x * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
  // Hesap satırı fişin kendi rakamlarından: daire m² × (daire kWh ÷ m²) = daire kWh. Rakam yoksa satır basılmaz.
  function hesapM2(r) { return r.m2 > 0 && r.isinmaKwh > 0 ? `Hesap: ${sayiTr(r.m2, 0)} m² × ${sayiTr(r.isinmaKwh / r.m2, 2)} kWh/m² ≈ ${sayiTr(r.isinmaKwh, 2)} kWh` : ''; }
  function notKutu(bas, govde, hesap, son) { return `<div class="okf-emsal okf-blk"><div class="okf-b">${bas}</div>${govde}${hesap ? `<div style="margin:${m(4)} 0;font-weight:700">${e(hesap)}</div>` : ' '}${son} ${BILGI}</div>`; }
  function yontemNotu(r, o) {
    const y = o.yontem || (o.emsal ? 'ortalama' : '');
    const degis = 'Sayacınızın kontrol edilmesini ve gerekirse değiştirilmesini öneririz.';
    if (y === 'ortalama' || y === 'otoemsal') return notKutu('SAYAÇ OKUNAMADI · BİNA ORTALAMASI', 'Sayacınız bu dönem okunamadığı için tüketiminiz, Yönetmeliğin 11. maddesi ve site yönetiminizin onayı uyarınca binanın m² başına ortalama tüketimi esas alınarak belirlenmiştir.', hesapM2(r), degis);
    if (y === 'enyuksek') return notKutu('SAYAÇ DEĞİŞTİRİLMEDİ · EN YÜKSEK TÜKETİM', 'Sayacınızın değiştirilmesi daha önce bildirilmesine rağmen değişim yapılmadığı için tüketiminiz, site yönetiminizin onayıyla binadaki en yüksek m² başına tüketim esas alınarak belirlenmiştir.', hesapM2(r), 'Fazla ödeme yapmamak için sayacınızı en kısa sürede değiştirmenizi öneririz.');
    if (y === 'gecenyil') return notKutu('SAYAÇ OKUNAMADI · GEÇEN YIL AYNI DÖNEM', 'Sayacınız bu dönem okunamadığı için tüketiminiz, site yönetiminizin onayıyla dairenizin geçen yılın aynı dönemindeki tüketimi esas alınarak belirlenmiştir.', r.isinmaKwh > 0 ? `Esas alınan tüketim: ${sayiTr(r.isinmaKwh, 2)} kWh` : '', degis);
    if (y === 'asgari') return notKutu('ASGARİ ISINMA ESAS ALINDI', 'Sayacınızdan bu dönem değer alınamadığı için ısınma payınız, Yönetmelik gereği binanız için onaylanan yöntemle 15&nbsp;°C asgari ısınma esas alınarak belirlenmiştir.', r.t.asgariFark && /\d/.test(r.t.asgariFark) ? `Hesap: asgari ısınma ${r.t.asgariFark}` : '', 'Dairenizde ısınma kullandığınız hâlde sayacınız tüketim göstermiyorsa sayacınızın kontrol edilmesini ve gerekirse değiştirilmesini öneririz.');
    // '' veya 'okunan': tüketim 0 ve pay tamamen 15 °C'den geliyorsa otomatik not
    if (asgariNot(r)) return notKutu('ISINMA TÜKETİMİ ÖLÇÜLMEDİ · ASGARİ ISINMA', 'Bu dönem sayacınızda ısınma tüketimi ölçülmemiştir. Isınma payınız, Yönetmelik gereği binanız için onaylanan yöntemle 15&nbsp;°C asgari ısınma esas alınarak belirlenmiştir.', '', 'Dairenizde ısınma kullandığınız hâlde sayacınız tüketim göstermiyorsa sayacınızın kontrol edilmesini ve gerekirse değiştirilmesini öneririz.');
    return '';
  }
  function render(r, opts) {
    const t = r.t, o = opts || {};
    const donem = t.donemBaslik || t.donem;
    // Isınma = tüketim + 15&nbsp;°C asgari ısınma payı (fark bedeli); fark ayrı satır olmaz, altında açıklanır
    const kur = x => (Math.round(x * 100) / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺';
    const fark = r.farkTl > 0.004 ? r.farkTl : 0;
    const isinmaGoster = fark ? kur((r.isinmaTl || 0) + fark) : (t.isinmaTl || '0,00 ₺');
    const tuketimAlt = t.isinmaKwh && t.isinmaBirim ? `${e(t.isinmaKwh)} × ${e(t.isinmaBirim)}${fark ? ' = ' + e(kur(r.isinmaTl || 0)) : ''}` : (fark ? 'Tüketim: ' + e(kur(r.isinmaTl || 0)) : '');
    const isAlt = [tuketimAlt, fark ? `15&nbsp;°C asgari ısınma payı${t.asgariFark ? ' (' + e(t.asgariFark) + ')' : ''}: ${e(kur(fark))}` : ''].filter(Boolean).join('<br>');
    const sayacSatir = r.sayaclar.map(s => `<tr><td>${e(s.no)}</td><td>${e(s.tip)}</td><td class="okf-n">${e(s.ilk)}</td><td class="okf-n">${e(s.son)}</td></tr>`).join('');
    const bina = [['İlk okuma', t.ilkOkuma], ['Son okuma', t.sonOkuma], ['Düzenleme tarihi', t.tarih], ['Yakıt faturası', t.yakitFat], ['Ortak kullanım toplamı', t.ortakKul], ['Bina toplam tüketimi', t.toplamTuk], ['Kapalı alan', t.kapaliAlan], ['Bölge / katsayı', t.bolge], ['Bina ort. tüketim', t.ortTuk], ['En yüksek tüketim', t.enYukTuk]]
      .filter(x => x[1]).map(x => `<div class="okf-r"><span>${e(x[0])}</span><span class="okf-l"></span><b class="okf-n">${e(x[1])}</b></div>`).join('');
    const govde = `<div class="okf">
<div class="okf-top"><div class="okf-logo"><b>OKUPAY</b><div class="okf-unvan">YAZILIM VE BİLİŞİM HİZ. SAN. TİC. LİMİTED ŞİRKETİ</div></div></div>
<div class="okf-c okf-blk"><div class="okf-b" style="font-size:${m(26)}">ISI GİDERLERİ PAYLAŞIM BİLDİRİMİ</div>${donem ? `<div style="font-size:${m(21)}">Dönem: ${e(donem)}</div>` : ''}</div>
<div class="okf-total okf-blk"><div class="okf-b" style="font-size:${m(22)};letter-spacing:${m(3)}">ÖDENECEK TUTAR</div><div class="okf-big okf-n">${e(t.odenecek)}</div><div style="font-size:${m(21)}">Son ödeme: <b>${e(t.sonOdeme)}</b></div></div>
<div class="okf-id okf-blk"><div>Blok / Daire : <b style="font-size:${m(23)}">${e(t.blok)} / ${e(t.daire)}</b></div><div class="okf-sep"></div><div>Mesken Alanı : <b>${e(t.mesken)}</b></div><div>Abone No : <b style="font-size:${m(23)}">${e(t.aboneNo)}</b></div><div>Ad Soyad : <b>${e(t.adSoyad)}</b></div></div>
<div class="okf-blk"><div class="okf-h">TUTAR DÖKÜMÜ</div>
${satir('Isınma', isinmaGoster, 'okf-b')}${alt(isAlt)}
${satir('Ortak kullanım', t.ortakTl, 'okf-b')}${alt(carpim(t.mesken, t.ortakBirim))}
${satir('Sıcak su', t.sicakTl || '0,00 ₺', 'okf-b')}${t.sicakM3 && r.sicakTl > 0 ? alt(carpim(t.sicakM3, t.sicakBirim)) : ''}
${satir('Soğuk su', t.sogukTl || '0,00 ₺', 'okf-b')}${t.sogukM3 && r.sogukTl > 0 ? alt(carpim(t.sogukM3, t.sogukBirim)) : ''}
${t.hizmetTl ? satir('Hizmet bedeli', t.hizmetTl, 'okf-b') : ''}${t.digerTl && (!t.hizmetTl || Math.abs(r.digerTl - r.hizmetTl) > 0.004) ? satir('Diğer giderler (toplam)', t.digerTl) : ''}
<div class="okf-r okf-b" style="border-top:${m(3)} solid #000;margin-top:${m(6)};padding-top:${m(6)};font-size:${m(26)}"><span>TOPLAM</span><span class="okf-l"></span><span class="okf-n">${e(t.odenecek)}</span></div></div>
${yontemNotu(r, o)}
<div class="okf-blk"><div class="okf-h">SAYAÇ BİLGİSİ</div><table class="okf-t"><tr><th>No</th><th>Tip</th><th>İlk Endeks</th><th>Son Endeks</th></tr>${sayacSatir}</table></div>
${bina ? `<div class="okf-blk" style="font-size:${m(19)}"><div class="okf-h">BİNA VE DÖNEM BİLGİLERİ</div>${bina}</div>` : ''}
<div class="okf-kutu okf-ai"><div style="width:${m(130)};flex:none">${ROBOT}<div class="okf-pill">OKUAI</div></div><div class="okf-vr"></div><div style="flex:1"><div class="okf-baslik">OKUAI • DİJİTAL ASİSTAN</div><div style="font-size:${m(20)}">Faturalarınız ve sayaç işlemleriniz hakkında bilgi almak, merak ettiklerinize kolayca yanıt bulmak için <b>OKUAI yanınızda.</b></div></div></div>
<div class="okf-kutu"><div class="okf-ilt">İletişim</div><div class="okf-telk">${IKON_TEL}<span>0850 242 04 61</span></div><div class="okf-web">${IKON_WEB}<span>okupay.com.tr</span></div></div>
<div class="okf-kutu okf-ai">${qrSvg(QR_METIN)}<div class="okf-vr"></div><div style="font-size:${m(20)}"><b>Gider Paylaşım ve Tasarruf Kılavuzu</b> ile faturanızdaki kalemleri ve tasarruf önerilerini öğrenmek için<br><span class="okf-pq">QR kodu okutun.</span></div></div>
<div class="okf-yasal okf-blk" style="border-top:${m(3)} solid #000;padding-top:${m(8)}"><div class="okf-b okf-c" style="font-size:${m(20)};letter-spacing:${m(1.5)}">YASAL DAYANAK</div>
<p>Bu bildirimdeki içerik, 14 Nisan 2008 tarihli Resmî Gazete’de yayımlanan 26847 sayılı “Merkezi Isıtma ve Sıhhi Sıcak Su Sistemlerinde Isınma ve Sıhhi Sıcak Su Giderlerinin Paylaştırılmasına İlişkin Yönetmelik” esaslarına göre hesaplanarak hazırlanmıştır.</p>
<p><b>Unvan:</b> OKUPAY YAZ. VE BİL. HİZ. LTD. ŞTİ.<br><b>Yetki Belge No:</b> 188</p>
<p>Tutarlarda yuvarlama farkı bulunmaktadır.</p>
<p>Gider bildiriminiz ile ilgili soru, istek ve önerileriniz için abone numaranız olan <b>${e(t.aboneNo)}</b> ile paylasim@okupay.com.tr veya 0850 242 04 61 numaralı iletişim hattı üzerinden bizimle iletişime geçebilirsiniz.</p></div>
</div>`;
    return `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${e(r.baslikEtiketi || 'Isı Giderleri Paylaşım Bildirimi')}</title><style>${r.basStil || ''}</style><style>${css()}</style></head><body>${govde}</body></html>`;
  }

  root.OKUPAY_SABLON = { render, okuaiAdres, asgariNot, YONTEMLER };
})(typeof self !== 'undefined' ? self : this);
