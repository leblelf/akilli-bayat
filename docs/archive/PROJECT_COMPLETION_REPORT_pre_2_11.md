# Akıllı Bayat 2.6.0 — teknik teslim raporu (tarihsel arşiv; güncel kabul raporu değildir)

7 Kasım 2026 · Windows yönetimi + vatandaş PWA kaynakları + ortak API.

## Teslim kararı

**Teknik devir, tasarım sunumu ve kontrollü pilot hazırlığı için paketlenmiştir. Canlı üretim onayı verilmemiştir.** Kullanıcı merkezi HTTPS sunucu adresinin henüz bulunmadığını bildirmiştir. Bu nedenle teslim edilen istemci yeni bir bilgisayarda tek başına giriş/veritabanı işlemi yapamaz.

## Bu sürümde tamamlananlar

- Kullanıcının onayladığı mavi-gri menü, açık zemin, beyaz kartlar ve pastel grafiklerden oluşan WPF tasarımı; iki tema, kompakt panel ve hızlı erişim.
- .NET 10 LTS hedefi ve kendinden çalışma zamanlı Windows x64 derlemesi. Geliştirme SDK'sı 10.0.403, çalışma zamanı 10.0.14. Mevcut bilgisayarın .NET 9 kurulumu kaldırılmadı; SDK proje içindeki araç alanına yan yana alındı.
- İlk kurulum için HTTPS sunucu ayarı ve sağlık kontrolü penceresi. Adres doğrulaması, ilgisiz ayarları koruyan atomik kayıt ve eski ayar yedeği. Başka sunucuya ait kayıtlı oturum taşınmaz.
- Boş sunucu ayarında giriş düğmesi kapalı ve açıklayıcı mesaj. Uydurma başlangıç kullanıcı adı kaldırıldı; ortak parola üretilmedi.
- Joi bağımlılığı 18.3.2'ye yükseltildi; teslim taramasında bilinen npm güvenlik bildirimi yok.
- Aynı uygulama kimliğini koruyan Türkçe kurulum; temiz yayın klasörü, dosya izin listesi, kaynak sürümüyle eşleşen test kanıtı, SHA-256 manifesti ve ZIP.
- Kurulum/taşınabilir uygulama, temiz kaynak arşivi, kılavuzlar, bilinen eksikler, test kanıtı ve sunucusuz tasarım önizlemesi.

## Korunan mevcut işlevler

Gerçek API'ye bağlı giriş/MFA/oturum yenileme, rol bazlı erişim; talep, personel, vatandaş, müdürlük, mahalle/sokak, ortak içerik CRUD, uygulama içi bildirim, ayarlar, CSV raporu, dosya karantinası ve işlem kaydı. Bunların kapsamı `PROJECT_FEATURE_MATRIX.md` ve `ROLE_PERMISSION_MATRIX.md` içinde açıklanır. Tasarım değişikliği bütün eski özellik isteklerinin tamamlandığı anlamına gelmez.

## Paket dışında tutulanlar

Gerçek `.env`, sunucu sırları, parola, DPAPI oturumları, canlı MongoDB verisi, dosya yüklemeleri, eski teslim klasörleri, `node_modules`, derleme ara dosyaları ve bilgisayara özel eski güncelleme betikleri. Kaynak içindeki açıkça isimlendirilmiş test fixture değerleri gerçek hesap bilgisi değildir.

## Dağıtım sınırı

Kurulu Program Files uygulaması, gerçek hesaplar ve canlı veritabanı bu teslim işlemiyle değiştirilmedi. GitHub'a sürüm yayımlanmadı. Paket dijital olarak imzalanmadı; SHA-256 bütünlük kontrolü yayıncı kimliği doğrulaması değildir. Tam üretim/kabul kapsamı için `KNOWN_ISSUES.md` ve `DEPLOYMENT_GUIDE.md` izlenmelidir.

Destek politikası: [.NET resmî destek tablosu](https://dotnet.microsoft.com/en-us/platform/support/policy). .NET 10 LTS geçişi, .NET 9 desteğinin 10 Kasım 2026'da bitecek olması nedeniyle yapıldı.
