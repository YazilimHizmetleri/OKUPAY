/* OKUAI bilgi bankası — "ezber".
   Üç ayrı koleksiyon, birbirine karıştırılmaz (OKUPAY AI planı 4.3 / 6.2):
     MEVZUAT   : yürürlükteki yönetmelik, madde/fıkra düzeyinde (resmî metnin sadeleştirilmiş özeti — birebir alıntı değil)
     KURAL     : OKUPAY konsolunun uygulama kuralları (mevzuat hükmü DEĞİLDİR; cevapta öyle sunulmaz)
     ONERI     : tasarruf öneri havuzu (kurgu 4.8; metinler OKUPAY onayıyla değişir)
   Her parça: id · madde/fıkra · konu · etiket · metin. Motor yalnız buradaki metinleri kaynak gösterir;
   burada karşılığı olmayan bir mevzuat iddiası üretmez.
   Kaynak kontrolü: 21.11.2026 — RG 14.04.2008/26847 (Mükerrer) metni; son değişiklik RG 08.07.2019/30825 (yalnız md. 10/1).
   Yönetmelik değişirse: KAYNAK.surum ve ilgili parçalar güncellenir, eski sürüm ESKI_SURUMLER'e taşınır. */
(function (root) {
  'use strict';

  const KAYNAK = {
    kisa: 'Isı Gider Paylaşım Yönetmeliği',
    ad: 'Merkezi Isıtma ve Sıhhi Sıcak Su Sistemlerinde Isınma ve Sıhhi Sıcak Su Giderlerinin Paylaştırılmasına İlişkin Yönetmelik',
    rg: 'Resmî Gazete 14.04.2008, sayı 26847 (Mükerrer)',
    dayanak: '634 sayılı Kat Mülkiyeti Kanunu md. 42/4 · 5627 sayılı Enerji Verimliliği Kanunu',
    sonDegisiklik: 'RG 08.07.2019, sayı 30825 — yalnız md. 10/1 (yetkili firma şartları); paylaşım hükümleri 2008 metniyle aynı',
    kontrol: '2026-11-21',
    uyari: 'Bu özet teknik bilgilendirme içindir; somut olaya hukuki yorum için uzman / hukuk danışmanı onayı gerekir.'
  };
  const ESKI_SURUMLER = [];

  // ---- Yönetmelik (madde / fıkra) ----
  // etiket: motorun şikayet türü ve soru eşleştirmesi için. anahtar: soru metninde aranacak kelime kökleri (aksansız, küçük harf).
  const MEVZUAT = [
    { id: 'm1', madde: '1', konu: 'Amaç ve kapsam', etiket: ['genel'],
      anahtar: ['amac', 'kapsam', 'hangi bina', 'yonetmelik nedir'],
      metin: 'Birden fazla bağımsız bölümü olan, merkezî ya da bölgesel ısıtmalı ve sıhhî sıcak su sistemli binalarda ısıtma ve sıcak su giderlerinin bağımsız bölüm kullanıcılarına nasıl paylaştırılacağını düzenler.' },
    { id: 'm2', madde: '2', konu: 'Dayanak', etiket: ['genel'],
      anahtar: ['dayanak', 'kanun', 'kat mulkiyeti', 'enerji verimliligi'],
      metin: 'Yönetmelik 634 sayılı Kat Mülkiyeti Kanunu\'nun 42. maddesinin 4. fıkrasına dayanır; paylaşım sistemi kurma zorunluluğu 5627 sayılı Enerji Verimliliği Kanunu\'ndan gelir.' },
    { id: 'm3', madde: '3', konu: 'Tanımlar — ölçüm cihazları', etiket: ['sayac', 'genel'],
      anahtar: ['pay olcer', 'payolcer', 'isi olcer', 'kalorimetre', 'isi sayaci', 'tanim', 'fark ne'],
      metin: 'Isı ölçer (pay ölçer): radyatörün üzerine ya da girişine takılan, radyatörün verdiği ısıyı kaydeden cihaz. Isı sayacı (kalorimetre): suyun debisini ve gidiş-dönüş sıcaklık farkını ölçerek bağımsız bölüme giren ısı enerjisini doğrudan ölçen cihaz. Gider paylaşım belgesi: binanın toplam ısı / sıcak su tutarının kullanım miktarlarına göre bağımsız bölümlere dağıtıldığı belge.' },
    { id: 'm5-1', madde: '5', fikra: '1', konu: 'Paylaştırılan giderler', etiket: ['genel', 'yuksek'],
      anahtar: ['hangi gider', 'isletme gideri', 'neler dahil', 'neye gore paylas'],
      metin: 'Paylaştırılan giderler: merkezî ısıtma sisteminin işletme giderleri ile bağımsız bölümlerin ısı ve sıhhî sıcak su kullanım giderleri.' },
    { id: 'm5-2', madde: '5', fikra: '2', konu: 'Ölçüm cihazı takılması ve müdahale yasağı', etiket: ['sayac'],
      anahtar: ['sayac takil', 'izin', 'mudahale', 'sokme', 'kurcala', 'sayaci sok', 'takmak zorunda', 'zorunlu mu'],
      metin: 'Bağımsız bölümlere tüketimi ölçen cihazlar takılır. Kullanıcı montaja izin vermek zorundadır; arıza ve bakım dışında cihaza müdahale edemez.' },
    { id: 'm5-3', madde: '5', fikra: '3', konu: 'Okuma ve belge', etiket: ['sayac', 'genel'],
      anahtar: ['ne zaman okun', 'okuma', 'kac ayda', 'aylik', 'belge'],
      metin: 'Tüketim aylık ya da belirli dönemlerde ölçülür ve her bağımsız bölüm için gider paylaşım belgesi düzenlenir.' },
    { id: 'm5-4', madde: '5', fikra: '4', konu: 'Ortak alanlar ölçülmez', etiket: ['ortak', 'hicKullanmadim'],
      anahtar: ['ortak alan', 'merdiven', 'giris holu', 'kazan dairesi', 'kapici', 'havuz', 'sauna'],
      metin: 'Merdiven sahanlığı, giriş holü, ısı merkezi gibi ortak alanlarda tüketim ölçülmez (bunların gideri ortak kullanım payıyla karşılanır). Yüzme havuzu, sauna, kapıcı dairesi gibi çok tüketen yerler ise ölçülür.' },
    { id: 'm5-5', madde: '5', fikra: '5', konu: 'Termostatik vana', etiket: ['tasarruf', 'sayac'],
      anahtar: ['termostatik', 'vana', 'ts en 215'],
      metin: 'Merkezî ısıtmalı binalarda radyatörlerde TS EN 215\'e uygun termostatik radyatör vanası kullanılır.' },
    { id: 'm5-6', madde: '5', fikra: '6', konu: 'Asgari 15 °C', etiket: ['hicKullanmadim', 'yuksek'],
      anahtar: ['15 derece', '15 c', 'asgari', 'kapatabilir miyim', 'kapatsam', 'hic yakmadim', 'bos daire', 'kullanmadim', 'evde yoktum', 'petek kapali'],
      metin: 'Merkezî sistemle ısıtılan bağımsız bölümlerde mahal sıcaklığı en az 15 °C olacak şekilde ayarlanır. Bu nedenle radyatörler tamamen kapatılsa da daire asgari ısınmadan yararlanmış sayılır ve bu düzeyin gideri paylaştırılır.' },
    { id: 'm5-7', madde: '5', fikra: '7', konu: 'Gider paylaşım bildiriminde bulunması gerekenler', etiket: ['genel', 'sayac', 'yuksek'],
      anahtar: ['bildirim', 'faturada ne yaz', 'endeks', 'ilk son', 'belgeyi gor', 'dokum', 'detay iste', 'itiraz hakki'],
      metin: 'Bağımsız bölüme verilen bildirimde; kullanıcı ve adres bilgisi, mahaller ve alanları, ölçüm cihazlarındaki önceki ve son değerler ile fark tüketim, ısıtma ve sıcak su gider hesaplama çizelgeleri, bina toplam gideri ve bölümün payı gibi bilgiler yer alır. Sakin, payının hangi verilere dayandığını bu bilgilerle görebilir.' },
    { id: 'm5-8', madde: '5', fikra: '8', konu: 'İlan', etiket: ['genel'],
      anahtar: ['ilan', 'pano', 'liste asil'],
      metin: 'Paylaşım özet listesi bina girişindeki ilan panosunda en az üç gün süreyle ilan edilir.' },
    { id: 'm6', madde: '6', konu: 'Cihaz standardı, muayene ve kalibrasyon', etiket: ['sayac'],
      anahtar: ['kalibrasyon', 'muayene', 'damga', 'standart', 'sayac dogru mu', 'yanlis sayiyor', 'kontrol ettir', 'uretici'],
      metin: 'Isı sayaçları, ısı ölçerler ve sıcak su sayaçları ilgili standartlara ve 3516 sayılı Ölçüler ve Ayar Kanunu\'na uygun olmalıdır. Muayene ve kalibrasyon yetkili kuruluşlarca yapılır; bunların düzenli yaptırılmasından bina sahibi, yönetici / yönetim kurulu ya da enerji yöneticisi sorumludur. Cihaz, tesisatın özelliğine uygun seçilir ve doğru monte edilir.' },
    { id: 'm7-1', madde: '7', fikra: '1-2', konu: 'Tüketime göre paylaşım ve ortak kayıplar', etiket: ['ortak', 'hicKullanmadim', 'komsu'],
      anahtar: ['ortak kullanim', 'kayip', 'm2 ye gore', 'metrekare', 'kapali alan', 'neden m2'],
      metin: 'Yönetici giderleri tüketime göre paylaştırır. Ortak alanların ısı kayıpları, sistem (tesisat) kayıpları ve işletme giderleri bağımsız bölümlerin kapalı alanı (m²) oranında paylaştırılır.' },
    { id: 'm7-3', madde: '7', fikra: '3-5', konu: 'Cihaz türüne göre okuma', etiket: ['sayac'],
      anahtar: ['her radyator', 'pay olcerle', 'farkli cihaz'],
      metin: 'Pay ölçer kullanılan binada her radyatör ayrı ölçülür; ısı sayacı (kalorimetre) kullanılan binada bağımsız bölümün tüketimi doğrudan okunur. Farklı cihaz türleri birlikte kullanılıyorsa önce toplam tüketim belirlenir, sonra her grubun payı hesaplanır.' },
    { id: 'm8-1', madde: '8', fikra: '1', konu: 'Merkezî ısıtmada %70 / %30', etiket: ['yuksek', 'ortak', 'hicKullanmadim', 'komsu', 'birimFiyat'],
      anahtar: ['70', '30', 'yuzde', 'oran', 'nasil hesaplan', 'formul', 'paylasim nasil', 'neye gore'],
      metin: 'Merkezî ısıtmada toplam ısıtma giderinin %70\'i bağımsız bölümlerde ölçülen tüketime göre, %30\'u ise ortak alanlar, sistem kayıpları, asgari ısınma ve işletme giderleri karşılığı olarak kapalı alana (m²) göre paylaştırılır.' },
    { id: 'm8-2', madde: '8', fikra: '2', konu: 'Bölgesel ısıtma', etiket: ['genel'],
      anahtar: ['bolgesel', 'jeotermal', '20', '80'],
      metin: 'Bölgesel ısıtmada toplam ısıtma giderinin %20\'si (asgari ısınma, ortak alan, kayıp ve işletme karşılığı) alana göre, kalanı ölçülen tüketime göre paylaştırılır.' },
    { id: 'm8-3', madde: '8', fikra: '3', konu: 'Isıtma formülü', etiket: ['yuksek', 'komsu', 'genel'],
      anahtar: ['formul', 'p1', 'p2', 'hesap', 'nasil hesaplan'],
      metin: 'Dairenin ısıtma payı P = P1 + P2. P1 (tüketim payı) = 0,70 × M × S / St; P2 (ortak pay) = 0,30 × M × A / At. M: binanın toplam ısıtma gideri; S: dairenin ölçülen tüketimi; St: tüm dairelerin tüketim toplamı; A: dairenin kapalı alanı; At: toplam kapalı alan. Pay ölçerli ve ısı sayaçlı binalarda yapı aynıdır, yalnız S\'nin ölçülme biçimi değişir.' },
    { id: 'm8-4', madde: '8', fikra: '4-5', konu: 'Sıhhî sıcak su', etiket: ['su'],
      anahtar: ['sicak su', 'su sayaci', 'su faturasi', 'litre', 'm3', 'metrekup'],
      metin: 'Merkezî sıcak su gideri bağımsız bölümlerin ölçülen sıcak su tüketimine göre paylaştırılır: P = M × S / St. Sıcak su merkezî ısıtma kazanıyla hazırlanıyorsa, suyu ısıtmak için harcanan yakıt; su hacmi, suyun ısıtıldığı sıcaklık farkı ve yakıtın alt ısıl değerinden hesaplanır ve tutarı M = (harcanan yakıt) × (yakıt birim fiyatı) olur. Kazanın kalan yakıtı ısıtma giderine ayrılır.' },
    { id: 'm9', madde: '9', konu: 'Farklı hesap yapılan durumlar', etiket: ['genel'],
      anahtar: ['on odemeli', 'kartli', 'jeotermal', 'ana sayac'],
      metin: 'Ön ödemeli ısı sayacı sistemlerinde bildirim ve %70/%30 hükümleri uygulanmayabilir. Ana ısı sayacı ve daire sayaçları olan jeotermal kaynaklı sistemlerde ortak gider, ana sayaç ile daire sayaçları toplamı arasındaki farktır ve kapalı alana göre paylaştırılır.' },
    { id: 'm10', madde: '10', konu: 'Yetkili ölçüm firmaları', etiket: ['genel'],
      anahtar: ['yetkili firma', 'yetki belgesi', 'bakanlik', 'firma sartlari'],
      metin: 'Ölçüm ve paylaşım hizmeti veren firmalar Bakanlıkça yetkilendirilir; başvuruda en az 1000 bağımsız bölümü beş iş gününde okuyabilme ve verileri en az beş yıl saklama kapasitesi ile teknik personel şartları aranır (fıkra 1, 2019 değişikliğiyle).' },
    { id: 'm11-1', madde: '11', fikra: '1', konu: 'Cihaz arızasında pay', etiket: ['sayac', 'yuksek', 'hicKullanmadim'],
      anahtar: ['ariza', 'arizali', 'bozuk', 'okunamadi', 'calismiyor', 'sifir', 'emsal', 'tahmini'],
      metin: 'Ölçüm cihazındaki arıza nedeniyle tüketim belirlenemiyorsa, bağımsız bölümün payı önceki dönem tüketimleri ya da benzer (emsal) bağımsız bölümler esas alınarak belirlenir.' },
    { id: 'm11-2', madde: '11', fikra: '2', konu: 'Dönem içinde kullanıcı değişikliği', etiket: ['genel', 'hicKullanmadim'],
      anahtar: ['tasindim', 'tasindi', 'kiraci', 'yeni tasin', 'cikis', 'devir', 'ev sahibi degisti', 'kullanici degis'],
      metin: 'Dönem içinde kullanıcı değişirse değişiklik günü ara okuma yapılır ve dönem sonunda iki ayrı belge düzenlenir; ara okuma yapılamıyorsa pay, kullanım gün sayısına göre bölünür ve yine iki belge düzenlenir.' },
    { id: 'g1', madde: 'Geçici 1', konu: 'Eski binalar', etiket: ['genel'],
      anahtar: ['eski bina', 'zorunlu', '2007', '2012', 'bireysel', 'kombiye gec'],
      metin: '2 Mayıs 2007\'den önce yapılmış merkezî sistemli binalar için paylaşım sistemine geçiş süresi beş yıldır (5627 sayılı Kanun md. 7/1-c ve geçici 6). Merkezî sistemli binada ısı paylaşımı zorunluluktur.' }
  ];

  // ---- OKUPAY konsol uygulama kuralları (mevzuat değildir) ----
  const KURAL = [
    { id: 'k1', konu: 'Kış paylaşımı', ilgili: ['m8-1', 'm8-3'], etiket: ['yuksek', 'ortak', 'birimFiyat'],
      metin: 'Kış döneminde ısıtma tutarının %70\'i kalorimetrenin ölçtüğü kWh\'a, %30\'u daire m²\'sine (ortak kullanım) göre dağıtılır.' },
    { id: 'k2', konu: 'Asgari ısınma fark bedeli', ilgili: ['m5-6', 'm8-1'], etiket: ['hicKullanmadim', 'yuksek'],
      metin: 'Isınması 15 °C karşılığı asgari düzeyin altında kalan daireye, asgari düzeyle arasındaki tutar "fark bedeli" olarak eklenir. Hiç yakmayan daire de bu tutarı öder.' },
    { id: 'k3', konu: 'Okunamayan kalorimetre', ilgili: ['m11-1'], etiket: ['sayac', 'hicKullanmadim'],
      metin: 'Kalorimetresi okunamayan daire için tüketim, Yönetmeliğin 11. maddesine göre ve site yönetiminin onayıyla belirlenir. Esas olarak binanın m² başına ortalama tüketimi kullanılır; gerekçesi belirtilerek dairenin geçen yılın aynı dönemindeki tüketimi de kullanılabilir. Sayaç değiştirilirse mahsup yapılmaz; onarılan sayaçtan o dönemin gerçek tüketimi okunabilirse fark mahsup edilir.' },
    { id: 'k4', konu: 'Sıcak su', ilgili: ['m8-4'], etiket: ['su'],
      metin: 'Sıcak su payı = sıcak su m³ × su birim fiyatı + sıcak suyu ısıtma payı (sıcak su m³ × yakıt birim fiyatı).' },
    { id: 'k5', konu: 'Yaz paylaşımı', ilgili: ['m8-4', 'm7-1'], etiket: ['su', 'ortak'],
      metin: 'Yaz döneminde ısıtma yoktur; doğalgazın sıcak suya giden kısmı sıcak su tüketimine, kalan kısmı daire m²\'sine göre dağıtılır.' },
    { id: 'k6', konu: 'Hizmet bedeli', ilgili: [], etiket: ['hicKullanmadim', 'yuksek'],
      metin: 'Okuma ve paylaşım hizmet bedeli daire başına sabittir; tüketime bağlı değildir.' },
    { id: 'k7', konu: 'Eşit paylaşım', ilgili: ['m11-1'], etiket: ['sayac', 'hicKullanmadim'],
      metin: 'Bloktaki bütün kalorimetreler 0 ya da okunamamışsa, onay alınarak tutar "Ortak Alan Doğalgaz & Su Gideri" adıyla dairelere eşit dağıtılır.' },
    { id: 'k8', konu: 'Birim fiyatlar', ilgili: [], etiket: ['birimFiyat'],
      metin: 'Doğalgaz birim fiyatı = bina doğalgaz faturası ÷ harcanan m³. Su birim fiyatı sabit tanımlanır ya da su faturası ÷ binanın toplam m³\'ü ile bulunur. Isınmada kWh başına tutar = binanın ısınma tutarı ÷ binanın toplam kWh\'ı; tesisat kayıpları ve sıcak suya giden gaz nedeniyle aydan aya oynar.' }
  ];

  // ---- Tasarruf öneri havuzu (kurgu 4.8; ilk 12 madde OKUPAY metni, kısa hali) ----
  const ONERI = [
    { no: 1, etiket: 'havalandırma', metin: 'Evi kısa ve tam havalandırın (5–10 dakika, pencereler tam açık); vasistası uzun süre açık bırakmayın.' },
    { no: 2, etiket: 'sıcaklık', metin: 'Yaşam alanlarında oda sıcaklığını 20–21 °C civarında tutun; gereğinden yüksek ayardan kaçının.' },
    { no: 3, etiket: 'petek', metin: 'Peteklerin önünü mobilya ve perdeyle kapatmayın.' },
    { no: 4, etiket: 'yalıtım', metin: 'Pencere ve kapılardaki hava kaçaklarını fitil / bantla giderin.' },
    { no: 5, etiket: 'vana', metin: 'Termostatik vanaları doğru kullanın: istediğiniz kademeye getirip sık sık açıp kapatmayın.' },
    { no: 6, etiket: 'petek', metin: 'Peteklerin üzerini çamaşır ya da örtüyle örtmeyin.' },
    { no: 7, etiket: 'yalıtım', metin: 'Akşamları perdeleri kapatın.' },
    { no: 8, etiket: 'yalıtım', metin: 'Gündüz güneş alan odalarda perdeleri açarak güneşten yararlanın.' },
    { no: 9, etiket: 'vana', metin: 'Kullanmadığınız odaların vanasını kısın; gereksiz ısıtmayın.' },
    { no: 10, etiket: 'tesisat', metin: 'Isınmayan ya da yarısı ısınan peteklerin havasını aldırın / tesisatı kontrol ettirin.' },
    { no: 11, etiket: 'alışkanlık', metin: 'Sıcaklık ayarını sık değiştirmeyin; sabit bir ayar daha az enerji harcatır.' },
    { no: 12, etiket: 'alışkanlık', metin: 'Ev içinde mevsime uygun giyinin.' },
    // v7.31: ısı verimliliği önerileri (OKUPAY metni) — havlupan, pencere açıkken ısıtma, uzun süre evde olmama
    { no: 13, etiket: 'havlupan', metin: 'Havlupanı yalnızca ihtiyaç duyduğunuz saatlerde kullanın; vanası varsa işiniz bitince kısın. Vanası yoksa yönetimle kontrol vanası takılmasını değerlendirin.' },
    { no: 14, etiket: 'havalandırma', metin: 'Pencereyi açmadan önce petek vanasını kısın, havalandırma bitince eski ayarına getirin; açık pencerenin önünde ısıtmayı sürdürmeyin.' },
    { no: 15, etiket: 'alışkanlık', metin: 'Birkaç gün evde olmayacaksanız vanaları en düşük kademeye alın; donma riski nedeniyle tamamen kapatmayın.' }
  ];
  // durum → seçilecek öneriler (kurgu 4.8 "Seçim kuralı")
  const ONERI_SECIM = { A: [], B1: [2, 5, 9, 12], B2: [1, 5, 4, 3], C: [10, 1, 2, 11], Cp: [1], D: [] };
  // sakin "nasıl tasarruf ederim" diye sorduysa (durum ne olursa olsun) — hazır mesaj
  const TASARRUF_MESAJI = { baslik: 'Isınma tasarrufu için öneriler', imza: 'Okupay – Teknik Bilgilendirme', maddeler: [1, 2, 3, 5, 9, 7, 11] };
  const IMZA = 'Okupay';

  // ---- v7.31 Isı verimliliği kullanıcı önerileri (OKUPAY metni; sakin cevabının ve sakin PDF'in EN ALTINA eklenir) ----
  // Seçenekler: yok · kisa · standart (OKUPAY metni aynen, varsayılan) · ayrintili (standart + her madde için "Nasıl uygularım?" + sonucu görme yolu).
  // Ayrıntılı metin, kendini daire sakininin yerine koyarak yazıldı: önce neden, sonra bugün yapılacak küçük adım, sonra işe yaradığını nasıl göreceği.
  // Hiçbir rakam yeni hesaplanmaz; yüzde / tasarruf vaadi yazılmaz; daireler arası kıyas yoktur.
  const VERIMLILIK = {
    baslik: 'ISI VERİMLİLİĞİNİ ARTIRMAK İÇİN KULLANICI ÖNERİLERİ',
    giris: 'Isınma giderlerini azaltmak ve daire içerisindeki ısı enerjisinden daha verimli yararlanmak için aşağıdaki hususlara dikkat edilmesi önerilir:',
    maddeler: [
      { no: 1, baslik: 'Oda sıcaklığı', kisa: 'Yaşam alanlarında 20–21 °C yeterlidir; daha yüksek ayardan kaçının.',
        metin: 'Yaşam alanlarında oda sıcaklığının genel olarak 20–21 °C seviyesinde tutulması, konfor ve enerji verimliliği açısından uygun bir başlangıçtır. Gereğinden yüksek sıcaklık ayarlarından kaçınılmalıdır.',
        uygula: 'Salona basit bir oda termometresi koyup gerçek sıcaklığı görün; çoğu zaman vana ayarından daha yüksek olduğu fark edilir. Evde olmadığınız saatlerde ve gece yatak odasında bir kademe düşük tutmak yeterlidir.' },
      { no: 2, baslik: 'Doğru havalandırma', kisa: 'Vasistası açık bırakmayın; günde 2–3 kez yaklaşık 5 dakika pencereyi tam açın.',
        metin: 'Pencerelerin uzun süre vasistas konumunda açık bırakılması yerine, günde 2–3 kez yaklaşık 5 dakika tamamen açılarak kısa süreli ve etkili havalandırma yapılmalıdır.',
        uygula: 'Karşılıklı iki pencereyi birlikte açarsanız hava birkaç dakikada yenilenir; duvarlar ve eşyalar soğumaz, ev kısa sürede eski sıcaklığına döner. Havalandırmadan önce petek vanasını kısmayı unutmayın.' },
      { no: 3, baslik: 'Peteklerin kullanım şekli', kisa: 'Petek önünü ve üstünü mobilya, perde ya da çamaşırla kapatmayın.',
        metin: 'Radyatörlerin önü ve üstü mobilya, perde veya benzeri eşyalarla kapatılmamalıdır. Isının oda içerisinde serbestçe yayılması sağlanmalıdır.',
        uygula: 'Peteğin önünde bir elin rahatça geçebileceği boşluk bırakın, perdeyi petek hizasında bitirin, üzerine çamaşır asmayın. Peteğin üstü sıcak, altı soğuk kalıyorsa (ya da bir kısmı hiç ısınmıyorsa) tesisatta hava olabilir; yönetime bildirin.' },
      { no: 4, baslik: 'Termostatik vana kullanımı', kisa: 'Vanayı bir kez ihtiyacınıza göre ayarlayın; sık açıp kapatmayın.',
        metin: 'Termostatik vanalar oda sıcaklığına göre sıcak su akışını düzenler. Oda yeterli sıcaklığa ulaştığında vana akışı azaltarak gereksiz ısı tüketiminin önüne geçilmesine yardımcı olur. Vanalar oda ihtiyacına göre ayarlanmalıdır.',
        uygula: 'Vanadaki rakamlar derece değil kademedir; genellikle orta kademe 20 °C civarına karşılık gelir. Orta kademede başlayın, bir gün bekleyin, sonra gerekirse bir kademe değiştirin. Vana kendi kendine dengeler; elle sürekli oynamak bu dengeyi bozar.' },
      { no: 5, baslik: 'Havlupanların kontrollü kullanımı', kisa: 'Havlupanı yalnızca gerektiğinde kullanın; mümkünse kontrol vanası taktırın.',
        metin: 'Havlupanlarda çoğunlukla termostatik vana bulunmadığından, ısıtma sistemi çalıştığı sürece sıcak su dolaşımı devam edebilir. Bu durum, ihtiyaç olmadığı zamanlarda da ortama sürekli ısı aktarılmasına neden olabilir. Havlupanların yalnızca ihtiyaç halinde kullanılması, mümkünse uygun kontrol vanası ile donatılması önerilir.',
        uygula: 'Havlupanın vanası varsa havlu kurutacağınız saatler dışında kısın. Vanası yoksa banyonun gün boyu sıcak kalması havlupandan geliyor olabilir; bunu yönetimle konuşup uygun bir kontrol vanası takılmasını değerlendirin (tesisata müdahaleyi yetkili servis yapmalıdır).' },
      { no: 6, baslik: 'Isıtma sisteminin gereksiz çalışmasının önlenmesi', kisa: 'Pencere açıkken ısıtmayı sürdürmeyin.',
        metin: 'Pencereler açıkken ısıtmanın gereksiz yere sürdürülmesinden kaçınılmalı; oda sıcaklığı, ısıtma süresi ve kullanıcı ihtiyacı birlikte değerlendirilmelidir.',
        uygula: 'Pencereyi açarken petek vanasını kısın, kapatınca eski kademeye getirin. Birkaç gün evde olmayacaksanız vanaları en düşük kademeye alın; donma riski nedeniyle tamamen kapatmayın.' }
    ],
    onemli: 'Isı tüketimini azaltmanın temel yolu, konfor şartlarını koruyarak gereksiz ısı aktarımını ve kontrolsüz sıcak su dolaşımını önlemektir.',
    sonuc: 'Bu önerilerin etkisini, bir sonraki dönem paylaşımında kendi ısınma kWh değerinizi bu dönemle karşılaştırarak görebilirsiniz. Peteğinizin ısınmadığını, vananın takılı kaldığını ya da havlupanın sürekli sıcak olduğunu fark ederseniz yönetime bildirmeniz yeterlidir.',
    secenekler: [
      { id: 'yok', ad: 'Ekleme' },
      { id: 'kisa', ad: 'Kısa (6 satır özet)' },
      { id: 'standart', ad: 'Standart (OKUPAY metni)' },
      { id: 'ayrintili', ad: 'Ayrıntılı (nasıl uygularım + sonucu görme)' }
    ],
    varsayilan: 'standart'
  };

  // ---- Şikayet türleri (kurgu bölüm 5) ----
  // kelime: aksansız küçük harf kökler; motor sayarak en olası türleri önerir, personel onaylar.
  const TURLER = [
    { id: 'yuksek', ad: 'Yüksek fatura', kelime: ['yuksek', 'fazla gel', 'cok gel', 'pahali', 'kabarik', 'neden bu kadar', 'artmis', 'artti', 'fahis', 'tuzlu', 'cok tutmus', 'yuksek gel'] },
    { id: 'birimFiyat', ad: 'Birim fiyat', kelime: ['birim fiyat', 'fiyat', 'her ay degis', 'kwh fiyat', 'tarife', 'zam', 'kwh basina'] },
    { id: 'hicKullanmadim', ad: 'Hiç kullanmadım', kelime: ['hic yakmadim', 'kullanmadim', 'evde yoktum', 'bos', 'kapali', 'yakmiyorum', 'acmadim', 'tatil', 'oturmuyorum', 'kimse yok', 'hic acmad'] },
    { id: 'komsu', ad: 'Komşuyla kıyas', kelime: ['komsu', 'yan daire', 'ust kat', 'alt kat', 'digerleri', 'benden az', 'herkes'] },
    { id: 'sayac', ad: 'Sayaç hatası iddiası', kelime: ['sayac', 'kalorimetre', 'yanlis say', 'yanlis okun', 'bozuk', 'ariza', 'okunmamis', 'endeks', 'pay olcer'] },
    { id: 'gecenYil', ad: 'Geçen yıla göre', kelime: ['gecen yil', 'gecen kis', 'gecen sene', 'gecen sezon', 'gecen yilin'] },
    { id: 'su', ad: 'Su', kelime: ['su fatura', 'sicak su', 'soguk su', 'su sayac', 'su yuksek', 'su fazla', 'm3', 'metrekup'] },
    { id: 'tasarruf', ad: 'Nasıl tasarruf ederim', kelime: ['tasarruf', 'ne yapmam', 'nasil azalt', 'dusurmek', 'oneri', 'nasil daha az'] },
    { id: 'diger', ad: 'Diğer (kapsam dışı)', kelime: ['odeme', 'kredi kart', 'iban', 'taksit', 'gecikme faizi', 'aidat', 'yonetici', 'makbuz', 'banka'] }
  ];
  // tür → cevapta öne çıkacak mevzuat parçaları
  const TUR_MEVZUAT = {
    yuksek: ['m8-1', 'm5-7'], birimFiyat: ['m8-1', 'm8-4'], hicKullanmadim: ['m5-6', 'm7-1', 'm8-1'], komsu: ['m8-3', 'm7-1'],
    sayac: ['m6', 'm11-1', 'm5-2'], gecenYil: ['m8-1'], su: ['m8-4'], tasarruf: ['m5-5', 'm5-6'], diger: []
  };

  // v7.15 Rapor için sade açıklamalar ("mala anlatır gibi"): kalem ne demek, terim ne demek
  const KALEM_ACIKLAMA = {
    isinma: 'Dairenizdeki ısı sayacının (kalorimetre) ölçtüğü ısıya göre ödenen kısım. Ne kadar ısınırsanız o kadar artar. Binanın ısıtma giderinin %70\'i bu yolla dağıtılır.',
    ortakKul: 'Merdiven, giriş, kazan dairesi gibi ortak yerlerin ısınması ve borulardaki kayıplar. Kimse ölçmez; herkes evinin m²\'si kadar öder (ısıtmanın %30\'u).',
    fark: 'Evin en az 15 °C sayılması kuralı. Hiç yakmayan ya da çok az yakan daire, bu asgari ısınmanın bedelini tamamlar.',
    sicak: 'Musluktan akan sıcak su: suyun kendi bedeli + o suyu ısıtmak için yakılan gaz. Sıcak su sayacına göre.',
    soguk: 'Soğuk su sayacınızdan okunan m³ × su birim fiyatı.',
    diger: 'Binanın ortak giderleri (ortak alan gazı / suyu vb.). Tüketime bağlı değildir.',
    hizmet: 'Sayaç okuma ve paylaşım hizmetinin daire başı sabit bedeli.'
  };
  const SOZLUK = [
    ['kWh', 'Isı miktarının birimi. Elektrikteki kWh gibi düşünün: sayaç dairenize giren ısıyı kWh olarak sayar.'],
    ['Kalorimetre (ısı sayacı)', 'Dairenize giren sıcak suyun miktarını ve gidiş-dönüş sıcaklık farkını ölçüp harcanan ısıyı hesaplayan cihaz.'],
    ['m² payı', 'Dairenizin m²\'sinin binadaki bütün dairelerin m² toplamına oranı. Ortak giderleri bu oranda ödersiniz.'],
    ['Binadaki payınız', 'Faturanızın binanın o dönemki toplam giderine oranı. m² payınızdan çok yüksekse daireniz ortalamadan fazla tüketiyordur.'],
    ['m²\'ye göre olması gereken', 'Binanın toplamı × sizin m² payınız. Herkes evinin büyüklüğü kadar tüketseydi ödeyeceğiniz tutar; kıyas içindir, fatura değildir.'],
    ['Birim fiyat', 'Binanın gaz faturası ÷ binanın harcadığı gaz (₺/m³) ya da ısınmada kWh başına düşen tutar. Zam gelince ya da bina çok yakınca değişir.'],
    ['Fark bedeli', 'En az 15 °C kuralı gereği, çok az ısınan daireye eklenen tamamlama bedeli.'],
    ['Emsal', 'Sayaç okunamazsa dairenin önceki dönemleri ya da benzer daireler esas alınarak yapılan hesap (Yönetmelik md. 11/1).']
  ];

  const B = { KAYNAK, KALEM_ACIKLAMA, SOZLUK, ESKI_SURUMLER, MEVZUAT, KURAL, ONERI, ONERI_SECIM, TASARRUF_MESAJI, IMZA, VERIMLILIK, TURLER, TUR_MEVZUAT };
  root.OKUAI_BILGI = B;
  if (typeof module !== 'undefined' && module.exports) module.exports = B;
})(typeof self !== 'undefined' ? self : this);
