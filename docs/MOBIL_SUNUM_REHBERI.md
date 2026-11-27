# Akıllı Bayat · Vatandaş Mobil Sunumu

Sürüm: **1.0.0-demo**. Mevcut vatandaş mobil projesi üzerine geliştirilmiştir. Yönetici masaüstü uygulamasından ayrı çalışır.

## Bilgisayarda açma

`02_Bilgisayar/BayatMobilSunum.exe` dosyasını açın. Telefon görünümü varsayılan tarayıcıda açılır; CMD veya terminal penceresi açılmaz. Windows x64 için hazırlanmıştır, Node.js veya .NET kurulumu istemez.

İlk açılışta tarayıcıya izin verin. Sunumu yeniden açmak için exe'ye yeniden tıklayabilirsiniz. Pencereyi büyütebilir, tarayıcıda F11 ile tam ekran kullanabilirsiniz. Sunumun yerel yardımcı uygulamasını kapatmak için Windows bildirim alanındaki Akıllı Bayat Mobil Sunum simgesine sağ tıklayıp **Sunumu kapat** seçin. 4187 portu yalnızca bu bilgisayarda dinlenir; LAN'a açılmaz.

Klasörü başka bilgisayara kopyalarken `02_Bilgisayar` klasörünün tamamını taşıyın. `web` klasörünü exe'den ayırmayın. Windows yayıncı sertifikası henüz yoktur; dosyanın kaynağı ve paket doğrulaması kontrol edilmeden güvenlik uyarılarını geçmeyin.

## Android telefonda açma

1. `01_Android/Akilli-Bayat-Vatandas-Demo-1.0.0.apk` dosyasını telefona aktarın.
2. Android 8.0 veya üzeri ve güncel Android System WebView/Chrome kullanın.
3. Dosya yöneticisinden APK'yı açın. Gerekirse yalnızca kullandığınız dosya yöneticisine bu APK için kurulum izni verin; sistem güvenlik korumalarını kapatmayın. Kurulumdan sonra bu izni geri kapatabilirsiniz.
4. **Akıllı Bayat Demo** simgesini açın.
5. **Demo hesabıyla keşfet** düğmesine basın.

Bu APK internetsiz sunum için hazırlanmıştır. Gerçek konum izni, internet, SMS, kişiler ve geniş depolama izni istemez. Harici belediye/harita bağlantıları, sizin onayınızla ayrı tarayıcıda açılır ve internet gerektirir. Kamera veya dosya seçimi telefonun sistem uygulamasını kullanır. Android'de seçilen fotoğraf uygulamada önizlenebilir; PDF/dosya indirme bu demo kabuğunda yoktur, bilgisayar sürümünü kullanın.

APK, üretimden ayrı `tr.bayat.belediye.vatandas.demo` kimliği ve geliştirme imzasıyla paketlenmiştir. Google Play'e yüklenmek için hazırlanmış üretim paketi değildir.

## Giriş

En kolay yol: **Demo hesabıyla keşfet**.

- E-posta: `sunum@bayat.demo`
- Şifre: `BayatDemo2026!`

Bu bilgiler herkese açık sunum hesabıdır, gerçek sistemin yönetici hesabı değildir. Demo oturumu aynı cihazda kapatıp açınca devam eder. **Çıkış Yap** veya **Sıfırla** ile sonlanır. Ortak demo şifresi değiştirilemez.

## 5 dakikalık sunum

1. **Ana Sayfa:** kurumsal kimlik, hızlı hizmetler ve açık/koyu temayı gösterin.
2. **Yeni talep:** kategori seçin; başlık/açıklama/adres yazın. Fotoğraf ekleyin. **Örnek Bayat konumunu seç** ve bir aciliyet seçin. Kontrol/onay sonrası gönderin.
3. **Başvurularım:** takip numarasını, arama ve durum filtrelerini gösterin.
4. **Başvuru detayı:** **Örnek süreci ilerlet** ile inceleme, atama, işlem ve tamamlanma aşamalarını gösterin. Bu düğme sadece demo sürümündedir. Tamamlanan başvuruyu puanlayın.
5. **Bildirimler:** yeni bildirime basarak ilgili başvuruya dönün.
6. **Hizmetler → Anketler:** bir ankete yanıt verin; tekrar açınca yanıtın korunduğunu gösterin.
7. **Etkinlikler:** planınıza ekleyin. Bir içeriği yıldız düğmesiyle kaydedip **Profil → Favorilerim** üzerinden açın.
8. **Profil:** bilgileri düzenleyin, bildirim tercihlerini ve temayı değiştirin. Uygulamayı yeniden açıp demo oturumunun sürdüğünü gösterin.

İsteğe bağlı: Su Faturası ekranında **Ödeme akışını dene** ile onay penceresini gösterin. Kart alanı yoktur, para çekilmez. Nikâh/Ruhsat/İmar ekranları yerel işlem hazırlık taslağı oluşturur; resmî başvuru veya randevu değildir.

## Veriler ve sıfırlama

Tüm demo kişi, olay, eczane, toplanma alanı, ödeme ve etkinlik kayıtları kurgusaldır. Özellikle eczane nöbeti ve acil toplanma alanı gerçek ihtiyaç için kullanılmamalıdır. Harita alanı açıkça işaretlenmiş şematik bir gösterimdir; dış harita düğmeleri ayrı uygulama açar.

Android ve bilgisayar verileri birbirine veya yönetici uygulamasına senkronize olmaz. Her cihaz kendi demo kayıtlarını saklar. Gerçek kişisel bilgi, özel belge veya ödeme bilgisi girmeyin. Üstteki **Sıfırla** düğmesi onaydan sonra yalnızca demo kayıtlarını ve eklerini temizleyerek başlangıç örneklerini yükler. Mevcut yönetici uygulamasının veritabanına dokunmaz.

## Sunumdan önce kontrol

- Telefonunuza APK'yı kurup fotoğraf seçme ve geri düğmesini bir kez deneyin.
- Bilgisayarda açıp tarayıcı ölçeğini %100 yapın.
- Örnekleri **Sıfırla** ile yenileyin ve demo hesabını açın.
- Sunum sırasında internet kapalıyken başvuru akışını deneyebilirsiniz; yalnız harici bağlantılar internet ister.
- Teknik kapsam ve canlıya geçiş için `MOBIL_CANLIYA_GECIS.md` dosyasını okuyun.
