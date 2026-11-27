# Mobil prototip: kapsam ve canlıya geçiş

## Teslim edilen yapı

Mevcut HTML/CSS/JavaScript vatandaş PWA'sı korundu. `citizen-experience.js/css` ortak ekranları tamamlar. `index.html` gerçek `AkilliBayatApi` bağlantısını kullanır. Üretilen `prototype.html` açık `bayat-mode=prototype` meta işaretiyle ayrı `BayatPrototypeApi` adaptörünü kullanır. URL parametresiyle canlı uygulamaya demo yetkisi verilmez. Demo adaptörü ağ isteği yapmaz, canlı erişim/yenileme tokenı yazmaz.

Android kabuğu aynı sunum varlıklarını `WebViewAssetLoader` ile uygulama içi HTTPS kökeninden açar. JavaScript native köprüsü yoktur; harici kaynak yüklemeleri engellenir. Dosya seçimi sistem seçicisi, fotoğraf paylaşımı dar kapsamlı FileProvider üzerinden yapılır. Yedekleme/devretme kapalıdır. Paket debug edilemez ancak **geliştirme anahtarıyla imzalı demo** niteliğindedir.

Bilgisayar başlatıcısı .NET Windows uygulamasıdır; yalnız 127.0.0.1:4187 üzerinde izinli statik dosyaları sunar. Veritabanı çalıştırmaz. Tarayıcı oturumu ve demo içerikleri yereldir.

## İşlev ayrımı

| Alan | Prototipte | Mevcut canlı PWA katmanında |
|---|---|---|
| Giriş / profil / tercihler | Ortak demo hesabı, yerel kalıcılık | Mevcut kimlik ve profil API'leri |
| Talep oluşturma / takip / iptal / değerlendirme | Cihazda kayıt; açık demo süreç ilerletme | Mevcut başvuru API'leri; demo ilerletme düğmesi yok |
| Fotoğraf / belge | IndexedDB, tarama yapılmadığı belirtilir | Mevcut yükleme ve tarama durumu API'leri |
| Bildirim merkezi | Yerel olay bildirimi ve ilgili kayda geçiş | Uygulama içi bildirim API'si; native push ayrı iş |
| İçerik / favoriler | Kurgusal içerik, yerel favoriler | Mevcut yayın ve favori API'leri |
| Anket | Bir kez yanıt, yerel saklama | Mevcut survey response API; yönetici soru şemasıyla kabul testi gerekli |
| Etkinlik | Yerel plan listesi; kontenjan ayrılmaz | Takvim hatırlatma dosyası; rezervasyon API'si yok |
| Vergi / su faturası | Açıkça belirtilen ödeme simülasyonu | Tahsilat entegrasyonu yok; resmî site yönlendirmesi |
| İmar / ruhsat / nikâh | Yerel hazırlık taslağı | Kurumsal süreç/randevu entegrasyonu yok |
| Harita | Şematik kart + ayrı Google Maps bağlantısı | Koordinat seçme/geolocation; yerel native GPS entegrasyonu ayrıca gerekir |
| Yardımcı | Yerel hizmet yönlendirmesi | Üretken yapay zekâ / canlı destek değildir |
| Eczane / acil durum | Kurgusal ve uyarılı örnekler | Belediyece doğrulanmış güncel içerik gerekir |

## Canlı kullanımın ön koşulları

Bu sürüm **sunulabilir bir prototiptir**, “yalnızca bir sunucu adresi girilince bütün kurumsal işlemler tamamlanır” iddiası taşımaz.

1. Kurumsal HTTPS alan adı/sunucu, CORS, yedekleme, izleme, kaynak ve veri saklama politikalarını belirleyin. Kullanıcının henüz kurumsal sunucu adresi yok.
2. Ayrı üretim Android kimliği, belediyeye ait imza anahtarı, sürüm/güncelleme politikası ve Play Console sürecini tamamlayın. Demo anahtarını kullanmayın.
3. Gerçek Android istemcide güvenli oturum saklama, çıkış, süre dolumu ve parola kurtarma akışını cihazda doğrulayın. Demo localStorage oturumunu üretim kimlik doğrulaması olarak kullanmayın.
4. Konum/kamera/galeri izinleri, geri tuşu, klavye, ekran çentikleri ve erişilebilirliği hedef Android cihazlarda test edin. Bu teslimde bağlı fiziksel Android cihaz yoktu; APK derleme ve imza kontrolü cihaz kabul testinin yerini tutmaz.
5. Native push sağlayıcısı, cihaz kaydı ve izin/iptal akışını bağlayın; uygulama içi bildirim ile push'u karıştırmayın.
6. Su/vergi tahsilatı, imar/ruhsat/nikâh ve etkinlik rezervasyonu isteniyorsa belediyenin yetkili servisleri ve sözleşmeleriyle entegre edin. Gerçek ödeme verisini demo formlarında toplamayın.
7. Gömülü gerçek harita kullanılacaksa sağlayıcı/lisans/API anahtarı kısıtları ve adres verisi doğruluğunu kararlaştırın. Şematik alanları gerçek harita olarak sunmayın.
8. Belediye tarafından onaylanmış KVKK aydınlatma metinlerini, erişim/hesap kapatma süreçlerini ve eczane/acil durum kaynaklarını yayınlayın. Kurgusal veriyi üretime taşımayın.
9. Uçtan uca vatandaş → backend → yetkili yönetici → vatandaş kabul testi, dosya güvenlik taraması, yetki sınırları, yük/izleme ve felaket kurtarma testini tamamlayın. Başvuru listesinde çoklu sayfa davranışı ve üretim hacmi ayrıca doğrulanmalı.

## Geliştirici için yeniden derleme

Kaynak paketini açıp kök dizinde:

```powershell
node delivery/build-mobile-prototype.mjs
./delivery/prepare-android-tools.ps1
./delivery/build-mobile-android.ps1
dotnet publish mobile_presentation_launcher/MobilePresentation.csproj -c Release -r win-x64 --self-contained true -o artifacts/mobile-prototype/desktop
```

`prepare-android-tools.ps1` JDK 17, Android SDK 35 ve Gradle 8.11.1'i yalnız proje `.tools/mobile-android` klasörüne indirir; SHA-256 doğrular. İlk çalıştırma ağ ve SDK lisans kabulü gerektirir. Global araç kurulumu veya eski yazılım kaldırma yapmaz. .NET 9 SDK ve Node.js derleme makinesinde gerekir; son kullanıcıya dağıtılan exe bunların kurulumunu istemez.

Android bağımlılıkları API 35 ile uyumlu sabit sürümlerdir. Lint'te yeni kütüphane sürümü, JavaScript gerekliliği ve ikon yerleşimi uyarıları bulunur; hatalar sıfırdır. Canlıya geçerken sürüm/güvenlik değerlendirmesi yenilenmelidir.

Kaynak: [Android yerel içerik yükleme rehberi](https://developer.android.com/develop/ui/views/layout/webapps/load-local-content), [AGP 8.9 uyumluluk tablosu](https://developer.android.com/build/releases/agp-8-9-0-release-notes).

## Tasarım sistemi

Merkezi semantik tokenlar `premium.css`, modül bileşenleri `citizen-experience.css` içindedir. Açık tema lacivert `#0B2545`, mavi `#1559B8`, turkuaz `#08777E`, arka plan `#F5F7FB`; koyu tema zemin `#0B1422`, yüzey `#121F30`, metin `#EDF3FC`. Sistem fontları çevrimdışı çalışır. Her iki tema için metin/zemin kontrast kontrolleri bulunur. 360–412 px telefon ve geniş ekran telefon çerçevesi; form/modal/boş-hata-yükleniyor durumları ortak bileşenleri kullanır.
