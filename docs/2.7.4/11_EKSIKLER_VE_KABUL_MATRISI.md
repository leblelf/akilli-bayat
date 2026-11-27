# Bilinen eksikler ve kabul matrisi

| Özellik | Önceki durum | Son durum | Test sonucu | Kalan işlem |
|---|---|---|---|---|
| İzole demo | Yok | Tamamlandı ve test edildi | 1.415 kayıt, idempotent seed, loopback/DB koruması | İlk sunum kabulü |
| Başkan yardımcısı kapsamı | Global davranış | Çoklu seçim formu tamamlandı | API + masaüstü seçim/kayıt/yeniden yükleme testi | Kurumun müdürlük atamalarının onayı |
| Evrak/görev akışı | Ayrı kayıt modeli yok | Tamamlandı ve test edildi | API + WPF sözleşme testi başarılı | Gerçek görev matrisi/kullanıcı kabulü |
| Dosya ekleri | Taleplerde vardı | Geliştirildi ancak kabul bekliyor | Evrakta karantina/erişim/lock testli | Gerçek AV ve eşzamanlı dosya/onay yarışı incelemesi |
| Dinamik izin | Sabit matris | Tamamlandı ve test edildi | Açık oturumda anlık kısıtlama testli | Kurumun onaylı matrisi |
| Harita | Google Maps araması | Geometri kontrolü eklendi, kabul bekliyor | Kesişim/temas/tekrar/sıfır alan ve API testli | Canlı WebView, gerçek coğrafi sınırlar |
| Arayüz | Önceki tema | Geliştirildi ancak kabul bekliyor | 216 çevrimdışı düzen kontrolü | Kullanıcı tıklama/erişilebilirlik/cihaz kabulü |
| Hayvan/veteriner/tarım/turizm | Genel içerik editörü | Geliştirildi ancak kabul bekliyor | Özgü alanlar + kayıt listeleri testli | Kurumun ayrıntılı iş kuralları |
| Etkinlik kontenjanı/anket karşılaştırması | Genel içerik + anket yanıtı | Kısmen tamamlandı | Eski testler + demo içerikleri | Özgü editör, eşzamanlı kapasite, sonuç karşılaştırma |
| Rapor | Talep özeti/CSV | Kısmen tamamlandı | Yeni iş özetleri veritabanından | Gerçek XLSX, PDF/yazdırma, zengin rapor ekranı |
| Bildirim | Yerel kuyruk | Personel kutusu tamamlandı, dış gönderim eksik | Hedef kapsamı, zaman, sayfalama, kalıcı/eşzamanlı okundu, iş erişimi ve masaüstü sözleşmesi | Dış teslimat adaptörleri, arka plan gecikme zamanlayıcısı, gerçek zamanlı yenileme |
| HTTPS/Mongo güvenliği | Yapılandırma kapıları var | Engellendi | Yerel demo sınırı testli | Sunucu, DNS, TLS, servis hesabı ve kurum ağı |
| Yedek/geri yükleme | Kılavuz | Kısmen tamamlandı | Kaynak/exe yedeği ve geri alınabilir demo reset | Tutarlı DB+dosya otomatik yedek, restore tatbikatı |
| E-posta doğrulama/SIEM | Eksik | Başlanmadı | Çalıştırılmadı | Sağlayıcı + iş akışı |
| Güncelleme/kod imzası | İmza koruması var | Geliştirildi ancak kabul bekliyor | Önceki negatif kontroller korunur | Kurumsal sertifika ve gerçek imzalı kabul |
| Kurulum/kaldırma | 2.6.1 kurulu | Geliştirildi ancak kabul bekliyor | 2.7.0 yerel izole kur/kaldır testli; yeni paketin kanıtına bakın | Temiz Windows VM'de kur/kaldır/rollback |
| PWA | Mevcut | Kısmen tamamlandı | Regresyon testleri | Yeni iş akışlarının mobil ekranları, native ayrı proje |

Sürüm tüm maddeleri eksiksiz tamamlanmış veya üretime hazır kabul edilmemelidir. Yeni modüllerin transaction/outbox dayanıklılığı ve büyük veri hacmi performansı ayrıca tamamlanmalıdır.
