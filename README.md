# OKUPAY · Isı Gider Paylaşım ve Tasarruf Kılavuzu

Isı gider paylaşım bildirimlerindeki (termal fiş) QR kodun açtığı sakin sayfası.
Yayın adresi: https://aliozgenc61.github.io/OKUPAY/

- `index.html` — tek sayfa: OKUAI soru-cevap ("Ne aramıştınız?", tüm kütüphane), fişi tanıma, tasarruf, SSS, acil durum, iletişim.
- `data/kutuphane.js` — OKUAI kütüphanesinden sakinlere açık kayıtlar: sık sorulan sorular, 250 soru-cevap rehberi, bilgi kütüphanesi (fatura, sayaç, sıcak/soğuk su, tesisat, mevzuat), yönetmelik özetleri, tasarruf önerileri, ilgili kanun maddeleri. İç eğitim, tasarım, satış ve operasyon kaynakları ile kayıtların iç notları dahil değildir.
- `panel/` — site yöneticisi paneli (web): OKUPAY hesabıyla giriş, binalar ve geçmiş dönemler, fişleri yazdırma / PDF, dönem analizi, OKUAI ile şikâyet yanıtı ve PDF / Word rapor. API: `dev-api.okupay.com.tr` (CORS'ta bu site izinli olmalı). Oturum yalnız açık sekmede tutulur; şifre saklanmaz.
- `data/okuai-ara.js` — sakin sayfası ve panelin ortak OKUAI araması.
- `kilavuz.pdf` — indirilebilir kılavuz (A5).
- `img/ornek-fis.png` — temsili örnek fiş (gerçek daire bilgisi değildir).

Sayfa sunucu, çerez, form gönderimi ya da takip kodu içermez; aramalar tarayıcıda yapılır, hiçbir yere gönderilmez.

**Adres sabit kalmalı:** basılı fişlerdeki QR bu adrese gider. Depo adını değiştirmeyin, dosyaları silmeyin;
güncellemede aynı adla üzerine yazın.

Yasal dayanak: 14.04.2008 tarihli, 26847 sayılı Isı Gider Paylaşım Yönetmeliği.
OKUPAY YAZ. VE BİL. HİZ. LTD. ŞTİ. · Yetki Belge No: 188 · 0850 242 04 61 · paylasim@okupay.com.tr
