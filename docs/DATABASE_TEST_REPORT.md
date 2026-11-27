# Veritabanı test raporu — 2.11.0
26 Kasım 2026. Testler geçici MongoDB'de; kurulu veriye geri yükleme yapılmadı.

- Migration önizlemesi hiçbir kayıt/koleksiyon yazmadan çalıştı.
- İki sürümlü migration: 30 model koleksiyonu ve 87 açık şema indeksi; MongoDB'nin otomatik `_id` indeksleri bu sayıya dahil değil.
- İkinci çalıştırma aynı sonucu verdi; mevcut belge korunuyor.
- E-posta benzersizliği doğrulandı.
- Başka migration kilidi ve geçmiş checksum değişikliği kapalı güvenlikle reddedildi.
- Gerçek `mongodump` / `mongorestore` 100.20.1: BSON kimlikleri, ilişkiler, tarih alanları, indeks tanımları/sırası, migration ledger ve özel dosya baytları geri yüklendi.
- Dolu hedef, kaynak veritabanına geri dönüş, geçersiz hedef, yazıcıları durdurma onayı yokluğu ve bozuk arşiv reddedildi.
- RBAC/CRUD/anket/idempotensi/eşzamanlı revizyon kontrolleri 174 testlik genel pakette geçti.

Test dosyaları: `versioned-migrations.test.js`, `backup-restore.test.js`, `final-release-flow.test.js` ve diğer backend testleri.
Araç eksik olduğunda yedek testi atlanır; bu çalıştırmada araç sağlandı, **atlanan test yok**.

MongoDB ilişkileri SQL yabancı anahtarı değildir; uygulama kontrolleri ve uygun indeksler kullanılır. Tek belge işlem geçmişi revizyonla korunur. İş kaydı + ayrı audit/bildirim yazımının tamamını kapsayan transaction/outbox henüz uygulanmadı; üretim öncesi dayanıklılık işi olarak açıktır.
