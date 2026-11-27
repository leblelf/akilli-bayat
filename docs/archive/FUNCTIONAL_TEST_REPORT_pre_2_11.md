# İşlev ve arayüz test raporu — 2.6.0 (tarihsel arşiv; güncel kabul raporu değildir)

7 Kasım 2026. Son çalıştırmaların ham çıktıları ve kaynak parmak izi `06_Test_Kanitlari` klasöründedir.

| Kontrol | Kapsam |
| --- | --- |
| API paketi | 89 test: auth, talep, içerik, mahalle kaynakları, kullanıcı/rol, dosya, ayar, bildirim, rapor, migration ve PWA DOM |
| WPF gerçek API smoke | Geçici API/DB ile personel ekle/seç/düzenle/müdürlük; vatandaş oluştur/detay/düzenle/boş iletişim/filtre; muhtar, müdürlük, içerik filtresi; resmî kaynak ve harita URL'leri |
| Kaynak doğrulama | 71 JS/inline betiğin sözdizimi |
| Mobil tasarım | 22 seçilmiş metin kontrastı, azaltılmış hareket, odak ve offline varlık kaydı |
| WPF sayfalar | 26 ekran × 4 genişlik × 2 tema = 208 yerleşim |
| Tam WPF kabuğu | 5 pencere boyutu × açık/dar menü × 2 tema = 20 yerleşim; logo, aktif menü, komut bağları |
| Grafikler | Veri ekleme/temizleme, tek kategori halka, tek günlük değer ve eksen ölçeği |
| Kaydırma | Sayfa/tablo/liste/metin; tekerlek, sürükleme, sayfa komutu, yatay hareket ve otomatik gizlenme |
| Bağlantı ayarı | URL doğrulama ve ayar birleştirme; testler gerçek kullanıcı ayarını yazmaz |
| Paket | Sürüm eşleşmesi, temiz publish, Inno derlemesi, dosya izin listesi, SHA-256 manifest/ZIP kontrolü |

WPF görselleri gerçek bileşenlerden çevrimdışı üretilir. Dashboard test sayıları veritabanına eklenmez. Pencere boyutları 1180×720, 1366×768, 1440×900, 1600×900, 1920×1080'dir. Test programı kurulu uygulamanın token dosyasını yüklememek için benzersiz `.invalid` API kapsamı kullanır.

**Ayrıca kabul edilmeli:** temiz Windows cihazında installer kurma/güncelleme/kaldırma, gerçek oturumun yeniden açılması, yeni bağlantı penceresinde canlı sağlık kontrolü, WebView2 harita, yüksek DPI, ekran okuyucu, fiziksel mobil cihazlar ve imzalı güncelleme/rollback. Bu senaryolar burada yapılmış gibi raporlanmaz.
