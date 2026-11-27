# Akıllı Bayat — görsel referans uyarlaması

6 Kasım 2026. Referans: kullanıcının `C:\Users\ghost\Desktop\aaa.jpg` dosyası.

## Kapsam ve teslim durumu

Mevcut WPF Windows yönetim uygulamasına uygulandı. Marka, Türkçe metinler, yetkiye göre menüler, mevcut ekran komutları ve API veri bağları korundu. Bu turda backend, veritabanı, oturum kuralları veya mobil uygulama değiştirilmedi. Üretim kayıtlarına örnek veri eklenmedi veya kayıt silinmedi.

Bu çıktı **kaynak kod ve yerel Release derlemesidir**. Program Files altındaki kurulu 2.5.2 uygulaması bu tasarım turunda değiştirilmedi. Yeni yükleyici/GitHub sürümü yayımlanmadı. Önceki üretime hazırlık ve güvenlik taleplerinin tamamlandığı anlamına gelmez.

## Tasarım

- Referansa benzer koyu mavi-gri sol menü, beyaz üst çubuk, soğuk açık zemin, daha düz beyaz kartlar.
- Sol menü 236 px; daraltılmış görünüm 78 px. Üst çubuk 64 px. Aktif menüye açık mavi metin ve sol işaret eklendi; eski nesne-türlü `Tag` tetikleyicisi yerine gerçek `IsActive` veri tetikleyicisi kullanıldı.
- Merkezi kart köşesi 4 px, iç boşluk 18 px, sayfa boşluğu 24/20/24/28 px. Başlık 24 px, bölüm başlığı 15 px, gövde 13 px. Yazı ailesi Segoe UI Variable Text / Segoe UI.
- Dashboard: kompakt altı KPI, simgeli hızlı erişim, mavi alan grafiği, pastel halka grafik ve sayısal kategori açıklamaları, ortalama çözüm/kritik talep kartları, son başvurular tablosu, mahalle özeti ve işlem geçmişi.
- Grafikler mevcut veri koleksiyonlarına bağlıdır. Yeni veri geldiğinde ve koleksiyon boşaldığında yenilenir. Veri yokken sahte grafik gösterilmez. Tek verili ve tek kategorili durumlar ayrıca ele alındı.
- Halka grafiğinde renklerin yanında kategori adı ve adet gösterilir. Talep grafiğinde günlük değerler tablosu açılabilir. Referanstaki satış ve gelir metrikleri uygulamaya taşınmadı.
- Kaydırma çubuklarının önceki sessiz/otomatik gizlenen davranışı korundu.

## Merkezi renkler

| Öğe | Açık | Koyu |
| --- | --- | --- |
| Zemin | `#ECF2F6` | `#111D27` |
| Sol menü | `#293E4C` | `#172935` |
| Kart / üst çubuk | `#FFFFFF` | `#1B2B38` |
| İkincil yüzey | `#F4F7FA` | `#233746` |
| Ana yazı | `#243746` | `#EFF5F9` |
| İkincil yazı | `#526575` | `#CBD5E1` |
| Ana işlem | `#086BB5` | `#60A5FA` |
| Menü aktif vurgu | `#9BD7FF` | `#9BD7FF` |

Grafik paleti: mavi `#79B9E7`, mint `#8CDAC1`, sarı `#F2D784`, lavanta `#B4ADE5`, turkuaz `#73C9D1`, pembe `#E6A6B4`, gri-mavi `#A8BBC9`.

Menünün metin, aktif/üzerine gelme, ayırıcı ve çıkış renkleri içerikten ayrıdır. Böylece açık tema renkleri koyu menüde kaybolmaz. Mevcut kullanıcının tema tercihi korunur; yalnız tercihi olmayan yeni kurulumlarda açık tema seçilir.

## Yeniden kullanılabilir parçalar

- `Views/AdminShell.xaml`: yan menü, üst çubuk, hata alanı ve mevcut sayfaları barındıran sunum kabuğu. Oturum başlatma `MainWindow` içinde kaldı.
- `Controls/DashboardCharts.cs`: `RequestTrendChart`, `CategoryDonutChart`, koleksiyon değişikliklerini zayıf olay aboneliğiyle izleyen ortak `DashboardChart`.
- `Themes/Primitives.xaml`, `Themes/DesignSystem.xaml`, `Services/ThemeService.cs`: merkezi ölçüler, kart/tablo/menü stilleri ve temalar.
- Mevcut `AdaptiveGrid`, `StatusBadge`, boş durum ve yükleme bileşenleri yeniden kullanıldı.

## Doğrulama

Çevrimdışı WPF testleri:

- 26 ekran × 4 içerik genişliği × 2 tema = **208** sayfa yerleşimi.
- 1180×720, 1366×768, 1440×900, 1600×900, 1920×1080; iki tema ve açık/dar menü = **20** tam kabuk yerleşimi.
- Logo yüklenmesi, aktif menü rengi, gezinme komut bağları ve pencere dışına taşan düğme kontrolü.
- 15 metin/yüzey çifti × 2 tema: en az 4,5:1 kontrast. Bu seçilmiş renk denetimi tam erişilebilirlik sertifikası değildir.
- Grafiklerin koleksiyon ekleme/temizleme, tek kategori halka boşluğu, tek günlük veri ve sıfır/maksimum ölçek durumları.
- İki temada sayfa, tablo, liste ve çok satırlı alanda kaydırma; tekerlek, sayfa komutu, sürükleme, yatay kaydırma ve 900 ms gizlenme.
- Release derlemesi başarılı. Önceden bulunan `SYSLIB0057` sertifika API uyarısı bu tasarım görevi kapsamında değiştirilmedi.

Test programı her çalıştırmada benzersiz `.invalid` API adresi kullanarak kurulu uygulamanın oturum dosyasını yüklemez. Gerçek giriş yapılmaz, API komutları çalıştırılmaz. Tam kabuk görsellerindeki sayılar yalnız test belleğindedir ve görseller açıkça test olarak işaretlenmiştir.

Çalıştırma:

```powershell
dotnet run --project verification/DesignReview/DesignReview.csproj -c Release -- verification/design-review
# Yalnız tam pencere referans görüntüleri:
dotnet run --project verification/DesignReview/DesignReview.csproj -c Release -- verification/design-review --reference-only
```

Önizlemeler `verification/design-review/reference-shell-*.png` altında. Bunlar canlı kurulu uygulamanın ekran görüntüleri değil, gerçek WPF bileşenlerinden çevrimdışı üretilmiş görsellerdir. Canlı oturum, harita bağlantısı, bütün kayıt işlemleri, yüksek DPI ve ekran okuyucu senaryoları bu turda uçtan uca test edilmedi.
