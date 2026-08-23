# Akıllı Bayat Admin — UI/UX Uygulama Raporu

## Oluşturulan ekranlar

- İki kolonlu kurumsal giriş, şifre göster/gizle ve beni hatırla
- Daraltılabilir sidebar, top bar, global arama, hızlı işlem ve tema denetimi
- Veri odaklı Dashboard; KPI, trend, kategori, mahalle, harita, son talepler ve aktiviteler
- Talepler tablosu, filtreler, dışa aktarma araçları ve ayrıntılı talep ekranı
- Harita; marker, filtre paneli ve sağ bilgi drawer'ı
- Görevler; Kanban ve tablo görünümü
- Müdürlük, personel ve KVKK uyumlu vatandaş ekranları
- Duyuru, haber ve etkinlik içerik yönetimi
- Bildirim ve acil durum merkezi
- Sokak hayvanları, tarım, turizm, nöbetçi eczane, anket ve dosya modülleri
- Raporlar, audit log, sistem ayarları, profil, şifre, yardım ve uygulama içi güncelleme

## Tasarım sistemi

- Renkler: `#0F3D91`, `#1976D2`, `#00ACC1`, `#2E7D32`, `#C59A52`
- Açık arka plan: `#F5F7FA`; yüzey: `#FFFFFF`; koyu arka plan: `#0B1220`
- Tipografi: Segoe UI Variable Text / Segoe UI
- 8 px tabanlı aralık sistemi; 6/8/10/12/16 px köşe yapısı
- Ortak kart, buton, form, ComboBox, navigasyon, chip ve DataGrid stilleri
- Tutarlı Segoe Fluent outline ikonları; emoji kullanılmadı

## Dark mode ve responsive davranış

- Açık/koyu tema için yüzey, sınır, hover, tablo, grafik ve durum renkleri ayrı tanımlandı.
- Tema seçimi yerel olarak korunur.
- Sidebar 260 px ile 78 px arasında daralır.
- Ana içerik kaydırılabilir; minimum pencere 1180x720 olup 1366x768–1920x1080 aralığına uyumludur.

## Backend bağlantısı gerektiren alanlar

Bu sürümde şartname gereği yeni backend/API geliştirilmedi. Dashboard grafikleri, harita katmanı, görevler, içerikler, bildirim gönderimi, acil durum, hizmet modülleri, rapor dışa aktarma ve audit kayıtları düzenli demo veriler kullanır. Bileşen koleksiyonları ve komutları gerçek servislere bağlanabilecek şekilde ayrılmıştır. Mevcut oturum, profil, tema ve güncelleme altyapısı korunmuştur.
