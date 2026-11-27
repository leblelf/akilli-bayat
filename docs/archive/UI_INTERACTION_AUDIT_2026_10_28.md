# UI etkileşim denetimi — TARİHSEL KAYIT, güncel kabul değildir

28 Ekim 2026. WPF mevcut tasarım sistemi/yerleşimi korundu; PWA mevcut marka ve kart yapısı korundu. Bu belge tüm masaüstü çözünürlüklerinde görsel kabul testi yapıldığı anlamına gelmez.

Durumlar: **U** kaynakta uygulanmış, **T** otomatik test edilmiş, **K** kısmi/manuel kabul gerekli, **E** eksik. API testini fiziksel cihaz/ekran testi olarak saymıyoruz.

| Ekran / öğe | Gerçek davranış | Durumlar / doğrulama |
|---|---|---|
| WPF giriş, beni hatırla | HTTPS API, DPAPI token, refresh, hata ve MFA challenge; kayıt butonu yok | U: disabled/hata; T: auth API. K: fiziksel login klavye/DPI |
| WPF profil/güvenlik | Profil/parola, TOTP kur/onayla/kapat, recovery kodu, cihaz iptali/tümünden çıkış | U; T: API token politikası. Kurtarma kodları hassas; bir kez güvenli saklanmalı |
| Sidebar/top bar/tema | Navigasyon, daraltma, aktif sayfa, tema, rol kapsamı | U; palette ve sistem popup fırçaları merkezi. K: tüm ekranların manuel kontrast/ekran okuyucu testi |
| Dashboard | Sunucudan alınan göstergeler, kategori/mahalle/trend ve gerçek son talepler; demo seri kaldırıldı | U; T: rol kapsamlı sayımlar. K: tarih aralığı, göstergelerden ayrıntı açma ve bazı üst çubuk kısayolları |
| Talepler/detay | Durum/başlık filtreleme; gerçek kayıt, atama, iç not/açık mesaj, durum, ekler | U; T: CRUD/RBAC API. Personel payload'ı yalnız izinli alanları gönderir; muhtar personel dizini hatasına takılmaz |
| Görevler | API görevleri, Kanban/tablo, yerel arama, karttan gerçek talep açma; sahte Yeni Görev toast'ı kaldırıldı | U; K: sürükle-bırak, ileri filtre ve ayrı bağımsız görev modeli yok |
| Personel/vatandaş | Ekle/detay/düzenle/sil ve arama; personelde maskeli geçici parola; boş iletişim destekli | T: WPF smoke + API. K: çok sayfalı sunucu listeleme UI'si ve ayrıntılı personel performansı |
| Müdürlük | API oluştur/düzenle/sil; seçiciyle ad/kod/aktif düzenle, onaylı sil | U; T: WPF seç-düzenle-kaydet. K: müdür atama ve performans ayrıntıları |
| Mahalle/sokak/harita | Kalıcı mahalle/sokak işlemleri, kaynak adres aktarımı ve Google Maps bağlantısı | T: import idempotency ve C# URL/koordinat. K: gerçek görsel map/DPI. E: clustering/heatmap/alan çizimi |
| Duyuru/haber/etkinlik | API CRUD, taslak/yayın, editör, tarih, kaynak, gerçek arama/durum filtresi ve Vazgeç | U; T: API yayın/hedef kitle. K: tam görsel upload editörü, takvim, kontenjan/kayıt akışı |
| Hayvan/tarım/turizm/eczane/anket | Ortak kalıcı ContentItem editörü ve liste/kart | K: tür bazlı ayrıntılı formlar, anket soru/sonuç paneli, canlı hava/fiyat sağlayıcısı tamamlanmadı |
| Bildirim/acil | API kuyruk/planlama, kritik açık onay, hedef yetkisi | T: API; K: hedef mahalle/kullanıcı UI seçicileri ve gerçek dış sağlayıcı teslim metriği |
| Raporlar | Gerçek özet ve dosyaya CSV; tarih aralığı, kapsam ve audit | U/T: API; E: özel PDF şablonu/yazdırma ve ileri rapor tasarımcısı |
| Audit | Gerçek kayıt ve yerel arama | U; K: gelişmiş sunucu filtre/pagination ve harici değiştirilemez log |
| Sistem ayarları | API'de kurum/iletişim/kategori, gerçek kaydet/yeniden yükle; tema cihazda | U/T: API; roller/secret/backup burada sahte kaydetme yapmaz |
| Yardım | Talep/rol/güncelleme rehberini gerçekten açar; harici destek gönderildi demez | U; dış ticket servisi yok |
| PWA giriş/kayıt/reset | Gerçek API, maskeli kayıt/reset formları, gerçek hata; biyometri yerine açık oturuma devam | T: DOM+API. E: native biyometri/güvenli kalıcı kasa, telefon/e-posta doğrulama |
| PWA ana ekran | Demo başvuru/hava/eczane/duyuru kaldırıldı; API içeriği ve gerçek tarih | T: DOM; dış hava/eczane verisi yoksa gerçekmiş gibi sunulmaz |
| PWA talep sihirbazı | Alan doğrulama, gerçek koordinat, dosya seçimi/yükleme, sunucu takip numarası; hata sonrası tekrar | T: DOM+API. Çevrimdışı kayıt 'alındı' sayılmaz; kişisel kuyruk otomatik gönderilmez |
| PWA takip/ekler | Gerçek geçmiş, iptal/değerlendirme API çağrıları, ek tarama bilgisi/indirme/kaldırma | U; T: API; K: dosya indirme/silmenin gerçek cihaz kabulü, sayfalama ve not ekleme formu |
| PWA bildirim/favori/tercih/profil | Okundu API'ye kaydolur; tercihler hata halinde geri alınır; favori API; profil ve parola gerçek | U/T: DOM ana akışları ve API. K: bütün alt akışların gerçek cihaz kabulü |
| PWA yardımcı | Yerel rehber; gerçek kayıt durumuna yönlendirir, uydurma talep/personel eylemi yok | U; harici yapay zekâ entegrasyonu değildir |

## Ortak durumlar ve erişilebilirlik

- WPF `Themes/DesignSystem.xaml` ve `ThemeService.cs`: merkezi yüzey/metin/kenarlık/durum fırçaları, input/button/table stilleri. Normal/hover/focus/disabled tasarımını her sayfada yeniden icat etmeyin.
- API yüklenmesi/boş/hata için mevcut ShowLoadingState/ShowEmptyState/ShowErrorState korunur; bütün modüllerde aynı kapsamda uygulanması henüz tam değil. Bazı listelerde yalnız toast/hata metni vardır.
- PWA butonlarda gönderim disabled, dialog etiket/focus/Escape, yükleme/hata/boş metinleri ve metin kaçışı eklendi. Her ikon için erişilebilir isim ve klavye semantiği henüz eksiksiz taranmadı.
- PWA token/başvuru/sohbet içeren eski cache/localStorage verileri yeni sürümde sürdürülmez; service worker yalnız kabuk dosyalarını cache eder.
- Yeni stil/işlevlerin tamamı piksel karşılaştırması, otomatik WCAG kontrast ölçümü, Windows ekran okuyucu veya Android/iOS gerçek cihaz testiyle doğrulanmadı.

## Öncelikli kalan UI işleri

1. WPF sunucu pagination ve gerçek tarih/global arama filtrelerini bütün listelere yaymak.
2. Müdürlük/anket/etkinlik/bildirim hedef formu gibi türe özel editörleri tamamlamak; genel içerik kaydını tam modül bitmiş saymamak.
3. Harita heatmap/clustering/alan seçimi ve dashboard drill-down; gerekirse harita sağlayıcısı/anahtar kararı.
4. 1366×768, 1440×900, 1600×900, 1920×1080 ve %125/%150 ölçeklemede açık/koyu manuel kabul.
