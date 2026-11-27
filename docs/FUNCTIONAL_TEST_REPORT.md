# İşlev kabul raporu — 2.11.0
26 Kasım 2026 · mevcut Windows x64 bilgisayar · Node.js 24.15 / .NET 10.

## Tamamlanan otomatik kontroller
- Backend: **174 test, 174 başarılı, 0 başarısız, 0 atlanan**. Gerçek geçici MongoDB; kurulu demo/üretim verisine yazılmadı.
- Windows gerçek API iş akışı: giriş, sekiz iş türü DTO'su, oluşturma/düzenleme, sıralı onay, harita, bildirim, çok müdürlü başkan yardımcısı, dizin sayfalama, KPI ve çıkış temizliği geçti.
- Windows CRUD: personel oluştur/düzenle/birim ata; vatandaş oluştur/düzenle/iletişim temizle/sunucu arama; muhtar mahalle kapsamı; müdürlük ve içerik filtreleri geçti.
- Windows görsel regresyon: **232 çevrimdışı sayfa/tema/genişlik yerleşimi**, 58 sayfa + 20 kabuk görüntüsü; anlamsal metin kontrastı >= 4,5:1. Beş masaüstü boyutu, daraltılabilir menü, genel arama, sessiz kaydırma ve iki saniyelik tema bildirimi geçti.
- 116 JavaScript/HTML içi script sözdizimi kontrolü geçti.
- Sessiz başlatıcı: Windows GUI alt sistemi, gerçek Node alt işlemi, yönlendirilmiş çıktı, boşluklu yol, çift açılışın önlenmesi ve temiz kapanma geçti.

Kaynak kanıtlar: yerel `artifacts/release-2.11-*.log`; dağıtım kanıtlarının kopyası teslim paketine ayrıca alınır. Ham özel çalışma dizinleri teslim edilmez.

## On iki adımlı kabul
`backend/test/final-release-flow.test.js`: yönetici yeni personele rol/birim verir; personel ilk parolasını değiştirir, kendi başvurusunu oluşturur, görevlendirme onayına yollar; yabancı birim göremez; müdür yeniden kimlik doğrulayıp görevlendirmeyi onaylar/atar; personel işe başlar, not ekler, tamamlanma onayına yollar; müdür tamamlar; denetim/CSV raporu doğrulanır; personelin yönetim/rol/ayar/denetim/onay girişimleri reddedilir. Gerçek Defender taraması ve dosyanın aynı baytlarla indirilmesi de geçti.

## Test düzeltmeleri
Eski Windows filtre testi anında yerel filtreleme varsayıyordu. Yeni sunucu aramasının 300 ms bekleme ve API sonucunu bekleyecek şekilde düzeltildi; dönen kaydın gerçekten eşleştiği doğrulandı. İlk başarısız deneme başarı olarak sayılmadı.

## Kapsam sınırı
Çevrimdışı görsel testler canlı ekran kabulünün yerine geçmez. Bütün sayfaların bütün işlem/rol/erişilebilirlik kombinasyonları elle bitirilmiş değildir. İkinci temiz Windows, çoklu DPI/ekran okuyucu, gerçek dış sağlayıcı teslimi ve yük/felaket senaryosu ayrı kabul bekler. Güncel kalanlar: [bilinen konular](KNOWN_ISSUES.md).
