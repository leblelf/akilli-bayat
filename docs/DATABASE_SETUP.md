# Veritabanı kurulumu

## Demo

MongoDB Server ve Node.js 24 kurulu Windows'ta paketli başlatıcı veya `node demo/run-demo.mjs`. Yalnız `127.0.0.1:47117/akilli_bayat_demo_v270` kullanılır. Yeni kurulumda rastgele sırlar, demo hesapları ve anonim seed oluşturulur. Yeniden seed kullanıcı düzenlemelerini ve parolalarını değiştirmez. Migration demo başlarken eklemeli/idempotent çalışır.

## Development / staging / production

Her ortamın DB adı, servis hesabı, secret ve dosya kökü ayrı olmalıdır. `backend/.env.example` değerleri gerçek kurumsal değerlerle güvenli sunucu ortamında doldurulur. Üretimde TLS ve kimlik doğrulama zorunludur; demo bayrağı üretimde reddedilir.

```powershell
cd backend
npm.cmd ci
npm.cmd run db:migrate:preview
# API/işçileri durdurun, DB ve özel dosya yedeğini doğrulayın.
$env:CONFIRM_DATABASE_MIGRATION='yes'
npm.cmd run db:migrate
# İlk kurumsal yönetici yalnız güvenli BOOTSTRAP_ADMIN_* değerleriyle:
npm.cmd run seed:superadmin
npm.cmd start
```

Migration preview yazmaz. Apply otomatik onay kabul etmez. Değişmez dosya checksum'u ledger'a kaydedilir; değiştirilmiş/eski kaynak geçmişle uyuşmazsa işlem durur. Aynı anda iki migration kilit ile engellenir. Dizin/sır/parola reseti yapılmaz; indeks silinmez.

Beklenmeyen duplicate-index/veri problemi kendiliğinden veri silinerek çözülmez. Operatör staging'de düzeltme planı yapmalıdır. Kesintide `_schema_migration_locks` kilidi kalabilir: önce hiçbir migration işleminin çalışmadığını kanıtlayın, yedek alın, ilgili kilit kaydını operatör gözetiminde kaldırın ve aynı sürümü tekrar çalıştırın. Otomatik kilit çalma yoktur.
