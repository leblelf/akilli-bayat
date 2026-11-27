# Akıllı Bayat 2.9.0 / Vatandaş Android 1.4.0

21 Kasım 2026 geliştirme ve teslim kapsamı. Önceki 2.8.0 özellikleri korunur. Kurumsal HTTPS sunucusu henüz olmadığı için bu paket **sunum/demo** içindir; üretim kabulü değildir.

## Bu sürümde tamamlananlar

- Profil: ad, soyad, telefon ve adres düzenleme; özel profil fotoğrafı yükleme/kaldırma. JPEG/PNG en fazla 3 MB ve 16 milyon piksel; sunucuda 512 piksel WebP olarak yeniden kodlanır, EXIF/konum bilgisi kaldırılır. Fotoğraf yalnız hesap sahibine, kimlik doğrulamalı ve önbelleksiz uçtan sunulur.
- Bildirim: e-posta, SMS ve cihaz kanalı için ayrı, varsayılan kapalı izinler. Kısmi güncelleme diğer tercihleri sıfırlamaz. Dış gönderim kuyruğu izni yeniden kontrol eder. Uygulama içi işlem geçmişi korunur. Demo dış ileti göndermez.
- Web push: VAPID yapılandırması, HTTPS abonelik/kaldırma, sağlayıcı alan adı sınırı, sona eren aboneliği kaldırma ve kişisel veri taşımayan kilit ekranı bildirimi. Sağlayıcının kabulü **teslim edildi** olarak gösterilmez. Canlı sağlayıcıyla teslim testi yapılmadı.
- Geçiş anahtarı: vatandaş web istemcisinde WebAuthn kaydı/girişi/listeleme/kaldırma. HTTPS ve sabit RP/origin; hesap ve oturuma bağlı, beş dakika geçerli tek kullanımlık challenge; cihaz kullanıcı doğrulaması zorunlu; kayıt/kaldırma öncesi parola teyidi. Mevcut TOTP zorunluluğu kaldırılmaz. Yerel HTTP sunumunda açıkça devre dışıdır. Android demo WebView için biyometrik giriş desteği iddia edilmez.
- Arama: yayınlanmış ve hedef kitleye uygun içerik, yalnız kendi başvuruları/rezervasyonları; Türkçe harf toleransı; tarih/durum/tür filtresi ve sunucu tarafı sayfalama. Önceki 2.000/500 kayıt kesmesi kaldırıldı. MongoDB kapsam/tarih indeksleri ve sorgu zaman aşımı kullanılır; metin eşleşmesi düzenli ifadeli literal aramadır, özel tam metin arama motoru değildir.
- Yeni hesap ekranları altı dilde; ortak API hata yanıtları hesap dili/Accept-Language ile yerelleştirilir. Dil ve erişilebilirlik tercihleri korunur. Tüm eski ekranların/kurum içeriklerinin çevirisi tamamlandı denilmez.
- PWA kabuk listesi yeni modülleri kapsar; özel API yanıtları/fotoğraflar önbelleğe alınmaz. Mobil sunum başlatıcısının dosya izin listesi yeni modülü kapsar.

## Kullanım

1. Yönetici uygulamasını açın; ortak demo sunucusu başlar.
2. Aynı özel Wi-Fi ağında Ortak Mobil bağlantısını açın. Profil > Profilimi düzenle ile fotoğraf/adres düzenlenebilir.
3. Profil > Bildirim tercihlerim ile konular/kanallar seçilir. Sağlayıcı kurulmamışken seçenek kaydetmek gerçek SMS/e-posta/push gönderildiği anlamına gelmez.
4. Dijital işlemler > Ara ile tür/durum/tarih seçin; Önceki/Sonraki ile diğer sonuçlara geçin.
5. HTTPS yayına alındığında Hesap güvenliği > Geçiş anahtarları kullanılabilir. Web push yalnız desteklenen tarayıcıda ve açık izinle etkinleştirilir.

## Kurumsal yapılandırma

Backend için Node.js 22 veya üzeri gerekir; geliştirme/test Node.js 24 ile yapılmıştır. Mevcut Windows WPF oturumları ve kullanıcı veritabanı yenilenmez/sıfırlanmaz.

- `PASSKEY_ORIGIN`: vatandaş uygulamasının tam HTTPS origin'i; CORS listesinde bulunmalı.
- `PASSKEY_RP_ID`: aynı origin'in hostname'i. Geçiş anahtarları alan adına bağlıdır; demo adresinde kayıt üretmeyin.
- `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`: birlikte yapılandırılır. Özel anahtar istemciye/pakete eklenmez. İletişim adresi `mailto:` veya HTTPS olmalıdır.
- Desteklenen push sunucuları: `fcm.googleapis.com`, `updates.push.services.mozilla.com`, `web.push.apple.com`. Yeni sağlayıcı ancak ayrı inceleme ile eklenmelidir.
- VAPID örneği: backend dizininde kurulu `web-push` komutuyla anahtar üretin. Gerçek değerleri yalnız sunucu sır yönetiminde saklayın.
- SSL sertifikası, ters vekil güven sınırı, MongoDB TLS/kullanıcıları, yedekleme/geri yükleme ve kurum politikaları ayrıca yapılandırılır.

## Doğrulama

`backend/test/citizen-account.test.js`: özel fotoğraf ve kötü dosya reddi; kanal izni; SSRF/abonelik sahipliği; gerçek kriptografik WebAuthn imzası, replay/origin/UV/TOTP kontrolleri; 2.105 kayıtta arama; altı dilde hata yanıtı. Testler ayrı geçici MongoDB kullanır, kurulu demo kayıtlarına dokunmaz.

`verification/mobile-connected-browser.mjs`: ortak API ile 24 tarayıcı kontrolü; profil fotoğrafı, tercihler ve arama sayfalaması dahil. Önceki istek/atama/müdür onayı/anket/randevu/QR/gizlilik akışları korunur. Test kanıtları teslim klasöründedir.

## Hâlâ açık olan işler

Bu liste yalnız dış hesap gereksinimlerinden oluşmaz; aşağıdaki geliştirme/kabul işleri de açıktır:

- Google/Apple OIDC hesap bağlama; e-Devlet resmî yetkilendirme; ek CAPTCHA sağlayıcısı.
- Gerçek SMS/native FCM/APNs, sağlayıcı teslim webhook'ları; gerçek Web Push cihaz teslim kabulü.
- Eski ekranların, şablonların ve kurum içeriklerinin eksiksiz altı dil denetimi; kapsamlı WCAG 2.2 AA ve ekran okuyucu kabulü.
- Fiziksel Android izin/offline/kamera testi, iOS imzalama/dağıtım ve cihaz kabulü. Android APK demo imzasıyla hazırlanır; Play Store üretim yayını değildir.
- Resmî ödeme/tahakkuk sağlayıcısı ve mali kabul; gerçek harita/kurum verisi kapsamı; yetkili AI hizmeti.
- KVKK aydınlatma/saklama/imha sürelerinin kurum tarafından onayı; yönetilen HTTPS ortamı ve uçtan uca canlı kabul; Windows kod imzası.

Canlı sunucu adresi ve kurum/sağlayıcı yetkileri olmadan bu maddeler tamamlanmış gibi gösterilmez. GitHub'a bu çalışma kapsamında yeni sürüm yayımlanmaz.

## Başvuru belgeleri

- WebAuthn sunucu doğrulaması: https://simplewebauthn.dev/docs/packages/server
- Web Push kitaplığı: https://github.com/web-push-libs/web-push

Bağımlılık sürümleri lock dosyasında sabitlenmiştir. Üçüncü taraf lisansları teslim paketinde ayrıca bulunur.
