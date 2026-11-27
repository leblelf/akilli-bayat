# Akıllı Bayat — ortak vatandaş platformu 2.8.0

19 Kasım 2026 · Windows 2.8.0 · Android 1.3.0-demo (sürüm kodu 4)

20 Kasım son kontrolü: kurulu Windows uygulaması kayıtlı oturumla açıldı ve ortak mobil ağ geçidi doğrulandı. Oturum geri yüklendiğinde yeni yönetici sekmelerinin görünürlüğünü yenileyen düzeltme ve kısıtlı personel rolü regresyon testi eklendi.

Bu sürüm mevcut WPF + Express/MongoDB + mobil web/Android mimarisinin üzerine eklenmiştir. Gerçek kurum sunucusu veya canlı belediye hizmeti değildir. Kurgusal verilerle sunuma uygundur; **ana istekteki bütün üretim gereksinimleri tamamlanmış değildir.**

## Eklenen ve birbirine bağlanan akışlar

- E-posta ile kayıt, parola gücü/göster-gizle, isteğe bağlı tanıtım izni, sürümlü kullanım/aydınlatma onayı, hesap dili.
- E-posta/telefon doğrulama ekranı. Demo kodları yalnız kendi hesabına gösterilir; gerçek doğrulanmış iletişim veya resmî kimlik sayılmaz. SMTP doğrulaması yapılandırmaya bağlıdır.
- Aktif cihazlar ve oturum iptali, TOTP kurulum/iptal ekranı, mevcut tek kullanımlık parola kurtarma altyapısı.
- HTTPS ve aynı-origin dağıtım için Secure + HttpOnly + SameSite=Strict yenileme çerezi; CSRF kaynak kontrolü, dönen yenileme anahtarı, “Beni hatırla”. HTTP yerel ağ demosunda sekme oturumu kullanılır; tarayıcıya kalıcı gizli anahtar yazılmaz. Windows'taki işletim sistemi korumalı oturum saklama korunur.
- Gürültü, zabıta, çevre, sosyal yardım kategorileri; ek bilgi bekleniyor/çözüm sağlandı durumları; vatandaşın başvuruya ek açıklama göndermesi.
- Yeni mobil başvurularda personelin tamamlaması “Çözüm sağlandı” olur; son tamamlamayı yetkili müdür/yönetici yapar. Eski kayıtların iş akışı geriye uyumluluk için korunur.
- Müdürlük, saat ve kontenjanla randevu açma; rezervasyon, iptal, değişiklik, geçmiş. Atomik kontenjan ve kişi/saat çakışma kontrolü.
- Mesai gün/saatleri, kurumca girilen tatil günleri ve API üzerinden personel uygunluk kontrolü. Tatil listesi resmî kaynakla otomatik eşitlenmez.
- Etkinlik katılımı ve randevu için kişisel bilgi içermeyen 5 dakikalık QR bileti; yönetici doğrulaması zaman, yetki kapsamı ve tek kullanım kontrolü yapar.
- Uygulama içi bildirim/hatırlatma; kalıcı gönderim kuyruğu, işçi kilidi, hata kaydı, beş denemelik üst sınır. SMTP kabulü teslim edilme olarak gösterilmez. Belirsiz dış gönderimler otomatik tekrarlanmaz; yetkilinin tekrar denemesi çift ileti oluşturabilir.
- Kişisel veri erişim/düzeltme/silme/hesap kapatma **talebi** ve masaüstünden yanıt. Talebin tamamlanması otomatik veri silmez.
- Kart bilgisi almayan, yalnız demo veritabanında çalışan test borcu/ödeme/geçmiş/makbuz akışı.
- Açıkça kullanıcı tarafından yüklenen OpenStreetMap haritası, haritadan başvuru konumu seçme, hizmet noktaları ve yakındaki noktaları listeleme. Özel vatandaş başvuruları açık haritaya konmaz.
- Hizmet belgeleri, şartları, adımları, süre ve iletişim alanları; masaüstünde Hizmet Kataloğu ve yapılandırılmış içerik editörü.
- Tek seçim/çoklu seçim/puanlama/açık uçlu anket; tek oy, son tarih, anonim yönetici görünümü, sonuç paylaşımı ve yüzde/ortalama hesapları. Çoklu seçimde yüzdelerin toplamı %100'ü aşabilir; payda soruyu yanıtlayan katılımcıdır.
- Vatandaşta kendi başvuru/randevusu ile yayımlanmış içerikler arasında arama ve tarih/durum/tür filtreleri.
- TR/EN/DE/RU/AR/FR için merkezi mesaj sistemi, hesap tercihi, Arapça RTL, erişilebilirlik tercihleri. İçerik çevirileri taslak/makine/kurumca doğrulanmış olarak ayrılır.
- Yapay zekâ yapılandırılmadığında sahte sohbet yerine gerçek hizmet kataloğuna yönlendiren rehber.

Masaüstü: **Dijital Vatandaş İşlemleri** menüsünde randevu/katılım, mesai-tatil, kişisel veri talepleri ve ileti kuyruğu bulunur. **Hizmet Kataloğu** ayrı menüdür. Duyuru/etkinlik/anket editöründeki ayrıntılar düğmesi soru türlerini, hizmet alanlarını ve çevirileri açar.

## Sunum akışı

1. Yönetici uygulamasını açın. Ortak mobil başlatıcıyı çalıştırın; telefon ve bilgisayar güvenilir aynı özel Wi-Fi'da olmalı.
2. Android'de ortak sunucu adresini girin veya bilgisayarda ORTAK_MOBIL_AC kısayolunu açın. Yeni kurgusal vatandaş hesabı oluşturun.
3. Mahalle/sokak seçip başvuru gönderin. Yönetici Talepler ekranında yenileyin, müdürlük/personel atayın.
4. Personel işlemi başlatıp çözüm bildirsin; müdür/yönetici tamamlasın. Vatandaş sonucu ve bildirimi görüp puanlasın.
5. Yönetici Dijital Vatandaş İşlemleri'nde gelecekteki uygun mesai saatini açsın. Vatandaş randevu alıp rezervasyonlarında QR biletini açsın. Bilet doğrulama başlangıçtan 30 dakika önce açılır.
6. Yönetici Anketler'de soru türlerini girip yayımlasın. Mobil yanıtları masaüstünde Sonuçlar ve Katılımcılar'dan inceleyin. Anonim ankette ad/mahalle gösterilmez.
7. Demo ödeme ve kişisel veri talebini deneyin. Bunlar gerçek ödeme veya hukuki silme işlemi değildir.

İlk açılışta kurgusal veri üretimi yaklaşık bir dakika sürebilir. Özel hesap dosyaları kurulumun `demo/.runtime` dizinindedir; paylaşılabilir pakette bulunmaz. Kişisel veri girmeyin. APK, Android cihazda “bilinmeyen uygulama yükleme” izni gerektirebilir; Google Play dağıtımı değildir.

## Kurgusal veri seti

Temiz demo kurulumunda en az 50 vatandaş, 200 mevcut başvuruya ek 100 şikâyet, 50 randevu, 30 etkinlik, 40 duyuru, 20 anket, 200 vatandaş bildirimi bulunur. Şikâyetlerde 200 ek durum geçmişi satırı vardır. Mevcut belediye iş kayıtları korunur. Kurulu sistemde kullanıcının ekledikleri nedeniyle sayılar daha yüksek olabilir.

Seed yalnız demo bayrağı + doğru yerel demo veritabanında çalışır; üretimde reddedilir. Tekrar açılış kayıtları/parolaları değiştirmez, tekrar üretmez. Güncelleme öncesi özel veritabanı yedeği alınır. Yeni kurulum sıfırdan kendi rastgele demo parolalarını üretir; eski parolalar dağıtılmaz.

## Test kanıtları

- Sunucu: 150 otomatik test (kimlik, rol/nesne yetkisi, dosya güvenliği, veri akışı, randevu, QR, ödeme, çerez, seed).
- Ortak mobil: tarayıcı uçtan uca senaryoları; son sayı ve sonuç `03_Test_Kanitlari/platform-connected-test.log` ve sonuç JSON'unda.
- Çevrimdışı prototip: eski akışları koruma, servis işçisi, tema, genişlik ve ağ erişimi kontrolleri.
- WPF: açık/koyu tema, 1100×768 / 1360×900 platform görünümü ve navigasyon/binding kontrolleri.
- Android: release derlemesi, lint ve APK imzası doğrulaması. Fiziksel Android cihaz kabul testi yapılmış sayılmaz.
- Temiz özel demo dizininde paketlenmiş backend açılışı ve rol bazlı kabul testi.

Test e-posta/telefon kodu ve demo gönderim adaptörü kullanıldığında gerçek dış ileti gönderilmez. Loglardaki testler bağımsız sızma testi, WCAG sertifikası veya canlı kurum kabulü değildir.

## Canlıya geçmeden önce gerekenler

**Kurum/sağlayıcı:** alan adı ve HTTPS sunucu; erişimi sınırlandırılmış kimlik doğrulamalı/TLS MongoDB; kurumsal SMTP, SMS ve push sağlayıcıları; ödeme/tahakkuk yetkisi; resmî hizmet, mesai, onay ve veri saklama politikaları. Hukuki metin taslaktır. e-Devlet/Google/Apple/AI bağlantısı etkin değildir.

**Kod ve kabul işi hâlâ gerekenler:** WebAuthn/passkey uygulaması; tam web push abonelik/teslim entegrasyonu; Google/Apple OIDC; profil fotoğrafı işleme; tüm eski ekranların, hata metinlerinin ve bildirim şablonlarının altı dilde eksiksiz çevirisi; güvenli canlı PWA/cihaz izinleri ve iOS planının uygulanması; CAPTCHA/ek bot savunması; geniş ölçekli arama indeksleri/paginasyon; kuyruk için sağlayıcı teslim geri çağrıları ve kanal tercihleri; genel erişilebilirlik ve fiziksel cihaz kabulü. Mevcut merkezi i18n ve temel RTL desteği, bütün eski arayüzün çevrildiği anlamına gelmez.

Üretimde güvenilir proxy adresleri açıkça allowlist'e alınmalı; yalnız gerçek HTTPS için çerez oturumu açılmalıdır. Yerel sunum ağ geçidi gerçek internet yayını için kullanılmamalıdır. Güncelleme paketleri Windows kod imzalama sertifikasıyla imzalanmadan kurumsal dağıtım yapılmamalıdır.

## Veri minimizasyonu ve saklama uygulaması

| Veri | Amaç / mevcut davranış | Kurumca belirlenecek |
|---|---|---|
| Ad, e-posta, telefon, adres | Hesap ve hizmet takibi; parola bcrypt hash'i | İşlem dayanağı ve kesin saklama süresi |
| Başvuru, konum, ekler, yazışma | Yalnız sahip ve kapsamlı personel; eklerde karantina/tarama | Arşiv, silme ve yedekten silme takvimi |
| Oturum / güvenlik kaydı | Süreli oturum ve tek kullanımlık kurtarma; IP/cihaz güvenlik kaydı | Denetim kaydı saklama politikası |
| Doğrulama kodu | Hash'li, 10 dakika, 5 deneme, tek kullanım | Gerçek iletişim sağlayıcısı |
| Anket | Oy tekrarını engellemek için iç kimlik bağı saklanır; anonim görünümde yöneticiye kimlik verilmez | Gerçek anonimleştirme/kimlik bağını kaldırma takvimi |
| Randevu ve katılım | Kontenjan ve geçmiş; QR'da isim/e-posta yok | Katılım geçmişi saklama süresi |
| Kişisel veri talebi | Yetkili yanıt ve işlem kaydı; otomatik silme yok | Yetkili karar, doğrulama ve silme prosedürü |

Bu tablo hukuki uygunluk görüşü veya KVKK uyumluluğu garantisi değildir. Onay alınmadan gerçek vatandaş verisiyle kullanım başlatılmamalıdır.
