# Güvenli üretime geçiş kontrol listesi

Kaynak düzeltmesi canlıya dağıtım değildir. Aşağıdakiler operatör tarafından kanıtlarıyla tamamlanmalıdır.

## Dağıtımdan önce

- [ ] Canlı DB ve özel dosyaları tutarlı yedekle; yedeği ayrı ortamda geri yükleyip sayım/örnek dosya hashlerini doğrula.
- [ ] Eski kurulumlarda dağıtılmış JWT/DB/başlangıç sırlarının envanterini çıkar; koordineli rotasyon ve yeniden giriş planı hazırla. Eski Git geçmişi/releases'i secret scanner ile incele.
- [ ] Access ve refresh için farklı ≥32 byte kriptografik rastgele anahtar üret; secret store'da tut. Gerçek değeri istemciye veya CI loguna koyma.
- [ ] MFA için base64 32 byte SECURITY_ENCRYPTION_KEY oluştur ve şifreli yedekle. Anahtar kaybı MFA kurtarmasını etkiler; rotasyon/geri dönüş runbook'u hazırla.
- [ ] Önce staging'de `npm run db:security:preview`; yedek sonrası açık onayla additive index migration. Eski index düşürülmez. Duplicate unique index hatası varsa veriyi otomatik silme.
- [ ] Yeni JWT/session politikası eski oturumları geçersiz kılabilir. Son kullanıcılara yeniden giriş planını duyur; ilk yönetici/MFA kurtarma erişimini doğrula.

## Sunucu ve veritabanı

- [ ] NODE_ENV=production; HTTPS PUBLIC_API_ORIGIN ve tam CORS_ORIGINS.
- [ ] Reverse proxy HTTPS; yalnız kesin proxy IP/CIDR allowlist. Geliştirme HTTP istisnasını üretimde kullanma.
- [ ] API portu internete doğrudan açık olmasın. Mongo yalnız uygulama ağından erişilsin.
- [ ] Mongo kimlik doğrulaması+TLS, yalnız gerekli uygulama DB izinleri; yönetici hesabı uygulamada kullanılmasın. Şifreli disk/backup, ayrı yönetim hesabı.
- [ ] Özel dosya dizini web root dışında, yalnız servis hesabına ACL; symlink/junction ve disk kotası denetimi. Gerçek ClamAV uyumlu tarayıcı ve test karantinası.
- [ ] Loglar token/parola/TOTP/reset/gövde içermesin. Request ID, hata oranı, brute-force ve replay uyarılarını izle. Kurum dışına PII gönderme.
- [ ] Saklama süresi, açık rıza/aydınlatma metni ve silme politikası kurumca onaylı olsun. UI'daki işaret kutusu tek başına hukuki uygunluk sağlamaz.

## İstemci, sağlayıcılar ve yayın

- [ ] Windows AKILLI_BAYAT_API_URL merkezi HTTPS; AKILLI_BAYAT_ENABLE_LOCAL_DEV kapalı. Paket içinde .env/backend/Mongo/özel anahtar olmadığını arşiv açıp doğrula.
- [ ] Temiz publish çıktısı, Authenticode imza+timestamp, SHA-256 manifesti, güvenilir signer SHA-256 pin dağıtımı. İmza/private key hiçbir release'e konmasın.
- [ ] GitHub depo erişimleri/MFA/branch koruması, zorunlu CI, en az token izni. Bu çalışma workflow dosyası ekledi; GitHub'da çalıştırılmadı.
- [ ] SMTP TLS, güvenli reset URL, teslim/expiry/replay testleri; SPF/DKIM/DMARC kurum alanında.
- [ ] FCM/APNs/SMS varsa ayrı servis hesabı, kota, consent, retry/backoff ve dead-letter; gerçek teslim/açılma metriği olmadan başarı sayacı gösterme.
- [ ] PWA HTTPS, CSP/headers, font/map üçüncü taraf gizlilik değerlendirmesi, eski service worker cache temizliği.
- [ ] Rol bazlı manuel kabul: vatandaş, personel, müdür, muhtar, başkan, yardımcı ve superAdmin. Yetkisiz API negatif testlerini yeniden çalıştır.
- [ ] Windows 1366×768–1920×1080, ölçekleme, klavye/ekran okuyucu ve açık/koyu tema kabul testi.
- [ ] Android/iOS gerçek cihaz, native wrapper/uygulama kararı, Keychain/Keystore, imzalama ve mağaza gizlilik gereksinimleri. Mevcut PWA'ya APK/IPA adı vermeyin.
- [ ] İmzalı update, kesilen indirme, bozuk hash/imza, yeniden başlatma ve yedekten rollback testi.
