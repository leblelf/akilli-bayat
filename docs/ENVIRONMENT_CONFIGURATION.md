# Ortam yapılandırması

| Ayar | Development | Staging/demo | Production |
| --- | --- | --- | --- |
| Veri | Ayrı geliştirme DB | Demo yalnız yerel özel DB | Kurumun auth+TLS DB hesabı |
| Sırlar | Yerel, Git dışı | Kurulumda rastgele, özel ACL | Kurum secret yöneticisi |
| API | Açık etkinleştirilmiş loopback HTTP olabilir | Demo 4100 loopback | HTTPS origin zorunlu |
| Dosya | Ayrı private-storage | Demo .runtime altında | Web kökü dışında özel depolama |
| Dış gönderim | Test sağlayıcısı | Harici gönderim kapalı | Yetkili gerçek sağlayıcı, izinler |
| Seed | Testte izole | Anonim, idempotent | Demo seed kesin yasak |

`NODE_ENV=production` ile demo birlikte açılamaz. Yerel sunum için `AKILLI_BAYAT_DEMO=1` yalnız başlatıcı tarafından atanır. Kurumsal staging, NODE_ENV=production güvenlik kurallarını ayrı staging URL/DB ile kullanmalıdır.

Zorunlu sunucu değişkenleri: MONGODB_URI, JWT_ACCESS_SECRET, JWT_REFRESH_SECRET. Üretim: PUBLIC_API_ORIGIN, CORS_ORIGINS, MongoDB TLS/auth, MFA_REQUIRED_ROLES ve gerekiyorsa SECURITY_ENCRYPTION_KEY. İki JWT sırrı farklı, en az 32 byte güçlü rastgele değer olmalı; erişim süresi 1–15 dakika, refresh 1–90 gün.

Opsiyonel: SMTP/MAIL_PROVIDER, MALWARE_SCANNER_PATH ve MALWARE_SCANNER_KIND (clamscan/defender), Web Push VAPID, PASSKEY_ORIGIN/RP_ID, PRIVATE_STORAGE_PATH, güvenilir proxy IP listesi. Boş sağlayıcı gerçek teslim başarısı değildir.

`config.example` yalnız istemci tercih şablonudur; otomatik yüklenmez. Ayarlar giriş ekranındaki bağlantı penceresinden doğrulanır veya yönetilen ortam değişkenleri ile verilir. MongoDB/JWT/SMTP sırlarını Windows veya vatandaş istemcisine koymayın.

`.env.example` ve `backend/.env.example` yalnız örnektir; gerçek değerleri mevcut dosyayı ezmeden güvenli ortamda tanımlayın. Production için demo DB adını, demo hesabını veya sunum yedeğini kullanmayın.
