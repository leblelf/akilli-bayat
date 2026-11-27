# Akıllı Bayat Belediyesi Yönetim Sistemi

Windows personel uygulaması, ayrı vatandaş mobil istemcisi ve ortak API. Mevcut belediye tasarımı, logo ve ürün ayrımı korunur.

**2.11.0 kabul adayı — 26 Kasım 2026.** Yerel demo gerçek MongoDB, oturum, yetki ve iş akışı kullanır. Gerçek üretim onayı değildir. Güncel kabul ve açık maddeler: [tamamlanma raporu](docs/PROJECT_COMPLETION_REPORT.md), [proje durumu](PROJECT_STATUS.md).

## Ürün ve mimari

| Katman | Teknoloji | Sorumluluk |
| --- | --- | --- |
| Personel | C# / WPF, .NET 10, WebView2 | Windows yönetim paneli; MongoDB'ye doğrudan erişmez |
| Vatandaş | JavaScript PWA + ayrı Android sunum kabuğu | Başvuru, randevu, içerik, anket ve kişisel işlemler |
| Ortak API | Node.js 24, Express 5, Mongoose 8 | Kimlik, izin, kapsam, doğrulama, veri ve denetim |
| Veri | MongoDB, özel dosya alanı | Kayıtlar, ilişkiler, indeksler ve karantinalı ekler |

```text
admin_desktop/       Windows personel uygulaması
mobile_app/          Vatandaş PWA
mobile_android/      Android sunum kabuğu
backend/src/         API, modeller ve sürümlü migration
backend/test/        İzole gerçek veritabanı testleri
demo/               İzole yerel sunum başlatıcısı ve anonim seed
verification/       Masaüstü/mobil kabul ve görsel kontroller
delivery/           Paketleme ve kurulum araçları
docs/               Mimari, kullanım, kabul ve üretime geçiş
```

## Başlıca işlevler

- Rol ve kayıt kapsamlı giriş; ilk parola değişimi, beni hatırla, MFA ve oturum iptali.
- Talepler, başvurular, gelen/giden evrak, görev, atama ve sıralı müdür onayı.
- Personel, vatandaş, müdürlük, mahalle/sokak, içerik ve anket yönetimi.
- Genel arama; işlem kayıtlarında sunucu filtre/sıralama/sayfalama; personel/vatandaş dizininde sunucu arama/durum/sıralama/sayfalama.
- Gerçek rapor/CSV, denetim izi, özel dosya yükleme, tarama ve yetkili indirme.
- Harita kümeleme/yoğunluk/alanlar, uygulama içi bildirim kutusu.
- Koyu/açık tema, gruplu menüler ve uyarlanabilir masaüstü yerleşimi.

## Yerel demo

Windows x64; Node.js 24 ve MongoDB Server kurulu olmalıdır. WPF dağıtımında .NET çalışma zamanı dahildir. Harita için WebView2 ve internet gerekir.

```powershell
npm.cmd --prefix backend ci
node demo/run-demo.mjs
```

Bu komut yalnız API/demoyu başlatır. Paketli Windows sürümünde **AkilliBayatDemo.exe** masaüstünü de açar; konsol penceresi göstermez. Kaynaktan WPF derlemek için .NET 10 SDK gerekir.

Demo API: `http://127.0.0.1:4100/api/v1/`. Demo MongoDB: yalnız loopback, port 47117, `akilli_bayat_demo_v270`. Gerçek kurum ayarları okunmaz; üretime fallback yapılmaz.

Hesaplar ilk kurulumda kriptografik rastgele parolayla oluşturulur. Parolalar yalnız yerel, erişimi kısıtlı `demo/.runtime/demo-accounts.json` içindedir; **GitHub'da ortak parola yoktur**. Yeni kurumsal demo hesapları ilk girişte parola değiştirir. Güncelleme var olan hesapları sıfırlamaz. [Demo rehberi](docs/DEMO_GUIDE.md).

## Geliştirme / veritabanı / test

`backend/.env.example` şablonunu mevcut ayarları ezmeden kullanın; sırları kendiniz üretin. Development ve staging için ayrı DB, servis hesabı ve dosya kökü ayarlayın.

```powershell
cd backend
npm.cmd ci
npm.cmd run db:migrate:preview
# Yedek ve staging kontrolünden sonra:
$env:CONFIRM_DATABASE_MIGRATION='yes'
npm.cmd run db:migrate
npm.cmd test
npm.cmd run test:desktop
```

Yedek geri yükleme testi için resmî MongoDB Database Tools dizinini `MONGODB_TOOLS_DIRECTORY` olarak verin. Bu araç yoksa test atlanır; atlanan test başarı sayılmaz. [DB kurulumu](docs/DATABASE_SETUP.md), [yedek ve geri yükleme](docs/DATABASE_BACKUP_RESTORE.md).

## Teslim ve güvenlik

[Rol matrisi](docs/ROLE_PERMISSION_MATRIX.md) · [güvenlik denetimi](docs/SECURITY_AUDIT.md) · [işlev testleri](docs/FUNCTIONAL_TEST_REPORT.md) · [kurulum](docs/DEPLOYMENT_GUIDE.md) · [kullanım](docs/USER_MANUAL.md) · [canlıya geçiş](docs/PRODUCTION_READINESS.md).

Gerçek anahtarlar, kişisel kayıtlar, yüklenen belgeler, yedekler ve oturumlar kaynak paketinde bulunmaz. SHA-256 dosya bütünlüğü, yayıncı imzası değildir. İmzalı otomatik güncelleme için kurumsal kod imzalama sertifikası gerekir. SMS/e-posta/push sağlayıcı yapılandırılmamışken harici teslim edilmiş gibi gösterilmez.

Temiz Windows testi için ikinci cihaz/sanal makine yoktur; kullanıcı onayıyla mevcut bilgisayarda kabul yapılır. Bağımsız güvenlik ve kurum kabulü ayrı süreçlerdir. Önceki raporlar [arşivde](docs/archive/) korunur.
