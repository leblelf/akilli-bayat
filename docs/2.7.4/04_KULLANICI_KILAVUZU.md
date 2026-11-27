# Kullanıcı kılavuzu

Girişte Beni Hatırla, bu API ortamına özel oturumu saklar. Kullanıcı çıkış yapabilir; sunucunun süre, iptal ve güvenlik politikaları yine geçerlidir. Tema değişikliği bildirimi yaklaşık 2 saniyede kaybolur.

## Genel arama ve gelişmiş filtreler

Üst çubukta kayıt numarası, başlık, açıklama, adres veya talebi açan vatandaşın adını yazıp **Enter** tuşuna ya da **Ara** düğmesine basın. Genel Arama ekranı vatandaş talepleri ile başvuru, gelen/giden evrak, görev, hayvan, veteriner, tarım ve turizm işlem kayıtlarını birlikte arar. Bu ekran tüm vatandaş/personel hesaplarında veya yayımlanan haber metinlerinde arama yapmaz; uygun sayfa adları ayrıca geçiş düğmesi olarak sunulur.

Kayıt türü, durum, öncelik, müdürlük, görevlendirme (bana atanan / atanmamış / atanmış), mahalle ve kayıt tarihi filtreleri birlikte kullanılabilir. Bitiş tarihi seçilen günün tamamını kapsar. En yeni, en eski veya başlığa göre sıralayın; sayfa başına 10, 20 veya 50 kayıt seçin. Değişikliklerden sonra **Ara / Filtrele** düğmesine basın. **Filtreleri Temizle** kelimeyi korur ve ilk sayfaya döner. Metni de silerseniz erişebildiğiniz tüm işlem kayıtları gösterilir.

**Görüntüle**, satıra çift tıklama veya seçili satırda Enter ilgili kayıt detayını açar. Sol menüde **Genel Arama** ile sonuçlara geri dönebilirsiniz. Türkçe karakterler için ASCII alternatifleri de tanınır; örneğin “ışık” ve “isik”. Filtreler hiçbir zaman müdürlük/mahalle/personel yetkisini genişletmez. Arama sonuçları ve filtreler çıkışta temizlenir.

## Evrak ve işler
Sol menüde aynı hizmetin ekranları tek merkezde toplandı. Merkeze girdikten sonra üstteki sekmelerden istediğiniz işleme geçin. Yetkiniz olmayan sekmeler gösterilmez.

| Merkez | Sekmeler |
| --- | --- |
| Talep ve Başvurular | Vatandaş Talepleri, Danışma Başvuruları |
| Harita Merkezi | Saha Haritası, Adres Haritası |
| Görev Merkezi | Talebe Bağlı Görevler, İş Görevleri |
| Bildirim Merkezi | Gelen Kutum, Bildirim Gönder |
| Evrak Merkezi | Gelen Evrak, Giden Evrak |
| Hayvan Hizmetleri | Hayvan Kayıtları, Veteriner İşlemleri, Vatandaş Yayınları |
| Tarım | Hizmet Kayıtları, Vatandaş Yayınları |
| Turizm | Hizmet Kayıtları, Vatandaş Yayınları |

İşlem kayıtları ile vatandaş mobil uygulamasında yayımlanan içerikler farklı amaçlıdır; aynı merkezde ayrı sekmeler olarak korunur. Yeni Kayıt düğmesi seçili bölüme özgü alanları açar. Taslak/reddedilmiş kayıt düzenlenebilir. Liste sunucuda aranır, sıralanır ve sayfalanır. Sağ panel açıklamayı, durumunu, eklerini ve geçmişini gösterir. Hiçbir kayıt silinmemiştir.

Görevlendir: müdürlük ve o müdürlüğün personelini seçin. İşi Başlat yalnız atanmış personele açıktır. Onaya Gönder ile onaycı sırasını seçin. Sıradaki onaycı Onayla/Reddet işlemi yapar; güncel parola gerekir. Ret gerekçesi zorunludur. Son onay tamamlandı durumuna geçirir. Eski revizyonla değişiklik yapılırsa listeyi yenileyin.

JPG, PNG ve PDF eklenebilir. Tarama bekleyen dosyayı indirme engellenir; bu hata değil güvenlik kuralıdır. Kapalı/onaydaki kaydın eklerini değiştiremezsiniz. Yetkili sistem yöneticisi kayıt arşivleyebilir.

## Saha haritası
Harita Merkezi içindeki Saha Haritası sekmesinde durum, kategori, mahalle ve kritik filtresi; küme/işaretçi/yoğunluk görünümleri vardır. İşaretçi talep detayına götürür. Sistem yöneticisi çalışma alanı çizebilir ve arşivleyebilir. Bu çizimler resmî mahalle sınırı değildir. Adres Haritası sekmesinde Google Maps mahalle/sokak araması kullanılabilir.

Alan kenarları kesişemez, üst üste binemez veya kendisine değemez. Tekrarlanan köşe, açık çizgi ve sıfır alan reddedilir. Hata mesajına göre alanı yeniden çizin. Haritadan çıkışta önceki işaretçiler temizlenir.

## Bildirimlerim
Üstteki zil veya Bildirim Merkezi > Gelen Kutum kişisel kutunuzu açar. Yenile ile güncel kayıtları alın; Yalnız okunmamışlar filtresi ve Önceki/Sonraki düğmeleri kullanılabilir. Okundu İşaretle yalnız kendi kaydınızı, Bu sayfayı okundu işaretle yalnız görünen sayfadaki okunmamışları işler. Okunma bilgisi başka oturumda da korunur. İlgili Kayda Git erişim hakkınız devam ediyorsa işi/talebi açar.

Zil sayısı girişte ve kutu yenilendiğinde güncellenir; gerçek zamanlı push değildir. Planlanmış mesaj zamanı geldiğinde kutu yenilemesinde görünür. SMS/e-posta/dış push teslimatına ilişkin başarı iddiası yoktur. Bildirim Gönder sekmesi yetkili kullanıcıların gönderim hazırladığı bölümdür.

## Başkan yardımcısının müdürlükleri
Sistem yöneticisi Personeller ekranında Başkan Yardımcısı rolünü seçince Sorumlu müdürlükler açılır. En az bir etkin birim işaretleyin; birden fazla seçebilirsiniz. Kaydedilen seçimler tekrar açıldığında korunur. Yetki değişikliği ilgili kişinin mevcut oturumlarını sonlandırır; yeniden giriş gerekir.
