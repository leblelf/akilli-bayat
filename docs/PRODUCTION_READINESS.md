# Üretime geçiş — ayrı onay gerektirir

**Üretim kullanım onayı verilmedi.** Yerel sunum kabulü, kurumda güvenli ve yasal işletim onayının yerine geçmez.

## Kurumdan gerekenler

- HTTPS alan adı, sunucu, TLS sertifikası, kontrollü ağ/proxy ve servis hesabı.
- Ayrı MongoDB auth/TLS bağlantısı, kapasite/replika/topoloji kararı, üretim yedekleme hedefi.
- Gerçek kullanıcı/birim ve rol matrisi onayı; MFA kurulum/kurtarma sorumlusu.
- SMS/e-posta/push hesapları, iletişim izinleri, harita sağlayıcı tercihi.
- Kod imzalama sertifikası, güvenilir yayıncı pini; imzalı güncelleme ve geri dönüş testi.
- Veri saklama/kişisel veri süreçleri, aydınlatma/onay metinleri ve resmi kurum kabulü.

## Teknik/operasyonel kabul

- Temiz Windows cihazı, yüksek DPI, ekran okuyucu ve gerekli fiziksel mobil cihazlar.
- Üretim benzeri yük, kesinti, depolama kotası, replika/failover ve yedek geri dönüş tatbikatı.
- Çok-belgeli iş kaydı/audit/bildirim yazımlarının kesinti uzlaştırması veya transactional outbox tasarımı.
- Logların merkezileştirilmesi/değiştirilemez saklanması, alarm ve olay müdahalesi.
- Bağımsız sızma testi ve kurum risk kabulü. OWASP test eşlemesi sertifika değildir.
- Üretim AV, sağlayıcı gerçek teslimi, sağlayıcı hata/tekrar deneme ve sahte başarı engellerinin kabulü.

Demo bayrağı/seed hesapları ve sunum DB yedekleri production'a taşınmaz. Gerçek kurum bilgileri sağlanmadan canlıya geçiş yapılmaz. Otomatik güncelleyicinin imza kontrolünü kapatmak çözüm değildir.
