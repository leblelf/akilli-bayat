# Akıllı Bayat — UI/UX geliştirme ve doğrulama raporu

Tarih: 5 Kasım 2026 · Europe/Istanbul

6 Kasım tasarım ek notu: Kullanıcının `aaa.jpg` referansına göre Windows renkleri, kabuk ve dashboard yeniden düzenlendi. Aşağıdaki eski Windows paleti ilk turun kaydıdır; güncel kaynak tasarımı ve dağıtım durumu `UI_REFERENCE_2026_11_06.md` içindedir. Mobil tema değişmedi.

Sonraki yerel dağıtım notu: Aşağıdaki ilk tasarım raporundan sonra 2.5.1 kuruldu. Kullanıcının kaydırma çubuğu isteği üzerine 2.5.2 de kurulu Windows uygulamasına aktarıldı. Güncel yerel dağıtım ve kaydırma testi kapsamı için `LOCAL_UPDATE_2_5_2.md` dosyasına bakın; aşağıdaki “henüz dağıtılmadı” ifadeleri ilk tasarım turunun durumunu anlatır.

## Sonuç ve kapsam

Mevcut vatandaş PWA'sı ve Windows WPF yönetim uygulaması üzerinde ortak tasarım dili iyileştirildi. Yeni bir uygulama veya teknoloji yığını oluşturulmadı. Logo, mevcut ekran hedefleri, komutlar, API sözleşmeleri ve oturum kuralları korunarak sunum katmanı düzenlendi.

Bu çalışma **kaynak kod ve yerel Release derlemesi** seviyesindedir. Program Files altındaki kurulu Windows uygulamasına kopyalanmadı; yükleyici veya GitHub güncelleme yayını hazırlanıp yayınlanmadı. Bu rapor tüm ürün gereksinimlerinin veya bütün canlı uçtan uca senaryoların tamamlandığı anlamına gelmez.

Çalışma ağacında bu görevden önce bulunan güvenlik, backend, veritabanı ve dağıtım değişiklikleri korunmuştur; bu tasarım çalışmasının çıktısı olarak sunulmamaktadır. Tasarım için üretim kayıtlarına örnek veri eklenmedi, mevcut kayıtlar silinmedi. Sahte belediye istatistikleri, hava durumu, eczane veya resmî fotoğraf üretilmedi.

## 1. Merkezi tasarım sistemi

### Kaynaklar

- Mobil: `mobile_app/premium.css`, `mobile_app/premium.js`.
- Windows: `admin_desktop/Themes/Primitives.xaml`, `Themes/DesignSystem.xaml`, `Services/ThemeService.cs`.
- Tekrar kullanılabilir Windows kontrolleri: `Controls/AdaptiveGrid.cs`, `StatusBadge.cs`, `LoadingSkeleton.cs`, `Presentation.cs`.
- Mobil tema dosyaları mevcut kabuktan sonra yüklenir. Mevcut navigasyon ve işlem fonksiyonları yeniden kullanılmaktadır. İleride eski inline stilleri azaltmak için kademeli sadeleştirme yapılabilir; tüm eski stiller bu aşamada taşınmadı.

### Renkler

| Kullanım | Mobil açık | Windows açık | Koyu tema yaklaşımı |
| --- | --- | --- | --- |
| Marka / ana işlem | `#1559B8`, lacivert `#0B2545` | `#0F3D91`, ikincil `#1976D2` | Mobil `#91BDFF`, Windows `#60A5FA`; koyu buton yazısı |
| Turkuaz vurgu | `#08777E` | `#08777E` | Mobil `#76D9D2`, Windows `#22D3EE` |
| Arka plan | `#F5F7FB` | `#F5F7FA` | Mobil `#0B1422`, Windows `#0B1220` |
| Kart yüzeyi | `#FFFFFF` | `#FFFFFF` | Mobil `#121F30`, Windows `#111827` |
| Yükseltilmiş yüzey | `#EDF2F8` | `#EEF4FB` | Mobil `#1A2B40`, Windows `#172033` |
| Ana yazı | `#172B42` | `#1F2937` | Mobil `#EDF3FC`, Windows `#F8FAFC` |
| İkincil yazı | `#52647A` | `#526174` | Mobil `#AFBED2`, Windows `#CBD5E1` |
| Başarı / uyarı / hata | `#24734B` / `#945019` / `#B42336` | Aynı semantik değerler | Ayrı koyu yüzeyler üzerinde açık, okunabilir durum renkleri |
| Altın vurgu | `#85631C` | `#85631C` | Mobil `#E6C37D`, Windows `#E2B86E` |

Koyu tema renk tersine çevirme filtresi değildir. Kart, input, seçili satır, kenarlık, durum etiketi ve buton yazıları ayrı kaynaklara bağlıdır. Mobilde 22, Windows'ta 18 seçilmiş yazı/yüzey çifti için en az 4.5:1 kontrast kontrolü uygulanır. Bu kontroller tüm ekranlar için WCAG uygunluk sertifikası değildir.

### Tipografi ve ölçüler

- Mobil: Inter, Segoe UI ve sistem sans-serif yedekleri; temel metin 14 px, sayfa başlığı 21 px, karşılama 26 px, bölüm başlığı 16 px. Yardımcı kısa metinler 10–13 px aralığında; daha büyük yazı tercihi için eski bazı sabit boyutların ayrıca ele alınması gerekir.
- Windows: Segoe UI Variable Text / Segoe UI; temel metin 13, sayfa başlığı 28/36, bölüm başlığı 18, açıklama 13, yardımcı metin 12/18. WPF ölçüleri cihazdan bağımsız birimlerdir.
- 4/8/12/16/24 temelli aralıklar; Windows sayfa kenarı 28/24, kart içi 20. Veri yoğunluğu için kontrollü istisnalar vardır.
- Mobil ana buton/input 46 px, ikon butonları 44 px; Windows buton/input 42, tablo satırı 54, başlık satırı 46.
- Windows kart köşesi 12; mobil kart 12–16, ana karşılama alanı 20. Aşırı gölgeler azaltıldı.
- Mobilde mevcut ortak SVG ikon seti; Windows'ta Segoe Fluent Icons / MDL2 yedeği kullanılır. Derin eski mobil ekranlardaki tüm emoji ve ikon istisnalarının temizliği bitmiş değildir.

## 2. Geliştirilen ekranlar

| Alan | Yapılan değişiklik | Doğrulama kapsamı |
| --- | --- | --- |
| Mobil ana sayfa | Logo, karşılama, talep oluşturma, başvuru takibi, hizmet kısayolları, duyuru/etkinlik alanları, gerçek boş/yüklenme/hata durumları | Tarayıcı ve DOM testleri |
| Mobil hizmetler | İkonlu hizmet kartları, Türkçe duyarlı arama, sonuç yok durumu; resmî belediye alanı korundu | Arama, klavye ve navigasyon kontrolü |
| Mobil içerik listesi / detayı | Okunabilir makale düzeni, kategori/tarih, paylaşma/favori, güvenli kapak ve galeri, kaynak bağlantısı | DOM, güvenli URL ve HTML kaçış testleri |
| Mobil giriş / profil / bildirim | Ortak form/kart stili, misafir hizmet keşfi, bildirim boş durumu, okunmuş/okunmamış ayrımı, erişilebilir kontroller | İzole gerçek API + DOM; misafir korumalı işlem kontrolü |
| Mobil talep / takip | Adım açıklaması, zorunlu alan geri bildirimi, mevcut gönderim ve konum akışının korunması, gerçek geçmişten zaman çizelgesi | İzole gerçek API + DOM testleri |
| Windows giriş / ana kabuk | İki kolonlu girişin korunup iyileştirilmesi, kurumsal tipografi, daha düzenli üst çubuk, profil bağlantısı, global hata alanı | Derleme; yeni kurulu sürümde canlı giriş kabul testi yapılmadı |
| Windows sidebar | Aktif gösterge, hover/focus, tooltip, rol filtreli menü, daraltılmış durumda üst üste binen ek düğmenin kaldırılması | XAML/komut incelemesi; tüm rol ve ekran boyutlarında canlı kabuk testi yapılmadı |
| Genel Bakış | Uyarlanan KPI ızgarası, role göre 6 hızlı erişim hedefi, gerçek yenileme zamanı, mevcut talep grafiği, kategori/mahalle tabloları, son talepler ve aktivite geçmişi | Açık/koyu çevrimdışı çizim; sahte yüzdeler eklenmedi |
| Talepler / talep detayı | Tablo, durum/öncelik etiketleri, 340 birimlik detay paneli, ortak alanlar ve yüklenme görünümü | Boş liste ve uzun başlıklı ayrıntı çizimleri; mevcut API komut testleri |
| Görevler | Ortak araç çubuğu, durum kartları ve uyarlanan Kanban düzeni | Açık/koyu çizim |
| Personel / vatandaş / müdürlük / mahalle-sokak | Ortak tablo, başlık, form, işlem alanı ve boş liste mesajları | Her alt görünüm ayrı çizildi; mevcut kayıt komutları test edildi |
| Duyuru / haber / etkinlik / içerik editörü | Ortak liste ve düzenleme paneli, okunabilir inputlar, kayıt/yayın durumları | Ayrı görünümler ve dolu editör çizimi |
| Bildirim / acil durum | Ortak form/önizleme düzeni, koyu tema metin düzeltmesi, semantik kırmızı vurgu | Açık/koyu çizim |
| Hayvan / tarım / turizm / eczane / anket | Uyarlanan hizmet kartları ve gerçekten görüntülenen listeye bağlı boş durum | Her modül ayrı çizildi; yeni özel iş akışı eklenmedi |
| Raporlar / işlem kayıtları / sistem ayarları / dosyalar | Düzenli veri yüzeyleri, tema bağlantıları, gizli tablolardan sızan boş durum katmanlarının düzeltilmesi | Her görünüm ayrı çizildi; katman görünürlüğü regresyon kontrolü |
| Profil / yardım / resmî belediye bilgileri | Ortak yüzey, form, tipografi ve düğmeler; mevcut güvenlik komutları korundu | Ayrı açık/koyu çizimler |
| Harita | Sayfa başlığı, yüzey ve ortak stil iyileştirmesi; mevcut Google Maps/WebView2 bağlantısı korundu | Koordinat/URL sözleşme testi; canlı harita çizimi bu turda doğrulanmadı |

Windows ekranları 26 ayrı görünüm olarak test aracında kayıtlıdır. Harita ve oturum açılmış ana pencere bu 26 çevrimdışı görünüm testine dahil değildir. Ortak stil iyileştirmesi, her modülün bütün işlevlerinin yeniden geliştirildiği anlamına gelmez.

## 3. Ortak bileşenler ve etkileşim durumları

- **Butonlar:** normal, hover, pressed, klavye odağı, disabled; WPF asenkron komutlarında `IsRunning` yüklenme göstergesi.
- **Formlar:** merkezi TextBox/PasswordBox şablonu, caret/selection renkleri, focus ve hata görünümü. Dolu metinleri kesen çift iç boşluk kaldırıldı. ComboBox, DatePicker, CheckBox ve tooltip tema kaynaklarına bağlandı.
- **Tablolar:** satır hover/seçim, okunabilir başlık, yatay taşma, sanallaştırma, metinli durum etiketleri, boş durum katmanı. Sistem ayarlarındaki mevcut inline düzenleme kapatılmadı.
- **StatusBadge:** renk + metin; Türkçe `İşlemde` eşleşmesi düzeltildi. Tema değişiminde dinamik kaynak kullanır.
- **AdaptiveGrid:** genişliğe göre sütun sayısı; KPI, hızlı erişim ve Kanban kartlarında kullanılır.
- **LoadingSkeleton:** gerçek yüklenme komutuna bağlı Windows iskeleti; mobil içerik yüklenme iskeleti. Her modül için ayrı skeleton tamamlanmış değildir.
- **Empty/Error:** boş liste ve bağlantı hatası birbirinden ayrılır. Windows'ta global hata bandı; mobilde yeniden deneme. Gizli tablonun boş durum mesajı diğer sayfalara taşınmaz.
- **Mobil klavye erişimi:** eski tıklanabilir kartlara Enter/Space desteği, formlarda etiket bağlantısı, ikon adları, aktif navigasyon bilgisi, toast canlı bölgesi.
- **Mobil dialog:** açılış odağı, iptalde önceki odağa dönüş, dışarı tıklama; dar yükseklikte kaydırılabilir form. Tema değişiminden sonra odak tema düğmesinde korunur.
- **Hareket:** mobilde kısa 160 ms geçişler ve `prefers-reduced-motion`; Windows sayfa/skeleton hareketi sistem animasyon tercihine uyar. Bütün yerel popup ve onay pencerelerinin animasyonları yeniden yazılmadı.

## 4. Responsive davranış

- Mobil uygulama dar ekranlarda ekranı kaplar; `100dvh`, güvenli alan ve yeniden boyutlanan içerik davranışı kullanılır. Masaüstü tarayıcı önizlemesinde en fazla 440 px uygulama kabuğu korunur.
- 360 px altındaki hızlı işlem ızgarası 3 sütuna iner; normal telefonda 4 sütundur. Uzun metinler sarılır; duyurular kontrollü yatay listelerdir.
- Tarayıcıda 320×740 ve 430×932 görünüm kontrollerinde yatay sayfa taşması görülmedi. 390×500 görünümde şifre kurtarma dialogu ve odak dönüşü kontrol edildi. Bu, gerçek telefon yazılım klavyesi testi yerine geçmez.
- Windows mevcut 1440×900 başlangıç boyutu ve 1180×720 minimumu korunur. Tablo gerektiğinde yatay, sayfa/form dikey kaydırılır; KPI/kart ızgaraları genişliğe uyarlanır.
- Windows otomatik çizimleri **920 / 1100 / 1340 / 1660 içerik genişliği × 740 yükseklik** kullanır. Bunlar tam pencere ölçüleri değildir. 1366×768, 1440×900, 1600×900, 1920×1080 fiziksel pencereler ve farklı DPI değerleri ayrıca canlı kabul testine alınmalıdır.

## 5. Testler ve kanıtlar

| Kontrol | Sonuç |
| --- | --- |
| `node verification/check-source.mjs` | 71 JavaScript/inline script sözdizimi kontrolü geçti |
| `node verification/check-design.mjs` | 22 semantik mobil kontrast çifti, focus/reduced-motion ve service worker varlık kaydı geçti |
| `dotnet build admin_desktop/AkilliBayatAdmin.csproj -c Release --no-restore` | Başarılı; 0 hata. Mevcut güncelleme sertifika API'si için SYSLIB0057 uyarısı geçici WPF ve ana derlemede raporlanır |
| `node --test --test-concurrency=1` (`backend` içinde) | 89 test geçti; mobil UI senaryoları dahil |
| Mobil UI / gerçek API senaryoları | 11 test: kayıt/giriş, tema, XSS, talep doğrulama/konum, başarısız gönderim, gerçek takip numarası, hata/boş durum, çıkış temizliği, Türkçe arama/klavye, yüklenme durumları, görsel URL güvenliği |
| `npm run test:desktop` (`backend` içinde) | Mevcut masaüstü komut/API sözleşme kontrolleri geçti: personel, vatandaş, müdürlük, muhtar, içerik filtresi ve harita URL'leri |
| `verification/DesignReview` | 26 görünüm × 2 tema × 4 genişlik = 208 ölçme/çizim kontrolü; 52 PNG. Tema metni, durum rozeti, gizli tablo boş katmanı ve seçilmiş kontrast çiftleri kontrol edilir |
| Tarayıcı kontrolü | Koyu ana sayfa, dar ekran, hizmet arama/boş durum, kart klavye gezintisi, misafir talep koruması, kısa dialog ve odak dönüşü |

İlk paralel tam test koşusunda `legacy-session-upgrade.test.js` dosyası düzeyinde geçici bir başarısızlık görüldü. Aynı dosya tek başına 4/4, tam testler seri çalıştırıldığında 89/89 geçti. Paralel başarısızlığın nedeni kesinleştirilmedi; bu sonuç gizlenerek tüm çalışma biçimleri sorunsuz ilan edilmemelidir.

Test API kayıtları geçici MongoDB ortamındadır. Görsel testlerde yalnız bellekte tutulan, açıkça test olarak işaretlenmiş uzun başlık/editör değerleri kullanılır; üretim veritabanına yazılmaz. Nihai çizim aracı `App.xaml` başlangıcını çalıştırmadan yalnız kaynak sözlüklerini ve görünümleri yükler; görünmeyen bir sunum kaynağı üzerinde gerçek `Loaded`/görünürlük davranışını kontrol eder.

Görsel kanıtlar `verification/design-review/` altında yereldir ve Git'e dahil edilmez. Örnekler:

- `mobile-home-dark.jpg`: tarayıcıdan alınmış mobil koyu tema görünümü.
- `dashboard-light.png`, `dashboard-dark.png`: çevrimdışı yönetim özeti çizimi.
- `request-detail-dark.png`, `content-editor-light.png`: dolu detay/form düzeni.
- `audit-dark.png`, `settings-light.png`, `files-dark.png`: boş katman regresyonu sonrası görünümler.

Mobil görsel önizleme yalnız statik kabuk sunucusuyla açıldı; gerçek API bulunmadığında hata durumu gösterildi. Bu ekran görüntüsü canlı veri bağlantısının çalıştığı iddiası değildir.

### Yeniden çalıştırma

Proje kökünde:

```powershell
node verification/check-source.mjs
node verification/check-design.mjs
dotnet build admin_desktop/AkilliBayatAdmin.csproj -c Release --no-restore
dotnet run --project verification/DesignReview/DesignReview.csproj -c Release -- verification/design-review
```

`backend` klasöründe:

```powershell
node --test --test-concurrency=1
npm run test:desktop
```

## 6. Kalan eksikler ve kabul sınırı

1. **Dağıtım:** kurulu Windows uygulamasının yeni derlemeyle güncellenmesi ve oturum korunarak yeniden açılması bu çalışmada yapılmadı. Yeni sürüm numarası, imzalı paket ve GitHub release ayrıca hazırlanmalıdır.
2. **Canlı kabul testi:** gerçek hesaplarla bütün rollerin menüleri, oturum yenileme/beni hatırla, MFA, profil güncelleme, her modülün oluştur/düzenle/sil akışları ve Google Maps pencere davranışı yeni arayüz üzerinde uçtan uca doğrulanmalıdır. Mevcut backend testleri bunların tamamı yerine geçmez.
3. **Veri tabloları:** tüm modüllerde ortak sunucu sayfalaması, toplu seçim/işlem, ileri filtre paneli ve kapsamlı satır işlem menüsü tamamlanmadı. Mevcut arama/filtre/komutlar korundu.
4. **Özel yönetim ekranları:** yeni yetki matrisi/rol kartları, ayrı başkan-müdür-personel-muhtar analiz ekranları bu turda oluşturulmadı. Mevcut rol görünürlüğü kullanılır.
5. **İçerik ve hizmet editörleri:** bütün modüllerde görsel dosya sürükleme, canlı önizleme, özel etkinlik takvimi veya anket sonuç tasarımının tamamlandığı iddia edilmez. Mevcut ortak editör iyileştirildi.
6. **Grafik/harita/rapor:** gelişmiş tarih aralığı karşılaştırmaları, donut grafik, marker clustering, heatmap, mahalle sınırı editörü ve tam PDF/yazdır önizlemesi eklenmedi. Sunucunun sağlamadığı karşılaştırma yüzdeleri uydurulmadı.
7. **Etkileşim sistemi:** yerel Windows MessageBox/dosya seçici ve takvim popup'ları bütünüyle özel bileşenlere dönüştürülmedi; tüm alanlarda başarı göstergesi ve modül bazlı skeleton henüz yok.
8. **Erişilebilirlik:** gerçek Android/iOS, yazılım klavyesi, büyük yazı, Narrator/screen reader, yüksek kontrast ve %125/%150/%200 DPI kabul testleri gerekiyor. Derin mobil ekranlarda eski sabit font/emoji kullanımları kalabilir.
9. **PWA güncellemesi:** yeni tasarım dosyaları service worker kabuğuna eklendi; eski kurulu PWA'dan yeni cache sürümüne geçiş ve tamamen çevrimdışı açılış farklı cihazlarda ayrıca doğrulanmalıdır.
10. **Gerçek veri gerektiren alanlar:** tüm istatistikler, kayıtlar, duyuru/etkinlik/görseller, bildirim teslimatı ve kullanıcı işlemleri mevcut API ve yetkilere bağlıdır. SMS/e-posta/push sağlayıcısı yapılandırılmadığında tasarım katmanı bunları başarılı olmuş gibi göstermez.

Sonraki güvenli adım: yeni derlemeyi canlı veriye yazmadan giriş/kabuk ve tema kabul testinden geçirmek; ardından yetkili, geri dönüşü hazırlanmış bir güncelleme paketiyle kurulu sürüme dağıtmak.
