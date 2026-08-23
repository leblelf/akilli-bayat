# Akıllı Bayat ürün ve mimari ayrımı

## İki bağımsız istemci

| Ürün | Kaynak klasörü | Hedef | Kullanıcı |
|---|---|---|---|
| `mobile_citizen` | `mobile_app` | Android/iOS için paketlenecek vatandaş PWA'sı | Vatandaş |
| `admin_windows` | `admin_desktop` | Windows x64 WPF uygulaması | Belediye yetkilileri |

Klasörlerin fiziksel adları mevcut çalışan yayın ve kurulum betiklerini bozmamak
için korunmuştur. İki uygulama kod, navigasyon ve kimlik doğrulama bakımından
birbirinden ayrıdır; ortak ekran veya admin kayıt akışı paylaşmaz.

## Ortak backend

Her iki istemci yalnızca `backend` altındaki REST API ile haberleşir. MongoDB'ye
doğrudan istemci bağlantısı yoktur. Vatandaş, admin ve kamu uçları sırasıyla
`/api/citizen`, `/api/admin` ve `/api/public` altında ayrılmıştır.

## Rol sınırları

`citizen` yalnızca mobil oturum açabilir. `superAdmin`, `president`,
`vicePresident`, `manager`, `staff` ve `mukhtar` yalnızca Windows admin oturumu
açabilir. Kritik bildirim, rol değişikliği, atama ve içerik işlemleri sunucuda
yetki kontrolünden geçer ve yönetim işlemleri Audit Log'a kaydedilir.

## Harici servis gerektiren alanlar

FCM/APNs gerçek push teslimatı, SMS, e-posta doğrulama/şifre sıfırlama, nesne
depolama, harita sağlayıcısı, ödeme/e-belediye servisleri ve mağaza imzalama
anahtarları ortam yapılandırması gerektirir. Arayüz ve veri sözleşmeleri bu
servisler sonradan bağlanabilecek şekilde hazırlanmıştır.
