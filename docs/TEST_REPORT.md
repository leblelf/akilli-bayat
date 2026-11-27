# Doğrulama raporu

28 Ekim 2026, yerel kaynak ağacı. Gerçek kurulu uygulama/canlı DB üzerinde yazan test yapılmadı. MongoMemoryServer veritabanları ve geçici dosya alanları kullanıldı. Bu çalışma staging/üretim yayını değildir.

## Çalıştırılan kontroller

Sonraki yerel sürüm 2.5.0: 4 legacy session geçiş testiyle toplam 86 backend testi geçti. Kurulu uygulamada şifreli oturum aktarımı, otomatik refresh ve kapat/aç sonrası giriş doğrulandı. Yerel kurulum/migration ve yedek kanıtları LOCAL_UPDATE_2_5_0.md içindedir; aşağıdaki ilk denetim koşumunun tarihsel sınırlarını günceller.

| Komut / kapsam | Sonuç |
|---|---|
| `backend: npm test` | 79/79 testlik spec koşumu geçti; eklenen 3 migration testi de ayrı koşumda geçti. Son `npm test -- --test-reporter=dot` bütün **82 testi** birlikte başarıyla çalıştırdı |
| `node verification/check-source.mjs` | **67** JavaScript/inline script başarıyla ayrıştırıldı |
| `dotnet build admin_desktop/AkilliBayatAdmin.csproj -c Release` | Başarılı, **0 hata**. UpdateService'de SYSLIB0057 iki derleme geçişinde uyarı |
| `backend: npm run test:desktop` | Geçti: koordinat/Maps URL; belediye DTO; personel CRUD formu; vatandaş detay/boş iletişim/filtre; kayıtlı mahalleye muhtar oluşturma; müdürlük düzenleme; içerik arama/durum filtresi |
| `npm audit --json` | Son kontrol: **0 vulnerability**, 242 bağımlılık. NuGet transitive taraması da açık bildirmedi |

## Suite kapsamları

Çalıştırma ortamı: Node v24.15.0, npm 11.12.1, Windows, .NET SDK 9.0.316. Yerel testler GitHub CI koşumu yerine geçmez.

- `auth-security.test.js`: 15 test. Kurumsal/vatandaş ayrımı, lockout/pasif hesap, JWT issuer/audience/HS256/session, logout/replay, cihaz sahipliği, zorunlu parola, yetki değişimi, DTO gizliliği, UTF-8 sınırı, gerçek sağlayıcı gereği, reset one-use/expiry/yakalama, TOTP/recovery/replay/MFA gating.
- `rbac-security.test.js`: rol/nesne/kapsam, rota alias'ları, eksik scope, query/mass assignment, dashboard sayıları, minimum personel/vatandaş DTO, muhtar yetki genişletme, atama, görev durumları ve iç not gizliliği, hedefli yayın/favori/anket, bildirim yetkisi ve rol değişiminde session iptali.
- `system-flows.test.js`: dosya gerçek kaydı, karantina/erişim/MIME/boyut/soft-delete, güvenlik başlığı/CORS/NoSQL, ayar kalıcılığı, bildirim idempotency+receipt+tercih+plan, CSV scope/formül/tarih.
- `mobile-ui.test.js`: 8 DOM+gerçek API testi. Demo veri yokluğu, gerçek vatandaş kaydı, sessionStorage politikası, tema/XSS, form/konum doğrulama, başarısız gönderimin başarı sayılmaması, gerçek talep/takip, hata/boş bildirim, logout temizliği. jsdom fiziksel telefon değildir; dosya/konum donanımı simüle edilmez.
- `api.test.js`: temel vatandaş/kurum CRUD, atama, yayın, tercih/favori/bildirim ve rapor entegrasyonu.
- Adres ve resmî site testleri: Türkçe ayrıştırma, allowlist, idempotency, yerel override/silinmiş kayıt koruma. Canlı siteye toplu yeniden import yapılmadı.
- `migration-safety.test.js`: 3 test. Preview sıfır koleksiyon/index yazıyor; apply açık onay olmadan başlamıyor; geçici DB'de additive index kurulumu tekrar çalıştırılabiliyor ve kullanıcı/iş kaydı oluşturmuyor. Canlı DB'ye migration yapılmadı.

## Tespit edilip giderilen test sorunları

- Yerel `.env` içindeki eski çok uzun refresh TTL yeni üst sınırla uyumsuzdu. Test fixture'ları 30 günle açıkça izole edildi; gerçek `.env` değiştirilmedi.
- Eski desktop testinin müdürlüksüz personel oluşturma beklentisi artık güvenlik politikasına aykırıydı. Fixture etkin müdürlük atayacak şekilde güncellendi; kontrol gevşetilmedi.
- Ayar testi için geçersiz `.test` e-posta TLD'si Joi tarafından reddedildi. Testte gerçek doğrulama kuralına uygun example.com kullanıldı.

## Yapılmayan kontroller

- Gerçek SMTP/FCM/APNs/SMS teslimatı, kötü amaçlı dosyayla gerçek AV/CDR, imzalı installer güncelleme/rollback.
- Canlı migration/secret rotation/DB auth/firewall/backup restore. Bunlar operatör kabulü gerektirir.
- Android/iOS native derleme, imzalama, biyometri, gerçek cihaz izinleri.
- Tüm WPF sayfalarında çözünürlük/DPI, ekran okuyucu, tam klavye, piksel karşılaştırma ve bütün renklerin sayısal WCAG kontrast testi.
- GitHub Actions üzerinde koşum veya yayın; yalnız workflow kaynağı eklendi. Tüm Git geçmişini kapsayan bağımsız secret scan/penetrasyon/load testi yapılmadı.

Bu nedenle bütün projenin veya bütün butonların tamamlandığı raporlanmaz. Gerçek kalanlar `PROJECT_FEATURE_MATRIX.md` ve `UI_INTERACTION_AUDIT.md` içindedir.
