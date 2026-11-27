# Güvenlik denetimi ve düzeltmeler (tarihsel arşiv; güncel kabul raporu değildir)

## 7 Kasım 2026 / 2.6.0 ek durumu

.NET 10 LTS (10.0.14 runtime) geçişi yapıldı; aşağıdaki .NET 9 bakım maddesi eski sürümün kaydıdır. Joi, npm denetimindeki bildirim nedeniyle 18.3.2'ye yükseltildi. Son bağımlılık denetimi ve regresyon kanıtları teslim paketine alınır. İlk bağlantı ayarı HTTPS, güvenli URL ve mevcut ayar koruma kontrolleriyle eklendi. Bu ek; genişletilmiş rol modeli, yeniden doğrulama, gerçek sunucu, imzalı güncelleme, bağımsız denetim veya yedek geri yükleme işlerinin tamamlandığını ifade etmez. Açık engeller için `KNOWN_ISSUES.md` ve son test kapsamı için `SECURITY_TEST_REPORT.md` esas alınmalıdır.

Tarih: 28 Ekim 2026. Kapsam: mevcut WPF Windows istemcisi, vatandaş PWA'sı, Express/MongoDB API'si, güncelleyici ve dağıtım kaynakları. Bu belge bağımsız sızma testi sertifikası veya üretime hazır onayı değildir.

Başlangıç kanıtları düzeltmeden önce `SECURITY_INITIAL_REPORT.md` dosyasına kaydedildi. Gerçek parola/anahtar değerleri rapora alınmadı. Canlı servis, gerçek hesap, parola, anahtar ve veritabanı değiştirilmedi. Testler MongoMemoryServer ve geçici dosya alanlarında çalıştı.

Sonraki kullanıcı isteğiyle yapılan yerel 2.5.0 güncellemesi, yedekli additive index kurulumu ve geçerli kayıtlı oturum aktarımı LOCAL_UPDATE_2_5_0.md dosyasında ayrıca belgelenmiştir. Hesap parolaları/rolleri değiştirilmedi; üretim yayını yapılmadı.

## Kapatılan kaynak kod açıkları

| Başlangıç bulgusu | Uygulanan kontrol | Doğrulama |
|---|---|---|
| AUTH-01/05 | Admin/vatandaş giriş ayrımı; tüm girişlerde ortak kilitleme, isActive ve parola değişim zorunluluğu | auth-security: alternatif giriş, kilit, pasif hesap, zorunlu değişim |
| AUTH-02/03/04 | Sunucuda AuthSession; atomik refresh tüketimi; replay'de oturum ailesi iptali; credential-version; logout/rol/parola değişiminde iptal | Eşzamanlı replay, tüm cihazlar, sahiplik, eski access/refresh reddi |
| AUTH-06 | Tek kullanımlık süreli reset hashleri; TLS SMTP adaptörü; yoksa 503. TOTP MFA, şifreli secret, challenge limiti, replay koruması, tek kullanımlık recovery kodları | Sağlayıcı yokluğu, sahte teslim, reset yarış/expiry, TOTP/recovery testleri |
| AUTH-07 | HS256/issuer/audience sabit; access 1–15 dk, refresh 1–90 gün; ayrı ≥32 byte secret; 12 karakter, harf+harf dışı, ≤72 UTF-8 byte parola | Yanlış JWT politikası, byte sınırı, bilinmeyen alan testleri |
| RBAC-01/02 | Merkezi permission matrisi; bütün talep yollarında nesne kapsamı; etkin müdürlük/mahalle zorunluluğu; muhtar profilinden yetki değişmez | Tüm roller, alternatif yollar, eksik scope ve query sınırları |
| DATA-01/02/03 | İç not/açık mesaj ayrımı; güvenli DTO; FCM secret select:false; yayın/hedef kitle/zaman filtreleri | İç not ve cihaz tokenı sızmıyor; özel içerik kamuya çıkmıyor |
| DIST-01 | Üretimde uzaktaki HTTPS API; yerel başlatma açık geliştirme opt-in; paket dosya allowlist'i, backend/.env dahil edilmez | Kaynak/paket yapılandırması incelendi; yeni imzalı kurulum henüz üretilmedi |
| DIST-02 | Başlangıç belgesindeki somut parola kaldırıldı; ilk hesap operatörün tek kullanımlık secret'ıyla | Belge güncellendi; eski dağıtılmış sırların rotasyonu operatör işi |
| UPDATE-01/02 | Sabit GitHub depo/HTTPS allowlist; zorunlu SHA-256; Authenticode zinciri+sertifika SHA-256 pin; özel ACL staging ve dosya kilidi | Kod inceleme/build; gerçek imzalı yayınla kurulum testi yapılmadı |
| API-01/02 | Loopback dinleme varsayılanı; prod HTTPS/proxy/origin allowlist; Mongo TLS/auth şartı; reject-unknown; NoSQL anahtar koruması; gövde/sorgu/istek sınırları; redakte log | CORS, bozuk input/ID/query ve auth regression |
| UI-01 | Personel geçici parolası PasswordBox | WPF derlemesi; görsel erişilebilirlik ayrıca test edilmeli |

## Eklenen güvenli gerçek akışlar

- Dosyalar: JPG/PNG/PDF magic-byte+MIME kontrolü, 10 MB sınırı, rastgele sunucu adı, özel disk alanı, sahiplik/kapsam, tarama karantinası, attachment indirme, audit, yumuşak silme. Tarayıcı yokken dosya `clean` sayılmaz. `files:scan` en fazla 50 bekleyen dosyayı işler.
- Bildirim: idempotent durum olayı, hedefli gelen kutusu, kullanıcıya ait okundu kaydı. `queued` harici push/SMS teslimatı anlamına gelmez.
- Ayarlar: whitelist şeması, yalnız superAdmin yazma/okuma, audit; secret/politika yönetimi bu formdan yapılamaz. Saklama günü kaydı otomatik silme başlatmaz.
- CSV: yetki/birim kapsamlı toplulaştırma; kişisel bilgi yok; formül enjeksiyonu önlemi ve audit.
- PWA: API/kimlikli yanıtlar service worker önbelleğine girmez; yalnız uygulama kabuğu cache edilir. Eski kalıcı refresh/çevrimdışı kişisel kuyruk taşınmaz. Yeni refresh sessionStorage'dadır; kişisel başvuru/sohbet localStorage'a yazılmaz. Çıkışta görünüm temizlenir; metinler escape edilir. Bu, native Keychain/Keystore ile eşdeğer değildir.
- WPF: API adresine bağlı DPAPI CurrentUser+ACL token saklama; tek refresh çağrısı; hesap değişiminde kişisel listeler temizlenir.

## Açık riskler ve üretim engelleri

1. **Yüksek / operasyonel:** Daha önce istemci paketinde bulunan sunucu sırları ve ortak başlangıç parolaları yetkili operatörce döndürülmeli. Git geçmişi ve geçmiş release dosyaları hâlâ incelenmeli. Burada geçmiş yeniden yazılmadı, yayın silinmedi, canlı anahtar değiştirilmedi.
2. **Yüksek / operasyonel:** Merkezi HTTPS sunucu, güvenlik duvarı, Mongo uygulama hesabı/TLS/şifreli disk, ayrı yedek hesabı, geri yükleme testi ve erişim kaydı henüz gerçek ortamda doğrulanmadı. Yapılandırma guard'ı işletim sistemi yapılandırmasının yerine geçmez.
3. **Üretim engeli:** Güvenilir kod imzalama sertifikası, pin dağıtımı ve imzalı GitHub release yoksa güncelleyici bilinçli olarak kurulumu reddeder. İmzalı uçtan uca update/rollback kabul testi gerekli.
4. **Üretim engeli:** SMTP, push/FCM/APNs, SMS ve gerçek antivirüs servisi kimlik bilgileri sağlanmalı. E-posta/telefon doğrulaması, SMS OTP ve üretim push retry/dead-letter worker'ı tamamlanmış değildir.
5. **Orta:** PWA, native Android/iOS uygulaması değildir. Biyometrik doğrulama, güvenli donanım token saklama ve imzalı mağaza paketleri yok. sessionStorage aynı-origin XSS'e karşı bir kasa değildir; metin kaçışına ek olarak inline handler'ların kaldırılması ve sıkı CSP önerilir. Harici Google font/harita erişimi gizlilik değerlendirmesine alınmalı.
6. **Orta:** Dosya kotası istek sayısına göre denetlenir; eşzamanlı küresel depolama kotası, içerik dönüştürme/CDR ve karantina yaşam döngüsü geliştirilmelidir. AV smoke testinde gerçek virüs/tarama sağlayıcısı kullanılmadı; test sonucu temizlik simülasyonu yalnız geçici DB'dedir.
7. **Orta:** Audit koleksiyonu uygulamada salt okunur; veritabanı yöneticisine karşı değiştirilemez WORM log/harici SIEM ve uyarılar henüz yok. Retention politikası, yasal saklama ve fiziksel silme için kurum kararı gerekir.
   Eski WPF yerel örnek modül deposunu okuyan/yazan kullanılmayan kod kaldırıldı. Kullanıcı cihazındaki eski `module-records.json` dosyaları izinsiz silinmedi; varsa kurumun saklama/temizlik sürecine dahil edilmelidir.
8. **Bakım:** .NET 9 hedefi korundu. Güncel destek tablosuna göre destek 10 Kasım 2026'da biter; .NET 10 LTS geçişi ayrıca test edilip yayımdan önce planlanmalı. Güncelleyicide SYSLIB0057 uyarısı vardır; build hatası değildir.

Kaynaklar: [OWASP Authentication](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html), [Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html), [Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html), [MFA](https://cheatsheetseries.owasp.org/cheatsheets/Multifactor_Authentication_Cheat_Sheet.html), [Microsoft destek politikası](https://dotnet.microsoft.com/en-us/platform/support/policy).
