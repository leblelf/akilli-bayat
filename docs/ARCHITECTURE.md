# Mimari — 2.11.0

Windows personel ve vatandaş istemcileri ayrı ürünlerdir. Her ikisi REST API kullanır; istemciler MongoDB parolası taşımaz.

```text
WPF Windows personel ─┐
                     ├─ Express API → Kimlik/rol/kayıt kapsamı → MongoDB
PWA / Android ────────┘                                  └→ Özel dosya/AV
```

## Katmanlar

- `routes`: HTTP ve modül politikaları; Joi doğrulama; izin + nesne kapsamı.
- `middleware/auth.js`: imzalı token, aktif hesap, canlı oturum, authVersion, rol ve görev alanı kontrolü.
- `permissions.js` / `role-policy.js`: merkezi izin tavanı; kurum yöneticisi rolü daraltabilir, tavanın üzerine çıkaramaz.
- `utils/object-access.js`: müdürlük, görev sahibi, vatandaş sahibi veya muhtar mahallesi kısıtları.
- `models`: Mongoose koleksiyon/indeksler. `migrations`: değişmez sürümlü indeks geçişleri.
- `services`: oturum, dosya, bildirim, adres, seed, yedekleme ve iş kuralları.
- WPF MVVM: ApiClient, ViewModel, ortak DesignSystem; sunucu izinleri menü ve eylemlere yansır, gerçek güvenlik API'dedir.

## İş akışı ve tutarlılık

OperationRecord taslak → görevlendirme onayı → taslak/atama → işlemde → tamamlama onayı → tamamlandı. Ret gerekçelidir. Eski evrakların varsayılan onay amacı tamamlama olarak kalır. Tarihçe, onay adımları, durum ve revision tek MongoDB belge güncellemesinde değişir. Optimistic concurrency eski revizyonu 409 ile reddeder; onay sırası ve kendi kaydını onaylama yasağı sunucudadır.

Randevu kapasitesi aynı slot belgesinde koşullu atomik güncellenir; çakışma için benzersiz claim kullanılır. Sayaçlar atomik artar. MongoDB standalone demo üzerinde sahte çok-belgeli transaction iddia edilmez. Audit ve bildirim yazımları ana işlemden ayrı olabilir; üretimde kesinti senaryolarına karşı outbox/transaction ve uzlaştırma kabulü ayrıca gereklidir.

## Ortamlar

Demo başlatıcısı bağlantıları sabit yerel demo DB/portuna sınırlar, gerçek .env dosyasını yüklemez. MongoDB ve API loopback dinler. Mobil aynı-ağ geçidi yalnız izinli vatandaş uçlarını sunar, admin uçlarını açmaz. Development/staging/production ayrı secret, DB, kullanıcı ve dosya kökü kullanmalıdır.

Üretim internetten doğrudan Node portuna değil kurumun HTTPS ters vekiline bağlanır. Sunucu TLS+auth MongoDB, allowlist CORS/proxy, ayrı depolama ve izleme ister.

## Kişisel veri ve sınırlar

Kamu harita/İçerik DTO'ları minimum alan gösterir. Dosyalar web kökü dışındadır; tarama tamamlanmadan indirilmez. Saved session Windows DPAPI ile API adresi ve kullanıcıya bağlıdır. Demo örnekleri anonim etiketlidir; yedekler ve çalışma zamanı sırları dağıtılmaz.
