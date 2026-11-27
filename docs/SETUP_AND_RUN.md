# Kurulum ve çalıştırma

Proje kökü: `C:\Users\ghost\Documents\New project\akilli_bayat_mobil`.

İki ürün ayrıdır: `mobile_app` vatandaş PWA'sı; `admin_desktop` WPF Windows yönetimi. İkisi de `backend` REST API'yi kullanır; istemci MongoDB'ye bağlanmaz. Gerçek sırlar veya ortak kullanıcı parolası bu belgede yoktur.

## Geliştirme bağımlılıkları

- Node.js ≥22.22.2 (22'nin güncel yaması veya destekli 24 LTS); npm. Testte jsdom 30 kullanılır.
- Windows için .NET 9 SDK ve WebView2 runtime. Yaklaşan destek sonu için .NET 10 LTS geçişi planlanmalı.
- Geliştirme MongoDB; üretimde kimlik doğrulama ve TLS zorunludur. Testler ayrı MongoMemoryServer kullanır; ilk test binary indirmesi internet isteyebilir.
- Android/iOS native proje yoktur; PWA tarayıcıdan ana ekrana eklenebilir.

## Backend

`backend/.env.example` yalnız şablondur. Mevcut `.env` dosyanızı üzerine yazarak kaybetmeyin. MONGODB_URI, birbirinden farklı JWT_ACCESS_SECRET/JWT_REFRESH_SECRET, CORS_ORIGINS ayarlayın. Secret'lar kriptografik rastgele ≥32 byte olmalı; `replace/example` yer tutucuları kabul edilmez. JWT_ACCESS_TTL 1m–15m, JWT_REFRESH_TTL_DAYS 1–90 (önerilen varsayılan 30). Eski aşırı uzun süre değerleri artık başlangıçta reddedilir.

PowerShell, proje kökünden:

```powershell
cd backend
npm ci
npm test
npm start
```

Geliştirme varsayılan dinleme `127.0.0.1:4000`. Sağlık `http://127.0.0.1:4000/api/v1/health`. `/api` eski uyumluluk alias'ıdır. Üretimde `.env.example` değerleri yeterli değildir: NODE_ENV=production, kimlik doğrulamalı TLS MongoDB, HTTPS PUBLIC_API_ORIGIN, tam origin allowlist, MFA anahtarı ve güvenilen proxy listesi gerekir.

İlk yönetici: BOOTSTRAP_ADMIN_EMAIL ve benzersiz BOOTSTRAP_ADMIN_PASSWORD değerlerini yalnız güvenli sunucu ortamında tanımlayıp `npm run seed:superadmin` çalıştırın. Mevcut hesabın parolasını değiştirmez/yükseltmez. İlk girişte parola değişir; sonra başlangıç secret'ını kaldırın. `ILK_YONETICI_KURULUMU.txt` ek ayrıntıları içerir.

## Migration ve dosyalar

```powershell
npm run db:security:preview
```

Bu komut yalnız index planını okur; autoIndex/autoCreate kapalıdır. Yedek+staging sonrası onaylı operatör `CONFIRM_SECURITY_INDEX_MIGRATION=yes` ortam değişkeniyle `npm run db:security:apply` çalıştırabilir. Additive index işlemi veri silmez, index düşürmez, kullanıcı sıfırlamaz. Bu geliştirme sırasında canlı DB'ye uygulanmadı.

PRIVATE_STORAGE_PATH web root dışında olmalı. MALWARE_SCANNER_PATH mutlak ClamAV uyumlu yürütülebilir dosya yoludur. Ayarlanmadıysa yükleme kaydedilir ama karantinada kalır; indirilemez. Sağlayıcı hazır olduğunda `npm run files:scan` tek seferde en fazla 50 bekleyen dosyayı tarar. Üretim zamanlaması/servis hesabı operatörce kurulmalıdır.

## Windows geliştirme

Backend'i ayrı terminalde başlattıktan sonra proje kökünden:

```powershell
$env:AKILLI_BAYAT_API_URL='http://127.0.0.1:4000/api/v1/'
$env:AKILLI_BAYAT_ENABLE_LOCAL_DEV='1'
dotnet run --project admin_desktop/AkilliBayatAdmin.csproj
```

Bu değişkenler yalnız ilgili terminal işlemi içindir. Üretimde yerel-dev bayrağı kullanılmaz; merkezi HTTPS API adresi tanımlanır. API yapılandırılmadıysa hata gösterilir, gizli localhost varsayımıyla giriş yapılmaz. Bu çalışma kurulu masaüstü kısayolunu veya canlı servisi değiştirmedi.

```powershell
dotnet build admin_desktop/AkilliBayatAdmin.csproj -c Release
cd backend
npm run test:desktop
```

Masaüstü smoke testi geçici DB ve API açar; gerçek kullanıcı parolasını kullanmaz.

## Mobil PWA

Mevcut statik sunucunuzla `mobile_app` klasörünü sunun. Python mevcutsa geliştirmede:

```powershell
python -m http.server 3000 --bind 127.0.0.1 --directory mobile_app
```

`http://127.0.0.1:3000` açılır. Loopback'te API 4000/api/v1; gerçek ortamda aynı HTTPS origin üzerinde `/api/v1` beklenir. Ayrı API için HTML'de `meta name="api-base-url"` içeriğine kurumun HTTPS API adresi verilebilir; bu bir secret değildir. Backend CORS listesi statik origin'i içermeli.

PWA oturumu sessionStorage'dadır; tarayıcı oturumu kapatıldığında yeniden giriş gerekebilir. Kalıcı native güvenli oturum/biometri henüz yok. WPF Beni Hatırla ise DPAPI ile saklanır. Harita/dosya/konum için gerçek cihaz izinleri ayrıca doğrulanmalı.

## Dış servisler

- Reset: MAIL_PROVIDER=smtp, SMTP_HOST/PORT/SECURE/USER/PASSWORD/FROM ve HTTPS PASSWORD_RESET_URL. Sağlayıcı yoksa 503; 'e-posta gönderildi' denmez. E-postadaki kod Windows reset penceresine veya PWA bağlantısına girilir.
- MFA: SECURITY_ENCRYPTION_KEY base64 32 byte; üretimde yönetici/başkan/yardımcı için varsayılan zorunludur. Kurtarma kodlarını çevrimdışı güvenli saklayın.
- Güncelleme: GitHub `leblelf/akilli-bayat`, imzalı installer+SHA-256 ve `AKILLI_BAYAT_UPDATE_SIGNER_SHA256` güvenilir sertifika pin'i gerekir. İmzasız mevcut yayın reddedilir.
- Push/SMS, e-posta/telefon doğrulama, native mobil imzalama ve ödeme entegrasyonları bu kaynak güncellemesinde üretim sağlayıcısına bağlanmadı.
