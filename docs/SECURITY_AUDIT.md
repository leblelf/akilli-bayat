# Güvenlik incelemesi — 2.11.0
26 Kasım 2026. Kod incelemesi ve otomatik negatif testler; bağımsız pentest, ASVS seviye sertifikası veya risksizlik beyanı değildir.

## Kontroller ve kanıt
| Alan | Uygulama / doğrulama |
| --- | --- |
| Kimlik | bcrypt hash, parola politikası, ilk parola değişimi, yeniden doğrulama, giriş limiti |
| Oturum | Dönen refresh token, sunucu iptali, parola/rol değişiminde iptal, Windows DPAPI, web HttpOnly/Secure/Strict cookie ve CSRF |
| Yetki | Merkezi rol izin tavanı; birim/atanan kişi/mahalle/nesne kapsamı; API'de zorunlu |
| Girdi | Joi allowlist, mass-assignment ve Mongo operatör anahtarları reddi; SQL veritabanı kullanılmıyor |
| Çıktı | HTML kaçışları, güvenilmeyen URL şemaları reddi, CSV formül enjeksiyonu önlemi |
| Dosya | Boyut/içerik kontrolü, özel depolama, karantina, gerçek AV, her indirmede nesne yetkisi |
| İş akışı | Sıralı onay, kendi işini onaylama yasağı, yeniden kimlik doğrulama, revizyon çakışması |
| Güncelleme | HTTPS ve yayıncı sertifikası doğrulaması; checksum tek başına güven sayılmaz |
| Üretim | Zayıf sır/uygunsuz ortam ayarlarında başlatma koruması, MFA rol politikası |

[OWASP Top 10:2025](https://owasp.github.io/www-project-top-ten/), [ASVS 5.0](https://asvs.owasp.org/) ve [API Security Top 10:2023](https://owasp.org/projects/api-security-project) başlıkları referans alındı. Erişim/kimlik, yapılandırma, enjeksiyon, API nesne/fonksiyon yetkisi, kaynak tüketimi, kayıt ve bağımlılık konuları testlerle kısmen eşlenir; bütün standart maddelerinin tamamlandığı iddia edilmez.

## Bu sürümde kapatılanlar
- Personelin yabancı kullanıcıya yeni iş açabilmesi backend'de engellenir; kendisine atanır.
- Personel dizini normal personele yalnız kendi kaydını döndürür.
- Yeni demo yönetim hesaplarında ilk parola değişimi zorunlu.
- Restore dolu/kaynak hedefi ve bozuk dosyayı reddeder.
- Migration ledger değişikliği ve paralel migration kapalı güvenlikle durur.
- Defender hatası temiz dosya sayılmaz.

## Bağımlılıklar ve sırlar
26 Kasım taraması: npm audit 0 bilinen açık; .NET doğrudan/geçişli paket taraması açık bildirmedi. Bu sonuç gelecekteki açıkları dışlamaz.
Gitleaks 8.30.1, tüm mevcut Git geçmişi (`--all`, içerik taşıyan 3 commit): 0 bulgu. Çalışma ağacı ve yayın indeksi ayrıca taranmalıdır; sonuç yayın kontrol listesinde kayıtlıdır. Tarihçe taraması geçmişte hiç sır bulunmadığını matematiksel olarak kanıtlamaz.

## Açık riskler
- Ayrı iş/audit/bildirim yazımlarında çok belgeli transaction/outbox eksik; kesinti tutarlılığı kanıtlanmadı.
- Yerel demo MongoDB yalnız loopback'tedir, kullanıcı/parola kullanmaz; üretim mimarisi değildir.
- Kod imzalama sertifikası yok; kurulum imzasız, kurumsal otomatik güncelleme kabulü açık.
- Dış sağlayıcı, staging yük/izleme, bağımsız güvenlik ve temiz Windows kabulü eksik.
- Bütün sayfaların canlı veri, limit ve mahremiyet kabulü aynı kapsamda tamamlanmadı.
Bu bulgular varken üretime güvenli kullanım onayı verilmez.
