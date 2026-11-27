# Bilinen eksikler ve kabul matrisi

| Özellik | Önceki durum | Son durum | Test sonucu | Kalan işlem |
|---|---|---|---|---|
| İzole demo | Yok | Tamamlandı ve test edildi | 1.415 kayıt, idempotent seed, loopback/DB koruması | İlk sunum kabulü |
| Başkan yardımcısı kapsamı | Global davranış | Tamamlandı ve test edildi | RBAC regresyonu başarılı | Personel formunda çoklu müdürlük seçimi |
| Evrak/görev akışı | Ayrı kayıt modeli yok | Tamamlandı ve test edildi | API + WPF sözleşme testi başarılı | Gerçek görev matrisi/kullanıcı kabulü |
| Dosya ekleri | Taleplerde vardı | Geliştirildi ancak kabul bekliyor | Evrakta karantina/erişim/lock testli | Gerçek AV ve eşzamanlı dosya/onay yarışı incelemesi |
| Dinamik izin | Sabit matris | Tamamlandı ve test edildi | Açık oturumda anlık kısıtlama testli | Kurumun onaylı matrisi |
| Harita | Google Maps araması | Geliştirildi ancak kabul bekliyor | API kapsam/alan testli | Canlı WebView, gerçek coğrafi sınırlar, kendini kesen poligon doğrulaması |
| Arayüz | Önceki tema | Geliştirildi ancak kabul bekliyor | 216 çevrimdışı düzen kontrolü | Kullanıcı tıklama/erişilebilirlik/cihaz kabulü |
| Hayvan/veteriner/tarım/turizm | Genel içerik editörü | Geliştirildi ancak kabul bekliyor | Özgü alanlar + kayıt listeleri testli | Kurumun ayrıntılı iş kuralları |
| Etkinlik kontenjanı/anket karşılaştırması | Genel içerik + anket yanıtı | Kısmen tamamlandı | Eski testler + demo içerikleri | Özgü editör, eşzamanlı kapasite, sonuç karşılaştırma |
| Rapor | Talep özeti/CSV | Kısmen tamamlandı | Yeni iş özetleri veritabanından | Gerçek XLSX, PDF/yazdırma, zengin rapor ekranı |
| Bildirim | Yerel kuyruk | Kısmen tamamlandı | İş akışından kayıt üretimi | Personel gelen kutusu, teslimat adaptörleri, gecikme zamanlayıcısı |
| HTTPS/Mongo güvenliği | Yapılandırma kapıları var | Engellendi | Yerel demo sınırı testli | Sunucu, DNS, TLS, servis hesabı ve kurum ağı |
| Yedek/geri yükleme | Kılavuz | Kısmen tamamlandı | Kaynak/exe yedeği ve geri alınabilir demo reset | Tutarlı DB+dosya otomatik yedek, restore tatbikatı |
| E-posta doğrulama/SIEM | Eksik | Başlanmadı | Çalıştırılmadı | Sağlayıcı + iş akışı |
| Güncelleme/kod imzası | İmza koruması var | Geliştirildi ancak kabul bekliyor | Önceki negatif kontroller korunur | Kurumsal sertifika ve gerçek imzalı kabul |
| Kurulum/kaldırma 2.7.0 | 2.6.1 kurulu | Geliştirildi ancak kabul bekliyor | Paket derleme/bütünlük kanıtına bakın | Temiz Windows VM'de kur/kaldır/rollback |
| PWA | Mevcut | Kısmen tamamlandı | Regresyon testleri | Yeni iş akışlarının mobil ekranları, native ayrı proje |

Sürüm tüm maddeleri eksiksiz tamamlanmış veya üretime hazır kabul edilmemelidir. Yeni modüllerin transaction/outbox dayanıklılığı ve büyük veri hacmi performansı ayrıca tamamlanmalıdır.
