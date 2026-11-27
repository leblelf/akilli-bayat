# İlk güvenlik denetimi — 28 Ekim 2026

Bu belge düzeltmelere başlamadan önceki durumun kaydıdır. Canlı veri/hesaplar değiştirilmedi. Dinamik kanıtlar ayrı MongoMemoryServer veritabanlarında elde edildi. Kaynakta bulunan gerçek parola/anahtar değerleri bu rapora alınmadı.

## Mevcut mimari

- Windows: .NET 9 WPF, CommunityToolkit.Mvvm, WebView2; tokenlar DPAPI CurrentUser ile saklanıyor.
- Vatandaş: HTML/JavaScript tabanlı PWA. Android/iOS yerel imzalı paketleri ve mağaza dağıtımı mevcut değil.
- API: Node.js / Express 5 / Joi; MongoDB / Mongoose. Parolalar bcrypt maliyet 12; JWT access + hashlenmiş refresh token.
- Roller: superAdmin, president, vicePresident, manager, staff, mukhtar ve citizen.
- İçerik, talepler, kullanıcılar, müdürlükler, mahalle/sokaklar, bildirim kuyruğu ve audit modelleri mevcut.
- Push/e-posta/SMS sağlayıcısı bağlı değil. Gerçek dosya yükleme/depolama/indirme endpointleri bulunmuyor.
- Yerel kurulum API kaynaklarını ve .env dosyasını masaüstüyle birlikte dağıtıyor. Üretim istemcisi/sunucusu ayrımı henüz güvenli değil.
- Gözlenen API dinleyicisi tüm arayüzlerde (:4000); MongoDB dinleyicisi yalnızca 127.0.0.1:27017. MongoDB erişim kontrolünün etkinliği ayrıca yönetici tarafından doğrulanmalı; otomatik başlatma kodunda --auth yok.

## Bulgular

| ID | Önem | Dosya / kanıt | Neden ve olası etki | Çözüm |
|---|---|---|---|---|
| AUTH-01 | Yüksek | backend/src/routes/auth.js:41; services/auth-service.js:42 | Kilitli admin /admin/login=423 iken /login=200. Alternatif giriş hesap kötüye kullanım kontrolünü atlıyor. | Tüm giriş yollarında ortak politika; vatandaş/admin ayrımı. |
| AUTH-02 | Yüksek | backend/src/services/auth-service.js:9,95 | Aynı refresh token ile eşzamanlı iki çağrı 200/200 döndü. Replay aile iptali yok. | Atomik tüketim, session/family kimliği, tekrar kullanımda iptal. |
| AUTH-03 | Yüksek | backend/src/routes/profile.js:25; routes/admin-content.js:118 | Parola değişikliğinden sonra eski refresh token 200. Ele geçirilmiş oturum devam ediyor. | Credential version + oturumların iptali. |
| AUTH-04 | Orta | services/auth-service.js:115; middleware/auth.js:13 | Logout sonrasında eski access token profil için 200. | Sunucu oturumu ile anlık iptal, kısa access süresi. |
| AUTH-05 | Orta | models/user.js:39; middleware/auth.js | mustChangePassword yalnızca alan; zorunlu parola değişimi uygulanmıyor. Admin login isActive kontrolünü de atlıyor. | Sunucu politikası, devre dışı kullanıcı reddi. |
| AUTH-06 | Orta | routes/auth.js:55 | Gerçek token veya sağlayıcı yokken reset bağlantısı gönderildi deniyor; MFA yok. | Tek kullanımlık reset, gerçek sağlayıcı, TOTP ve kurtarma akışı. |
| AUTH-07 | Orta | utils/tokens.js; config/env.js; validation/auth.js | Algoritma/audience açıkça sabitlenmemiş; secret politikası yok; bcrypt 72 byte yerine karakter sınırı. Doğrulanmış algoritma atlatma istismarı yok. | HS256/audience/issuer, güçlü anahtar politikası, UTF-8 byte doğrulaması. |
| RBAC-01 | Yüksek | backend/src/routes/requests.js:58 | Başka müdürlüğün talebi admin yolunda 404 iken vatandaş yolu /requests/:id=200. | Her alternatif yolda aynı nesne yetkisi. |
| RBAC-02 | Yüksek | backend/src/routes/profile.js:12 | Muhtar kendi neighborhood alanını değiştirip başka mahalleye erişebiliyor. | Yetki kapsamını profil güncellemesinden ayır. |
| DATA-01 | Yüksek | routes/requests.js:14; routes/admin.js:390 | Kamuya açık takip yanıtında history iç not sentinel'i doğrulandı. | Kamu ve kurum içi zaman çizelgelerini ayır; çıktı DTO'ları. |
| DATA-02 | Yüksek | routes/admin.js:129 | Personel listesi başka müdürlüğün FCM tokenını döndürüyor. | İzin/kapsam ve minimum çıktı alanları. |
| DATA-03 | Yüksek | routes/public.js:18 | staff hedefli published içerik kamu API'sinde görünüyor. | Audience ve yayın/sona erme filtresi her okuma yolunda. |
| DIST-01 | Yüksek | installer/AkilliBayatAdmin.iss:41; Services/BackendLauncher.cs | .env/API sırları istemciye dağıtılıyor; kimlik doğrulamasız yerel DB başlatılabiliyor. | API-only üretim istemcisi; ayrı sunucu; açık dev opt-in. |
| DIST-02 | Yüksek | ILK_YONETICI_KURULUMU.txt:6,21 | Takip edilen belgede somut başlangıç parolası bulunuyor. | Değeri kaldır; kurulumda tek kullanımlık secret; canlı rotasyonu planla. |
| UPDATE-01 | Yüksek | Services/UpdateService.cs:83,139 | SHA-256 opsiyonel, HTTPS/depo/yayıncı doğrulaması eksik. | Zorunlu bütünlük + sabit kaynak + güvenilir imzacı. |
| UPDATE-02 | Orta | Services/UpdateService.cs:113,148 | Tahmin edilebilir temp dosyası ve doğrulama/çalıştırma arası değiştirme olanağı. | Özel staging, ACL, kilitli doğrulanmış dosya, boyut/süre sınırı. |
| API-01 | Orta/Yüksek | server.js:6; Services/ApiClient.cs | API tüm arayüzlerde; uzak HTTP kabul ediliyor. Ağ/yerel saldırgan için kimlik bilgisi riski. | Loopback varsayılanı; üretimde HTTPS ve açık proxy allowlist. |
| API-02 | Orta | middleware/validate.js; app.js | Bilinmeyen alanlar sessiz atılıyor; uç bazlı sınırlar, parametre/sorgu doğrulaması ve log minimizasyonu eksik. | Reject-unknown, sınırlı sorgular, hedefli limit ve güvenli log. |
| OPS-01 | Orta | Dağıtım / .github yok | CI güvenlik kapısı, tutarlı DB yedek/kurtarma ve migration süreci eksik. | Test/build/audit, yedekleme/geri yükleme ve rollout belgeleri. |
| UI-01 | Düşük | Views/ManagementView.xaml | Geçici personel parolası düz TextBox'ta görünüyor. | PasswordBox ve kısa süreli bellek tutma. |

Bu aşamada bağımsız olarak doğrulanmış kritik uzaktan istismar raporlanmadı. npm audit 8 etkilenen paket (bir kritik dereceli bağımlılık uyarısı dahil) bildirdi; advisories ile gerçek çalışma yolu ayrıştırılmalıdır. NuGet vulnerability sorgusu açık bildirmedi. Bağımlılık uyarısı tek başına uygulamada kritik istismar kanıtı değildir.

## Güçlü mevcut kontroller

Bcrypt(12), refresh hashleri ve TTL indexi, DPAPI CurrentUser, mevcut kullanıcı durumunun her istekte DB'den okunması, Joi şemaları, Helmet, origin allowlist, gövde boyut sınırı, kaynak URL allowlistleri ve bazı kayıt kapsamı kontrolleri korunacaktır.

## Uygulama sırası ve canlı ortam sınırı

Önce oturum/nesne yetkisi ve veri sızıntısı; ardından yapılandırma/dağıtım, reset/MFA, eksik dosya/bildirim/ayar akışları ve istemci etkileşimleri. Testler geçici DB üzerinde çalıştırılacaktır. Üretim DB'si sıfırlanmayacak; gerçek kullanıcı kilitleme/parola/anahtar değişimi veya canlı servisin kapatılması bu denetimin otomatik adımı değildir.
