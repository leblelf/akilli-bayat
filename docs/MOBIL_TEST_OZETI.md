# Mobil prototip doğrulama özeti

17 Kasım 2026 · 1.0.0-demo

## Geçen kontroller

- **19 tarayıcı senaryosu:** demo giriş; 7 hizmet merkezi; Türkçe arama; zorunlu form alanları; fotoğraf/IndexedDB ve açık konum seçimi; süreç, değerlendirme ve ek önizleme; takip filtreleri; tek yanıtlı anket; favori ve etkinlik planı; profil; onaylı ödeme simülasyonu; yerel işlem taslağı; bildirimden ilgili kayda geçiş; açık/koyu tema ve çevrimdışı yeniden açılış; ekran genişlikleri; iptal/okundu/tercihler; boş ve hata; sıfırlama; demo sırasında API çağrısı ve JavaScript hatası oluşmaması.
- **11 gerçek API + DOM testi:** mevcut canlı PWA'nın kayıt, oturum, profil XSS koruması, konum/zorunlu alan, başarısız gönderim, gerçek talep oluşturma, boş/hata/çıkış, klavye, içerik durumları ve görsel URL güvenliği.
- **22 semantik renk çifti:** her iki temada metin/zemin kontrastı en az 4,5:1; azaltılmış hareket, odak stili ve çevrimdışı varlık kaydı.
- **Android:** release APK derleme, lint (0 hata, 6 uyarı), APK v2 imza doğrulaması, paket/SDK bilgisi kontrolü. Minimum SDK 26 (Android 8), hedef SDK 35.
- **Windows sunum başlatıcısı:** self-contained WinExe derlendi. Yerel sunum açma ve izin verilmeyen dosyaya 404 döndürme self-test'i çıkış kodu 0 ile geçti. CMD açan kabuk çalıştırma yolu yok.
- **Görsel kontrol:** açık/koyu ana ekran, hizmetler, başvuru sonucu ve süreç, 1440 px bilgisayar telefon çerçevesi incelendi.
- **Boyutlar:** 360, 390, 412, 768 ve 1440 px; ana sayfa, hizmetler, profil ve takipte yatay taşma yok.

Makine tarafından üretilen ayrıntılı sonuçlar ve loglar `06_Test_Kanitlari` klasöründedir. Ekran görüntülerinde görülen kayıtlar otomatik testin kurgusal örnekleridir; paket başlangıç verisine gerçek kişi eklenmedi.

## Henüz doğrulanmayanlar

Fiziksel Android cihaz bağlı değildi. Telefonda kamera/galeri, klavye, geri tuşu, üreticiye özgü WebView davranışı ve pil/arka plan davranışı test edilmedi. APK doğrulaması fiziksel cihaz kabulü anlamına gelmez.

Android demo PDF indirmeyi desteklemez; fotoğraf önizlemesi vardır, bilgisayarda dosya indirilebilir. Native push, üretim oturum deposu, ödeme, resmî randevu ve harita sağlayıcısı entegrasyonları üretim işleri olarak ayrıca listelenmiştir.

Tarayıcı testleri Chrome ile izole profilde yürütüldü. Gerçek belediye kişileri, yönetici oturumu, üretim veritabanı ve kurulu yönetici uygulaması değiştirilmedi.
