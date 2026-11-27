# Test sonuç raporu

Bu belge tek başına başarılı sürüm kanıtı değildir. Teslimdeki test-results.json ve eşlik eden loglar esas alınır; kaynak parmak izi değişmişse yeniden doğrulama gerekir.

Bu geliştirme sırasında doğrulananlar:

- 8 hizmet merkezi / 17 eski rota için tek menü, doğru seçili sekme ve eski bağlantıların korunması. Danışma, içerik ve operasyon yetkileri; zorunlu güvenlik adımı ve çıkış sonrası görünürlük kontrolleri. Arama kısayollarının doğru alt bölümü açması ve tekrar etmemesi.
- Gerçek izole API üzerinde bütün merkezler ve sekmeler arasında geçiş; farklı kayıt türlerinin aynı listede karışmaması, genel arama sonucundan Evrak Merkezi seçiminin korunması.
- Açık/koyu temada dört boyutta 8 ek hizmet merkezi kabuğu: üç sekmenin görünürlüğü/komutu, seçili durum, taşma ve içerikle çakışma kontrolü.

- API/güvenlik testlerine 9 genel arama senaryosu eklendi: Türkçe/ASCII, çok kelime, vatandaş adı, dış numara, düz metin güvenliği, ilk 100 kayıt dışı sonuç, birleşik sayfalama, tarih sınırı ve rol kapsamı. Kaynak parmak izi ve dokuz kontrolün güncel sonucu test-results.json; toplam geçiş sayısı ve tam döküm api-tests.log içindedir.
- Konsolsuz başlatıcı: shell kullanmama, CreateNoWindow, yönlendirilmiş çıktı, boşluk/Türkçe içeren yollar ve Node keşfi denetlenir. Paketlenen EXE'nin Windows GUI alt sistemi, gerçek Node alt süreci, yinelenen başlatmanın engellenmesi ve temiz kapanış ayrıca sınanır (native-launcher.log). Bu denetim veritabanına erişmez.
- Genişletilen yeni demo testi: 10/10 başarılı (1.415 kayıt, tekrar seed, üretim koruması, roller, onay sırası, revizyon, dinamik izin, harita kapsamı, ek karantinası).
- Masaüstü yeni API sözleşmesi: başarılı. Gerçek giriş, 8 türün JSON eşlemesi, yeni kayıt/düzenleme, yeniden doğrulanmış onay, harita verisi, ViewModel liste/KPI ve çıkış temizliği.
- Çevrimdışı WPF: genel arama eklenerek 232 sayfa/tema/genişlik, 20 ana kabuk ve 8 dolu arama kabuğu senaryosu tanımlı. Üst çubuk/sayfa Enter komutları, anında metin aktarımı, minimum pencerede sonuç ve işlem düğmeleri denetlenir. Semantik metin kontrastı ≥4,5:1 ve tema bildiriminin 2 saniye sonra kapanması ayrıca testlidir. Geçiş kanıtı desktop-design.log içindedir.
- Genel arama masaüstü entegrasyonu: gerçek izole API'de kayıt numarasıyla bulma, detay açma, sayfalama, geçersiz tarih reddi, filtre temizliği ve çıkışta sonuç/filtre temizliği.
- Masaüstü gerçek API testi: onay bildiriminin üretilmesi/okunması, bildirim sayacı, çoklu müdürlük seçim/kayıt/yeniden yükleme ve çıkışta temizlik.
- Paketleme: kuruluma sıkıştırılacak backend ağacı kendi bağımlılıklarıyla, yeni ayrı demo veritabanında başlatılır. Dört rol ile giriş, oturum yenileme, gelen kutusu, kapsam ve çıkış kontrolü packaged-demo-acceptance.json dosyasına yazılır. Bu test temiz Windows kurulumu testi değildir.

Yakalanıp giderilen hatalar: Joi güncelleme varsayılanı, yeni ekranın tema önplan mirası, müdürlüğü olan hesaplarda giriş yanıtının JSON tip uyumsuzluğu ve paket filtresinin oturum servisi kaynaklarını yanlış dışlaması. Paketleme öncesi göreli JavaScript bağımlılığı bütünlük kontrolü eklendi; paketleme betikleri de kaynak parmak izine dahil edildi.

Çevrimdışı çizim testi gerçek kullanıcı tıklama testi değildir. Canlı harita zemini, fiziksel yüksek DPI/touch/ekran okuyucu, kurumsal ağ, gerçek imzalı güncelleme, temiz makinede kurulum/kaldırma ve bağımsız sızma testi ayrı kabul ister. Bu kalemler geçilmiş sayılmaz.
