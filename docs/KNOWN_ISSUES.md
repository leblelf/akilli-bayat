# Açık kabul ve üretim işleri — 2.11.0
26 Kasım 2026. Önceki tarihli raporlar arşivdir; bu liste mevcut açık konuları gizlemez.

1. İş kaydı + ayrı audit/bildirim yazıları için transaction/outbox ve kesinti telafisi eksik. Tek belgedeki revizyon kontrolü bunun yerine geçmez.
2. Tüm ekranlarda tüm rollerle canlı veri/arama/filtre/sıralama/sayfalama matrisi tamamlanmadı. Personel/vatandaş ve iş kayıtları sunucu sayfalaması var; diğer listelerin bir kısmı yerel veya sınırlı ilk sayfa kullanıyor.
3. İkinci temiz Windows, yüksek DPI, ekran okuyucu ve gerçek kullanıcı kabulü yapılmadı. Kullanıcı mevcut cihazda test edilmesini istedi.
4. Resmî imzalı otomatik güncelleme ve SmartScreen güveni için kurum kod imzası gerekir; demo kurulum imzasız.
5. Kurumsal HTTPS/API sunucu, üretim DB hesabı, TLS/anahtarlar, yedek saklama ve izleme politikası bekleniyor.
6. Gerçek SMS/e-posta/push teslimi ve resmî ödeme/EBYS entegrasyonları sağlayıcı bilgisi ve kurum onayı bekliyor; yerel başarı olarak taklit edilmiyor.
7. Üretim yük, çok kullanıcılı kesinti/felaket kurtarma, bağımsız güvenlik incelemesi ve hukuk/kurum kabulü açık.
8. Gelişmiş PDF/Excel rapor tasarımcısı yok; mevcut gerçek CSV ve özet raporlar ile sunulur.
9. Windows derlemesinde imza okuma için iki eski X509 API uyarısı var; build başarılı. Sertifika doğrulama davranışını değiştirmeden bakım yapılmalı.

Bu liste nedeniyle bütün şartnamenin koşulsuz tamamlandığı veya üretimde güvenli kullanıma onay verildiği beyan edilmez. Yerel kabul sürümü ile üretim sürümü ayrı değerlendirilir.
