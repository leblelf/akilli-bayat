# Vatandaş platformu — mevcut sistem ve geliştirme sırası

> Güncel durum (19 Kasım 2026): [2.8.0 sürüm raporu](VATANDAS_PLATFORMU_280.md). Aşağıdaki metin 17 Kasım başlangıç analizidir; sonraki sürümün tamamlanma listesi olarak kullanılmamalıdır.

17 Kasım 2026. Yeni ana geliştirme metni esas alınmıştır. Bu belge bir tamamlanma iddiası değildir; mevcut çalışan kod, bu teslim ve henüz yapılacak işler ayrılır.

## Korunan mimari

`mobile_app`: mevcut HTML/CSS/JavaScript vatandaş istemcisi. `mobile_android`: Android WebView kabuğu ve gerçek APK derleme projesi. `admin_desktop`: WPF Windows yönetici uygulaması. `backend`: Express, MongoDB/Mongoose, rol ve nesne kapsamı kontrolleri. `mobile_presentation_launcher`: yalnız vatandaş uçlarını açan yerel demo ağ geçidi.

Yeni proje oluşturulmadı. Üretim bağlantısı gibi sunulmayan, ayrı çevrimdışı prototip ve ortak yerel ağ demosu korunuyor. İki istemci ortak API/MongoDB üzerinde çalışıyor; kullanıcı veritabanı test veritabanı olarak kullanılmıyor.

## İnceleme sonucu

| Alan | Gerçekte bulunan | Kalan çalışma |
|---|---|---|
| Kayıt / giriş | E-posta/parola kaydı, bcrypt parola hash'i, ayrı vatandaş/yönetici girişi, başarısız giriş sınırı, dönen erişim/yenileme anahtarları | E-posta doğrulama akışı, kayıt aydınlatma sürüm kaydı, parola gücü, girişte dil |
| Kurtarma / oturum | Tek kullanımlık süreli parola kurtarma, SMTP doğrulaması, MFA ve oturum iptal API'leri | Gerçek SMTP kurulumu; vatandaşta cihaz/MFA ekranı; güvenli kalıcı mobil oturum; HTTPS üzerinde web çerez stratejisi |
| Doğrulama | `emailVerifiedAt` / `phoneVerifiedAt` model alanları var | Alanların varlığı çalışan doğrulama değildir. E-posta ve telefon sağlayıcısı akışları yok; resmî kimlik doğrulama da yok |
| Profil | Ad, telefon, mahalle, adres, parola, bildirim tercihleri, hesap kapatma API'si | Fotoğraf, dil, doğrulanma göstergeleri, kişisel veri talepleri ve kurumsal saklama politikası |
| Başvurular | Kategori, dosya, konum koordinatı, takip numarası, durum geçmişi, atama, kamuya açık personel mesajı, puanlama | Vatandaş ek açıklaması; ek bilgi bekliyor/çözüldü iş akışı; dokunarak harita konumu; kurum tarafından kabul edilmiş kategori ve onay matrisi |
| Yönetici bağlantısı | Aynı veritabanı; vatandaşın yalnız kendi başvurusuna erişimi; müdürlük/personel kapsamı | Canlı HTTPS sunucusu, izleme, yedekleme ve kurum kabul testleri |
| Anket | Tek seçimli tek/çok sorulu şema, mükerrer oy engeli, tarih/hedef kitle koşulları | Çoklu seçim, puanlama ve açık uçlu soru editörü; anonimlik/sonuç paylaşımı seçenekleri |
| Dil | Türkçe arayüz | Merkezi altı dilli i18n, hesap dili, Arapça RTL, tarih/para biçimleri, içerik çeviri editörü, çeviri kapsam testleri |
| Randevu | Bazı hizmetlerin açıklama/taslak ekranları | Gerçek rezervasyon modeli, slot/kontenjan kilidi, çakışma kontrolü, değişiklik/iptal, tatil/mesai ve güvenli QR; açıklama ekranları rezervasyon değildir |
| Bildirim | Veritabanına bağlı uygulama içi bildirimler ve tercihler | E-posta/SMS/web push kuyrukları, teslim/tekrar deneme, sağlayıcılar. Yerel demo bildirimleri periyodik yenilenir; push teslimi değildir |
| İçerik / hizmetler | Yayınlanan duyuru, haber, etkinlik ve hizmet içerikleri, favoriler ve hizmet araması | Kurumca onaylı hizmet kataloğu, gereklilik/süre şeması, çoklu dil, etkinlik kontenjanı ve katılım QR'ı |
| Ödeme / asistan | Çevrimdışı örnekler ve yönlendirme ekranları | Yetkili ödeme/tahakkuk bağlantısı; doğrulanmış bilgi tabanı ve yapılandırılmış AI sağlayıcısı. Gerçek tahsilat veya AI hizmeti olarak sunulmamalı |
| Mobil | Gerçek Android demo APK, telefon/bilgisayar görünümü, tema, büyütülmüş yazı, odak stilleri | Fiziksel Android kabulü; güvenli canlı GPS/push; iOS için ayrı native dağıtım ve cihaz testleri |

## Bu ilk geliştirme diliminde eklenenler

- Ortak adres veritabanından etkin mahalleler ve o mahalleye bağlı etkin cadde/sokaklar.
- Mahalle değiştiğinde eski sokak seçiminin temizlenmesi; katalogda bulunmayan adres için açıkça işaretli elle giriş.
- Yeni talepte adres kimliklerinin ve sokak adının saklanması, yanlış/pasif eşleşmenin backend'de reddi. Eski kayıtlar korunur; zorunlu veri göçü yoktur.
- Yönetici **Anketler → Sonuçlar ve Katılımcılar**: katılımcı adı, mahalle, cevap ve tarih; kişi/mahalle filtresi ve sayfalama.
- Seçenek sayıları ve yüzdeleri sunucuda hesaplanır. Payda her sorunun seçili filtrelerdeki geçerli cevap sayısıdır; eski/uyumsuz cevaplar ayrıca sayılır. Boş sonuçta yüzde sıfırdır.
- Yanıt alınmış anketin soru/seçeneklerinin sonradan değiştirilmesi engellenir; mevcut cevaplar silinmez.
- Yanıt listesi için içerik + rapor + vatandaş okuma yetkileri ve mevcut veri kapsamı gerekir. Vatandaş ve standart personel bu kişisel sonuç uçlarına erişemez. Erişim denetim kaydına yazılır; e-posta/telefon cevap tablosuna eklenmez.

## Sonraki dilimler ve kabul ölçütleri

1. **Kayıt ve doğrulama:** tek kullanımlık, hash'li e-posta doğrulama anahtarı; süre/aşım/yeniden gönderim kontrolü; test e-posta kutusu ile açık demo etiketi; gerçek SMTP yokken teslim iddiası yok. Doğrulanmış e-posta, resmî kimlik doğrulama değildir. Passkey/OAuth ayrıca HTTPS ve sağlayıcı yapılandırmasıyla ele alınır.
2. **Merkezi dil ve profil:** TR/EN/DE/RU/AR/FR katalogları; hesabın dil tercihi; RTL; ekran ve hata kodu kapsam testi; çevrilmemiş içerikte görünür Türkçe geri dönüş. Doğrulanmamış otomatik çeviri kurumsal onaylı içerik olarak sunulmaz.
3. **Başvuru ve randevu:** ek açıklamalar, durum matrisi; rezervasyonlarda atomik kapasite/çakışma koruması ve idempotent API. Başka vatandaşın verisine erişim testleri.
4. **Bildirim / harita / hizmet kataloğu:** sağlayıcı adaptörleri, kuyruklar, yeniden deneme ve teslim kaydı; özel konumları kamu haritasından ayırma; yalnız kurumun gerçekten sunduğu hizmetleri etkinleştirme.
5. **Etkinlik / genişletilmiş anket / erişilebilirlik:** katılım ve QR, soru türleri ve anonimlik tercihi; klavye/ekran okuyucu ve yüksek kontrast testleri. WCAG uygunluğu bağımsız değerlendirme olmadan sertifikalı olarak iddia edilmez.
6. **AI ve ödeme:** yalnız yapılandırılmış test adaptörleri; açık kullanıcı onayı; gerçek kart bilgisi saklamama; kurum izinleri ve sağlayıcı kabulü sonrası canlı bağlantı.
7. **Demo veri ve teslim:** mevcut verinin yedeği, mevcut sayımlarla hedefler arasındaki farkı ekleyen idempotent seed, yalnız demo veritabanı koruması. Yeni modeller bitmeden sahte randevu/ödeme kayıtları oluşturulmaz. İstenen 50 vatandaş / 200 başvuru / 100 şikâyet / 50 randevu / 30 etkinlik / 40 duyuru / 20 anket / 200 bildirim hedefleri bu ilk dilimde henüz tamamlanmamıştır.

## Dış bağımlılıklar ve resmî entegrasyon

Kurumsal HTTPS adresi henüz yok. E-posta/SMS sağlayıcı bilgileri, ödeme/tahakkuk sistemi, kurumsal saklama süreleri, belediyenin hizmet/mesai/onay kuralları ve gerçek cihaz kabulü ayrıca gerekir. Hukuki metinler ve kişisel veri saklama/silme politikaları kurumun yetkili ekibi tarafından onaylanmalıdır; bu belge hukuki uygunluk onayı değildir.

e-Devlet Kapısı'nın resmî açıklamaları entegrasyonu tamamlanmış kurum hizmetlerinin kapı üzerinden sunulduğunu belirtir. Bu projede kurum entegrasyon yetkisi veya kimlik doğrulama sözleşmesi doğrulanmamıştır; bu nedenle aktif bir e-Devlet giriş düğmesi eklenmeyecek. Kurumun yetkili temsilcisiyle kapsam ve resmî entegrasyon süreci doğrulanmalı; sıradan bir OAuth anahtarı varmış gibi davranılmamalı. Kaynaklar: [e-ntegre Çalışıyoruz](https://www.turkiye.gov.tr/bilgilendirme?konu=entegre), [Nasıl Çalışıyor?](https://www.turkiye.gov.tr/bilgilendirme?konu=nasilCalisiyor) — 17 Kasım 2026'da incelendi.
