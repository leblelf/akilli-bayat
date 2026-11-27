# Yerel masaüstü güncellemesi 2.5.2

5 Kasım 2026 · Europe/Istanbul

Kullanıcının belirgin kaydırma çubuklarını kaldırma isteği mevcut WPF uygulamasına uygulandı ve kurulu sürüm 2.5.1'den 2.5.2'ye yükseltildi. GitHub yayını yapılmadı.

## Kaydırma davranışı

- Kalın sistem çubuğu, opak kanal ve ok düğmeleri yerine sayfa yüzeyiyle bütünleşen, normalde gizli bir gösterge kullanılır.
- Kenara fareyle gelindiğinde gösterge belirginleşir; tekerlek/klavye/çubuk sürükleme ile kaydırma sırasında daha hafif görünür. Hareket bittikten 900 ms sonra gizlenir; fare kenardaysa görünür kalır.
- Dikey ve yatay çubukta 10 birimlik etkileşim alanı korunur; görünen çizgi yaklaşık 4 birimdir. Görünürlük değişirken sayfa genişliği değişmez.
- Aynı stil ana sayfa, sol menü, tablolar, listeler, uzun form alanları ve WPF kaydırma denetimlerine uygulanır. Haritanın kendi web içeriğinin kaydırma çubuğu değiştirilmez.
- Native ScrollViewer şablonu, tekerlek/klavye işlemleri, DataGrid sanallaştırması ve sürükleme komutları yeniden yazılmadı. Yüksek kontrast modunda gösterge tamamen gizlenmez.
- Pencere/görünüm kapandığında zamanlayıcı durur ve olay aboneliği temizlenir; yeniden açıldığında tekrar bağlanır.

Kaynaklar: `admin_desktop/Themes/Scrollbars.xaml`, `Controls/ScrollActivity.cs`; merkezî kaynak sözlüğüne `Themes/DesignSystem.xaml` üzerinden bağlıdır.

## Doğrulama

- Release build/publish başarılı. Önceden mevcut SYSLIB0057 sertifika uyarısı devam eder.
- 26 görünüm × 2 tema × 4 içerik genişliği: 208 çevrimdışı yerleşim kontrolü geçti.
- `verification/DesignReview/ScrollReview.cs`, iki temada sayfa, DataGrid, ListBox ve çok satırlı TextBox için gerçek WPF olay/komutlarını çalıştırır. Tekerlek, page-down komutu, thumb sürükleme, yatay kaydırma, 900 ms sonra gizlenme ve unload temizliği geçti.
- Aktif/boşta çizimleri `verification/design-review/scroll-*-active.png` ve `scroll-*-idle.png` altında incelendi. `dashboard-dark.png` kalın sağ çubuk olmadan yeniden çizildi.
- Fiziksel dokunmatik yüzey veya her DPI düzeyi için test yapılmadı. Yerel WPF girdi davranışı korundu; bu otomatik testler fiziksel cihaz sertifikasyonu değildir.

## Kurulu uygulama

- Hedef aynı: `C:\Program Files\Akilli Bayat Yönetim\AkilliBayatAdmin.exe`.
- Sürüm: 2.5.2.0; Windows uygulama sürüm kaydı 2.5.2.
- Yerel paket: `C:\Users\ghost\AppData\Local\AkilliBayat\updates\2.5.2-20261105\desktop`.
- Değiştirilen dosyaların yedeği: aynı kökte `installed-backup`; dosya listesi/hash'leri `desktop-manifest.json`; sonuç `install-result.json`.
- 9 paket dosyası kopyalandı. Kurulu dosyaların SHA-256 değerleri paketle eşleşti.
- API/server, MongoDB, istemci ayarları, kullanıcı kayıtları ve kayıtlı oturum dosyaları güncelleme betiğinin kapsamı dışındadır. Bu güncelleme veritabanı taşıması veya oturum sıfırlama yapmaz.
- Kısayol yolu değişmedi. 2.5.1 yedeği üzerine yazılmadı; 2.5.2 için ayrı geri dönüş klasörü oluşturuldu.

Yerel güncelleyici `admin_desktop/install-desktop-ui-update.ps1`, sürüm ve paket klasörünü doğrular; uygulama çalışıyorsa durur, eski dosyaları hash kontrolüyle yedekler, yeni dosyaları doğrular ve hata halinde kopyalanan dosyaları geri alır. Yönetici izni kullanıcı tarafından verilir; izin penceresi otomatik onaylanmaz.
