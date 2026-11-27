# Adres seçimi ve anket sonuçları

Yönetici 2.7.5 / ortak mobil 1.2.0-demo · 17 Kasım 2026

## Kullanım

- Mobilde talep oluşturun. Bilgiler adımında **Mahalle**, ardından **Cadde / sokak** seçin; bina numarası/adres tarifini yazın. Liste yönetici veritabanındaki etkin mahalle ve sokaklardan gelir. Mahalle değişince sokak seçimi temizlenir. Listede olmayan adreste **Listede yok / elle yaz** seçeneğini kullanın.
- Yeni adres kayıtlarını yönetici uygulamasının adres/mahalle yönetiminden ekleyin. Mobil formdaki **Adres listesini yenile** güncel kayıtları alır. Bu sürüm Google Maps'ten yeni bir sokak kataloğu çekmez; mevcut yönetici kayıtlarını kullanır.
- Yönetici uygulamasında **Anketler → Sonuçlar ve Katılımcılar**. Katılımcı, mahalle, yanıt ve tarih tablosu ile seçeneklerin sayıları/yüzdeleri gösterilir. Katılımcı adına ve mahallenin tam adına göre filtreleyin. **Temizle** tüm yetkili yanıtları getirir. **Sonuçları Yenile** yeni oyları alır.
- Her sorunun paydası seçili filtrelerdeki geçerli yanıt sayısıdır. Örnek: 2/3 cevap = %66,67. Hatalı eski cevaplar sayıya katılmaz ve ayrıca belirtilir. Yuvarlama toplamda küçük fark oluşturabilir.
- Bu sürümdeki mevcut anketler tek seçimlidir. Anket birden çok tek-seçim sorusu içerebilir. Çoklu seçim, açık uçlu cevap, anonimlik seçenekleri ve bunların editörü sonraki geliştirme dilimindedir. Mevcut sonuçlar anonim anket olarak sunulmaz.
- Yanıt alan anketin soru/seçenekleri değiştirilemez. Başlık ve yayın bilgileri mevcut yetkilere göre yönetilir. Katılımcı cevaplarını silme/değiştirme eklenmedi; sonuçlar gerçek kayıtları yansıtır.

## Güncel dosyalar

Kurulu yönetici uygulaması güncellendi. Masaüstündeki **Akıllı Bayat Ortak Mobil** kısayolu güncel web istemcisini açar. Telefon için bu klasörün `01_Android` bölümündeki **1.2.0** APK'yı eski uygulamanın üzerine kurun. Aynı özel ağda bilgisayarın bağlantı ekranındaki adres kullanılmalıdır. Kurulu yönetici ve ortak mobil başlatıcı açık kalmalıdır.

Eski 1.0.0/1.1.0 APK ve 2.7.4 tam kurulum dosyaları geçmiş sürüm olarak korunmuştur; yeni özellikler bu bilgisayarda güncellenmiş kurulumda ve 1.2.0 mobil pakette bulunur. Kaynak ZIP önceki teknik teslimin üzerine uygulanacak kaynak ekidir; tek başına yeni bilgisayar kurulum paketi değildir.

Kurulu demo veritabanı ve uygulama dosyaları güncellemeden önce bilgisayarın özel `AppData/Local/AkilliBayat/Backups` klasörüne yedeklenir. Yedek, kullanıcı verisi/parolalar içerebileceği için paylaşılabilir sunum paketine eklenmez. Mevcut kayıtlar ve oturum depoları sıfırlanmaz.

## Testler ve sınırlar

128 backend testi; 13 ortak mobil tarayıcı kontrolü; 19 çevrimdışı prototip kontrolü; WPF açık/koyu görünüm ve komut bağları. Yeni adres/anket API senaryoları: etkin kayıtlar, yanlış sokak eşleştirmesi, geçersiz ve mükerrer oy, %66,67/%33,33 hesaplaması, filtreler, boş sonuç, yetkisiz erişim ve yanıt sonrası soru değişikliği engeli.

WPF ekran görüntülerindeki kişiler yalnız görsel test verisidir; veritabanına yazılmaz. Fiziksel Android cihazda kurulum, ağ ve kamera kontrolleri henüz yapılmamıştır. Yerel HTTP demosu gerçek kişisel veri için uygun değildir. Yeni kapsamlı platform isteğinin kalan alanları `VATANDAS_PLATFORMU_GELISTIRME_DURUMU.md` dosyasında açıkça listelenmiştir.
