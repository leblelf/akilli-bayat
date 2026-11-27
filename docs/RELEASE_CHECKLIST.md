# Sürüm hazırlık kontrolü

Bu kaynak değişiklikleri kurulu uygulamaya uygulanmadı; GitHub'a yayınlanmadı. `SECURITY_DEPLOYMENT_CHECKLIST.md` üretim için ayrıca zorunludur.

## Kaynak ve kalite

- [x] Önce mimari/bulgu/özellik envanteri.
- [x] Ayrı vatandaş ve Windows istemcileri, ortak API.
- [x] Auth/RBAC ve temel veri akışları için negatif/pozitif testler.
- [x] Windows Release derlemesi, PWA syntax ve DOM kontrolleri.
- [x] Kaynak workflow: sınırlı izinli, SHA-pinned checkout/Node/.NET; test/build/audit.
- [ ] Bütün modüllerin eksiksiz UI kabulü; pagination, map analitik, ayrıntılı tür editörleri ve rol dashboard kapsamı.
- [ ] GitHub CI'yi gerçek depoda çalıştır; korumalı branch ve zorunlu kontrolleri tanımla.
- [ ] Git geçmişi/eski release secret taraması, bağımsız güvenlik gözden geçirme ve yük testi.

## Backend / veritabanı

- [ ] Onaylı staging/üretim HTTPS, Mongo auth/TLS, güvenlik duvarı ve servis hesabı.
- [ ] Tutarlı şifreli DB+dosya yedeği ve geri yükleme kanıtı; RPO/RTO ve rollback sahibi.
- [ ] Additive index migration preview, duplicate inceleme ve apply onayı.
- [ ] Eski istemcilere dağıtılmış sırların kontrollü rotasyonu; yeniden giriş/MFA kurtarma planı.
- [ ] SMTP/reset, FCM/APNs/SMS ve AV servislerinin gerçek kabulü. Harici teslim yokken queued'u sent sayma.
- [ ] Log retention, gizlilik, gözlemleme, alarm ve olay müdahalesi runbook'u.

## Windows

- [ ] .NET 10 LTS geçiş ve bağımlılık uyumluluğu; güncel runtime.
- [ ] Temiz, sürümü artırılmış Release publish; eski publish klasöründeki gereksiz içerikleri onaylı şekilde ayır. Paket allowlist'ini arşiv açarak doğrula.
- [ ] Kod imzalama+timestamp ve güvenilir signer SHA-256 pin; sertifika özel anahtarı dağıtılmaz.
- [ ] SHA-256 manifesti ve imzalı installer GitHub Releases. Otomatik güncelleme yoksa nedenini UI'da açık göster.
- [ ] Mevcut sürüm üstüne güncelleme, restart, DPAPI oturumu, eski token geçişi, bozuk hash/imza, kesinti ve rollback testi.
- [ ] 1366×768–1920×1080 ve DPI/tema/erişilebilirlik gerçek Windows kabulü.

## Vatandaş mobil

- [ ] PWA HTTPS hosting/API base/CORS/CSP; yalnız statik cache; eski cache geçişi.
- [ ] Gerçek Android/iOS cihazlarda konum, kamera, galeri, dosya, arama, link, offline hata, token sona ermesi ve hesap değişimi.
- [ ] Native uygulama/wrapper kararı ve ayrı Android/iOS proje/CI; şu anda native kaynak yok.
- [ ] Android keystore, paket kimliği, AAB/APK imzalama; iOS Mac/Xcode, Apple team, bundle ID, provisioning ve IPA/App Store akışı.
- [ ] Native secure storage/biometri, push izinleri, gizlilik/aydınlatma ve mağaza beyanları.
- [ ] Ödeme/e-belediye akışları için resmi sağlayıcı/onay; prototip tahsilat veya uydurma borç gösterme.

Hiçbir gerçek anahtar, parola veya mağaza hesabı bu belgede uydurulmadı. Harici bilgiler tamamlanmadan üretim yayını hazır kabul edilmez.
