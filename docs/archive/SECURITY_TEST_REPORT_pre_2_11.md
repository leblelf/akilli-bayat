# Güvenlik test raporu — 2.6.0 (tarihsel arşiv; güncel kabul raporu değildir)

7 Kasım 2026. Otomatik testler izole MongoMemoryServer ve geçici dosya alanında yürütülür; canlı hesap, parola veya veritabanı kullanılmaz. Son paket için geçerli makine-okunur sonuç `06_Test_Kanitlari/test-results.json` içindedir. Paketleme yalnız tüm kontroller başarılıysa ve kaynak SHA-256 parmak izi eşleşiyorsa yapılır.

## Kontrol kapsamı

- Admin/vatandaş giriş ayrımı, hesap kilidi, pasif hesap, JWT issuer/audience/algoritma, gerçek oturum kaydı.
- Refresh yarışı/tekrar kullanımı, logout, sahiplik, parola/rol değişiminde oturum iptali, zorunlu parola değişimi.
- Reset sağlayıcı yokluğu ve gerçek hata, tek kullanım/expiry; TOTP ve kurtarma kodu/replay; zorunlu MFA kapısı.
- Talep ve dizinlerde birim/görev/mahalle nesne kapsamı; bilinmeyen alan ve rol dışı güncelleme reddi.
- Kamu içerik yayın/hedef/tarih koşulları, iç not/cihaz tokenı gizliliği, XSS ve CSV formül enjeksiyonu regresyonları.
- Dosya MIME/magic-byte/boyut, yetkisiz yükleme/indirme, karantina, temiz dosya şartı ve yumuşak silme.
- CORS, NoSQL sorgu anahtarı koruması, güvenlik başlıkları; additive migration için açık onay ve preview güvenliği.
- Yeni istemci bağlantı ayarında HTTPS zorunluluğu, parola/sorgu/fragment/loopback reddi, ilgisiz ayarların korunması, bozuk ayarın ezilmemesi.
- npm ve geçişli NuGet bağımlılık bildirimi taraması. Joi 18.3.2 düzeltmesi sonrası npm bildirimi sayısı 0.

## Kanıt ve sınırlar

89 API/regresyon testi önceki ve bu kaynak adayında çalıştırıldı; tam son sonuç ve süreler paket içindeki ham loglardadır. Otomatik geçiş, bütün kurumsal güvenlik gereksinimlerinin sağlandığı veya OWASP sertifikasyonu anlamına gelmez.

İmzalı gerçek güncelleme, tarihsel Git/release sır taraması, üretim altyapısı, WORM/SIEM, felaket kurtarma, harici sağlayıcılar, bağımsız sızma/yük testi ve genişletilmiş rol modeli bu raporda tamamlanmış sayılmaz. Bkz. `KNOWN_ISSUES.md`.
