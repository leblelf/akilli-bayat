# Bilinen eksikler ve canlıya geçiş engelleri — 2.6.0 (tarihsel arşiv; güncel kabul raporu değildir)

7 Kasım 2026. Bu liste teslimin ayrılmaz parçasıdır; bütün eski talepler tamamlandı veya ürün üretime hazırdır denilmemelidir.

| Öncelik | Durum | Gereken |
| --- | --- | --- |
| Engelleyici | Merkezi HTTPS sunucu adresi yok | Kurumsal hosting, TLS, MongoDB auth/TLS, servis hesabı ve ağ kuralları kurulmalı. Sunucusuz gerçek giriş/CRUD çalışmaz. |
| Engelleyici | Kurulum imzasız; imzalı GitHub güncellemesi yok | Kurumun kod imzalama sertifikası, yayıncı pini, imzalı sürüm ve gerçek update/rollback kabulü. Güvenlik kontrolleri devre dışı bırakılmamalı. |
| Engelleyici | Gerçek DB+dosya yedek/geri yükleme ve temiz Windows kabulü yapılmadı | Kurumun ayrı test ortamında kurulum, güncelleme, geri dönüş, erişim, yük ve cihaz testleri. |
| Yüksek | İstenen genişletilmiş rol modeli tamamlanmadı | Başkan yardımcısı mevcut modelde global kapsamlıdır; sorumlu müdürlük listesi yok. Danışma/salt-okunur ayrı rolleri ve dinamik izin yönetimi yok. Rol matrisi kurumca onaylanmadan bu yetkiler dağıtılmamalı. |
| Yüksek | Genişletilmiş üretim iş akışları eksik | Kritik işlemde yeniden doğrulama, bağımsız gelen/giden evrak kayıt sistemi, çok kademeli onay ve kapsamlı onay-ret akışı tamamlanmadı. |
| Yüksek | Önceki dağıtımlara ait sırların tüm geçmiş taraması/rotasyonu doğrulanmadı | Eski Git/release ve paketler bağımsız incelenmeli; gerekli anahtar ve parola rotasyonu operatör tarafından planlanmalı. |
| Orta | SMTP/AV/push/SMS gerçek ortam kabulü yok | E-posta kurtarma ve dosya taraması için sağlayıcı kurulmalı. Push/SMS teslim worker'ları ve e-posta/telefon doğrulaması tam değil. |
| Orta | Harita ve analitik kapsamı sınırlı | Google Maps görünümü ve konum bağlantıları var; kümeleme, ısı haritası ve alan/poligon yönetimi yok. |
| Orta | Bazı modüller ortak içerik editörüdür | Etkinlik takvimi/kontenjan, ayrıntılı anket editörü/karşılaştırma, hayvan/tarım/turizm özel formları ve canlı fiyat/hava sağlayıcıları eksik. |
| Orta | Rapor/pagination kapsamı sınırlı | Gerçek özet ve CSV var; ileri PDF/yazdırma/özelleştirilmiş Excel, bütün listelerin çok sayfalı UX'i ve rol-özel paneller eksik. |
| Orta | Mobil istemci PWA | Native Android/iOS proje, APK/AAB/IPA, biyometri ve donanım güvenli kasa/mağaza yayını yok. |
| Orta | Operasyonel güvenlik tamamlanmadı | SIEM/WORM log, alarm, saklama ve olay müdahalesi planı, AV/CDR ve eşzamanlı depolama kotası geliştirilmeli. |
| Kabul | Fiziksel cihaz, yüksek DPI, ekran okuyucu ve bağımsız güvenlik/KVKK kabulü yok | Otomatik testler bu onayların yerine geçmez. |
| Düşük | `SYSLIB0057` derleme uyarısı | Güncelleyicinin mevcut Authenticode sertifikasını okuyan API'si eski kullanım uyarısı verir. İmza doğrulaması kapatılmadı; imzalı fixture'larla ayrı modernizasyon gerekir. |

Bu teslim kapsamında kaynak taraması ve paket dosya filtresi kullanılır; bunlar tarihsel sır taraması veya tam bağımsız sızma testi değildir. Paketteki önizleme sayıları gerçek vatandaş verisi değildir.
