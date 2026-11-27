# 2.7.4 — 15 Kasım 2026

17 dağınık ekran 8 hizmet merkezi altında toplandı: Talep ve Başvurular, Harita Merkezi, Görev Merkezi, Bildirim Merkezi, Evrak Merkezi, Hayvan Hizmetleri, Tarım ve Turizm. Alt işlemler ekranın üstündeki sekmelerden açılır. Ana menü, hızlı erişim ve genel aramadaki sayfa kısayolları aynı merkezi tanımları kullanır.

Yalnız yetkili olunan sekmeler görünür. Danışma görevlisi doğrudan danışma başvurularına, yalnız içerik yetkisi olan kullanıcı vatandaş yayınlarına yönlenir. Eski arama, bildirim ve harita bağlantıları doğru alt bölümü açmaya devam eder. Veri modelleri, API rotaları, onay sırası ve kayıtlar birleştirilmedi veya silinmedi; farklı iş akışları aynı hizmet merkezinde erişilebilir hale getirildi.

Sekme geçişinde önceki türün kayıtları temizlenir, gecikmiş içerik yanıtlarının yanlış sayfada gösterilmesi engellenir. Açık içerik düzenlemesinden başka sayfaya geçerken vazgeçme onayı istenir. Açık/koyu tema ve dört masaüstü boyutunda sekmeler ayrıca test edilir. Yeni teknoloji veya bağımlılık eklenmedi. Demo veritabanı kimliği v270 olarak korunur.

## Önceki sürüm: 2.7.3 — 14 Kasım 2026

Üst çubuk genel araması artık Enter ve Ara düğmesiyle çalışır. Yeni Genel Arama ekranı vatandaş talepleri ve sekiz belediye işlem türünü aynı yetki kontrollü sunucu sorgusunda arar. İlk sayfada yüklenen kayıtlarla sınırlı değildir. Kayıt numarası, başlık, açıklama, adres, mahalle, talebi açan vatandaş adı ve evrakın dış numarası/göndereni aranabilir. Türkçe harflerin ASCII karşılıkları ve çok kelimeli arama desteklenir; düzenli ifade karakterleri düz metin olarak işlenir.

Birleştirilebilir filtreler: kayıt türü, durum grubu, öncelik, müdürlük, görevlendirme, mahalle ve tarih aralığı. Bitiş günü dahildir. Sıralama ve 10/20/50 kayıtlık sunucu sayfalaması eklenmiştir. Sonuçtan gerçek kayıt detayına geçiş, hata/boş/yükleniyor durumları ve çıkışta temizleme vardır. Menü isimleri için sayfa geçiş kısayolları gösterilir.

Bu sürüm tüm rehber/kişi/içerik tablolarını kapsayan bir arama motoru değildir; personel ve vatandaş kayıtlarının kendi ekranlarındaki aramaları devam eder. Yayımlanmış içerik gövdeleri genel aramaya henüz dahil değildir. Ayrı kullanıcı yetkileri ve üretim kabul sınırları korunur.

Mevcut demo verisi, hesaplar ve Beni Hatırla oturumları sıfırlanmaz. Demo veritabanı kimliği v270 olarak kalır. 2.7.2'de eklenen konsolsuz Windows başlatıcısı ve Mongoose 8.24.7 korunur. Yeni teknoloji veya dış arama sağlayıcısı eklenmemiştir. Test kanıtı test-results.json ve beraberindeki loglardır.

## Önceki sürüm: 2.7.2 — 13 Kasım 2026

CMD görünmesine neden olan doğrudan Node.js/batch kısayolları yerine Windows GUI başlatıcısı eklendi. Node ve MongoDB arka planda, konsol oluşturmadan başlar; ana uygulama normal şekilde görünür. Çift tıklama ikinci sunucu açmaz. Başlatma hatası Türkçe bir iletiyle bildirilir, ayrıntılar yerel launcher.log dosyasında tutulur. Kurulum ve taşınabilir demo aynı başlatıcıyı kullanır.

Demo hesapları, veritabanı ve kayıtlı oturumlar sıfırlanmaz. Backend iş kuralları değiştirilmedi; sürüm 2.7.2 olarak raporlandı. Paket güvenlik kontrolünde görülen Mongoose açıkları için aynı ana sürüm içinde 8.24.1 → 8.24.7 güncellemesi yapıldı. [Üretici sürüm notları](https://github.com/Automattic/mongoose/releases/tag/8.24.7). Üretim onayı ve dış hizmetlere ilişkin önceki sınırlar devam eder.

## 2.7.1 demo sürüm notları — 10 Kasım 2026

2.7.0 üzerine: personel Bildirimlerim ekranı ve üst zil sayacı, kalıcı okundu/sayfa işlemi, yetki denetimli ilgili kayda geçiş, başkan yardımcısı çoklu müdürlük formu, kapalı/kesişmeyen alan doğrulaması. Harita görünümü gizlenince eski veriler temizlenir ve geciken istek sonuçları düşürülür. Personel düzenlemede değişmeyen e-posta tekrar gönderilmez; ayrılmış demo adreslerinin diğer alanları düzenlemeyi engellemesi giderildi.

Demo kimliği/veritabanı v270 olarak korunur; bu bir şema sıfırlama değildir. Paketleme sürüm numarasını ve belge klasörünü projeden alır. Önceki teslim paketine ve kurulu 2.6.1 gerçek uygulamaya dokunulmaz.

2.6.1 kaynak/exe yedeği alındı. Yeni kaynaklar mevcut projeye eklendi; eski kurulu exe ve gerçek veri dizini değiştirilmedi.

Eklenenler: OperationRecord/Counter, tür doğrulama, kayıt/özet/CSV rotaları, sıralı onay ve reauth, revizyon çatışma denetimi, RolePolicy, FieldMap/MapRegion, evrak ekleri, demo seed/başlat/durdur/reset, WPF OperationsView/OperationFormWindow/RolePolicyWindow/FieldMapView, yeni API modelleri ve testler.

Değişen ortak alanlar: rol listesi, başkan yardımcısı nesne kapsamı, oturum kullanıcı DTO'su, uygulama menüsü ve tema paleti, demo API doğrulaması, çıkışta yeni kayıtların temizlenmesi, paket filtreleri. Önceki kullanıcı değişiklikleri korunur; sürüm boyunca git reset/checkout veya gerçek veritabanı temizliği yapılmadı.

SYSLIB0057 uyarısı devam eder. Authenticode PE imzası doğrulamasını körlemesine X509CertificateLoader ile değiştirmek doğru olmadığından güvenlik denetimi korunmuştur. Modern WinTrust sertifika çıkarma geçişi ve gerçek imzalı test ayrı iştir; uyarı susturulmamıştır.
