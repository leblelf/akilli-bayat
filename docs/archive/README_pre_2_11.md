# Akıllı Bayat (tarihsel arşiv; güncel kabul raporu değildir)

## 2.6.0 — 7 Kasım 2026 teknik teslim

Windows istemcisi .NET 10 LTS'ye geçirildi; onaylanan tasarım ve ilk kurulum sunucu bağlantı ekranı eklendi. Güncel giriş noktaları: [Teslim raporu](docs/PROJECT_COMPLETION_REPORT.md), [kurulum](docs/DEPLOYMENT_GUIDE.md), [kullanım](docs/USER_MANUAL.md), [bilinen eksikler](docs/KNOWN_ISSUES.md).

Merkezi sunucu adresi henüz yoktur. Bu sürüm **teknik devir/pilot hazırlığıdır, canlı üretim onayı değildir**. Windows kurulumunda backend/veritabanı/sır bulunmaz. Tasarım sunumu sunucusuz önizlemeden yapılabilir. Eski sürüm notları aşağıda tarihsel kayıt olarak korunur; dağıtım için yukarıdaki güncel belgeler kullanılmalıdır.

## 28 Ekim 2026 kaynak güncellemesi

Güvenlik ve gerçek veri akışları üzerinde çalışıldı. Kurulu sürüm ve canlı veritabanı otomatik değiştirilmedi; aşağıdaki eski kurulum notlarından önce güncel belgeleri kullanın:

- [Kurulum ve çalıştırma](docs/SETUP_AND_RUN.md)
- [Özelliklerin gerçek durumu](docs/PROJECT_FEATURE_MATRIX.md)
- [Güvenlik denetimi](docs/SECURITY_AUDIT.md)
- [Test sonuçları](docs/TEST_REPORT.md)
- [Yayına geçiş kontrolü](docs/RELEASE_CHECKLIST.md)

Masaüstü üretim paketi API istemcisidir; backend, MongoDB ve `.env` dağıtmaz. HTTPS API adresi yapılandırılmalıdır. Eski oturumlar güvenlik güncellemesinden sonra yeniden giriş gerektirebilir. Ortak başlangıç parolası yoktur.

```text
mobile_app/      Vatandaş istemcisi (mantıksal ürün adı: mobile_citizen)
admin_desktop/   Windows yönetim istemcisi (mantıksal ürün adı: admin_windows)
backend/         Her iki istemcinin kullandığı Express/MongoDB REST API
```

İstemciler MongoDB'ye doğrudan bağlanmaz.

## Backend

```powershell
cd backend
Copy-Item .env.example .env
npm.cmd install
npm.cmd run dev
```

Yerel MongoDB varsayılan adresi:
`mongodb://127.0.0.1:27017/akilli_bayat`

Ortam şablonları `.env.development`, `.env.staging` ve `.env.production`
dosyalarında bulunur; gerçek anahtarlar Git'e eklenmemelidir.

### Kimlik doğrulama ayrımı

- `POST /api/auth/citizen/register`
- `POST /api/auth/citizen/login`
- `POST /api/auth/admin/login`
- `POST /api/auth/refresh-token`
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/admin/users` — yalnızca `superAdmin`

Admin rolleri: `superAdmin`, `president`, `vicePresident`, `manager`, `staff`,
`mukhtar`. Vatandaş rolü `citizen` olarak ayrıdır ve admin oturumu açamaz.

İlk süper admin kurulumu için kök dizindeki `ILK_YONETICI_KURULUMU.txt`
belgesini izleyin. Süper admin Windows uygulamasındaki “Personel” ve
“Müdürlükler” ekranlarından hesap, rol ve birim atamalarını yönetebilir.

Diğer hazır API'ler:

- `/api/profile`
- `/api/requests`
- `/api/requests/my`
- `/api/requests/tracking/:trackingNumber`
- `/api/requests/:id`
- `/api/requests/:id/rating`
- `/api/public/home`
- `/api/public/content`
- `/api/citizen/preferences`
- `/api/citizen/favorites`
- `/api/citizen/notifications`
- `/api/citizen/surveys/:id/respond`
- `/api/admin/dashboard`
- `/api/admin/requests`
- `/api/admin/users`
- `/api/admin/staff`
- `/api/admin/departments`
- `/api/admin/content`
- `/api/admin/notifications`
- `/api/admin/citizens`
- `/api/admin/reports/summary`
- `/api/admin/audit-logs`

## Vatandaş uygulaması

```powershell
cd mobile_app
npx.cmd serve .
```

Duyurular, haberler, etkinlikler, hizmetler ve genel içerikler girişsiz
görülebilir. Talep, takip, kişisel bildirim ve profil ekranları oturum gerektirir. Giriş
gerektiren bir ekran açıldığında mevcut tasarım içindeki giriş ekranına
yönlendirme yapılır.

> Mevcut çalışan vatandaş istemcisi PWA teknolojisindedir. Android AAB ve iOS
> IPA dağıtımı için sonraki paketleme aşamasında Capacitor veya kontrollü Flutter
> geçişi gerekir; vatandaş ve admin ürün sınırları buna göre korunmuştur.

## Bağlanan iş akışları

- Vatandaş kayıt/giriş/oturum yenileme/çıkış ve profil güncelleme
- Talep oluşturma, çevrimdışı kuyruk, geçmiş, takip, iptal ve değerlendirme API'leri
- Kamu duyuru, haber, etkinlik, acil durum, tarım, eczane ve hizmet içerikleri
- Bildirim tercihleri, favoriler, cihaz kaydı ve anket katılımı
- Admin talep atama, durum/öncelik, iç not ve vatandaşa mesaj
- Admin içerik CRUD, yayın/taslak akışı ve hedefli/kritik bildirim planlama
- Rol bazlı personel/müdürlük yönetimi, rapor özeti ve Audit Log

## Windows admin

Geliştirme:

```powershell
cd admin_desktop
$env:AKILLI_BAYAT_API_URL="http://localhost:4000/api/"
dotnet run
```

Release:

```powershell
cd admin_desktop
.\publish.ps1
```

Hazır x64 çıktı: `admin_desktop/publish/AkilliBayatAdmin.exe`

Kurulum paketi için `installer/AkilliBayatAdmin.iss` dosyasını Inno Setup ile
derleyin. Çıktı adı `AkilliBayatAdminSetup.exe` olur. Üretim dağıtımında EXE ve
kurulum paketi belediyenin kod imzalama sertifikasıyla imzalanmalıdır.

Admin tokenları `%LOCALAPPDATA%\AkilliBayatAdmin` altında Windows DPAPI ile
mevcut kullanıcı hesabına bağlı olarak şifrelenir.

## Test ve doğrulama

```powershell
cd backend
npm.cmd test
npm.cmd run check

cd ..\admin_desktop
dotnet build -c Release
```

## Harici yapılandırma gerekenler

- MongoDB Atlas veya üretim MongoDB kümesi
- Firebase projesi ve Firebase Admin servis hesabı
- APNs/FCM mobil bildirim anahtarları
- E-posta doğrulama ve şifre sıfırlama sağlayıcısı
- SMS sağlayıcısı
- S3, Cloudinary veya Firebase Storage
- HTTPS alan adı ve üretim CORS adresleri
- Apple Developer ve Google Play Console hesapları
- Windows Authenticode kod imzalama sertifikası
