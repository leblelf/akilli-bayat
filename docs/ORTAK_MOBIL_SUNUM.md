# Akıllı Bayat — ortak vatandaş ve yönetim sunumu

17 Kasım 2026 · Yönetici 2.7.4 · Mobil 1.1.0-demo

## Sunumu başlatma

1. Bilgisayarda **Akıllı Bayat Yönetim** uygulamasını açın. Mevcut yönetici hesabınız ve verileriniz korunur.
2. Masaüstündeki **Akıllı Bayat Ortak Mobil** kısayolunu açın. Başlatıcı konsol/CMD penceresi açmaz. Bildirim alanındaki simge üzerinden kapatılabilir.
3. Telefonu bilgisayarla aynı güvenilir ağa bağlayın. Açılan bağlantı ekranında telefon için gösterilen adresi kullanın. Bu bilgisayarın hazırlık sırasındaki adresi `http://192.168.1.3:4188` idi; ağ/IP değişirse bağlantı ekranına bakın.
4. Android için `01_Android/Akilli-Bayat-Vatandas-Demo-1.1.0.apk` dosyasını telefona aktarın ve önceki demo uygulamasının üzerine güncelleyin. APK açıldığında bilgisayarın adresini yazın, yerel demo uyarısını onaylayın. İsterseniz aynı adresi telefon tarayıcısında açarak APK olmadan da sunabilirsiniz.
5. Vatandaş ekranında **Kayıt Ol** ile kurgusal bir hesap oluşturun. Yönetici hesabı burada kullanılmaz. Eski çevrimdışı prototipteki `sunum@bayat.demo` hesabı ortak sisteme ait değildir.
6. Kayıtta en az 12 karakterli, harf ve sayı/özel karakter içeren, başka yerde kullanmadığınız bir demo parolası seçin. Gerçek kişi bilgisi girmeyin.

Bilgisayardan telefon görünümünde sunum için bağlantı ekranındaki **Bu bilgisayarda vatandaş ekranını aç** bağlantısını kullanın.

## İki yönlü örnek senaryo

1. Mobilde su arızası başvurusu oluşturun. Mahalle, başlık, açıklama ve açık adresi doldurun.
2. Konum adımında **Örnek Bayat konumunu seç** düğmesini kullanın veya koordinatları elle girin. Yerel HTTP sunumunda GPS desteği yoktur/engellenebilir; gerçek konum sessizce atanmaz.
3. Onaylayıp gönderin. Sunucu başarılı yanıt verince takip numarası oluşur.
4. Masaüstünde **Talep ve Başvurular → Vatandaş Talepleri → Yenile**. Takip numarasıyla arayın.
5. Müdürlüğe/personelle görevlendirin, durumu değiştirin ve vatandaşa mesaj yazın.
6. Mobilde **Yenile** seçeneğine basın. İlgili müdürlük, durum ve vatandaşa açık mesaj görünür. İç personel notları vatandaşa gösterilmez.
7. Masaüstünde talebi tamamlayın. Mobil bildirim ilgili başvuruyu açar; vatandaşın değerlendirmesi masaüstü talep detayına kaydedilir.

Mobilde uygun ekranlar açıkken yaklaşık **45 saniyede bir** kontrol yapılır. Form doldururken veya iletişim kutusu açıkken ekran yenilenmez. Anlık sunumda Yenile düğmesini kullanın. Masaüstünde yeni kayıtları almak için Yenile kullanılır; WebSocket/anlık push altyapısı eklenmemiştir.

## Ortak veriler

- Vatandaş kaydı ve profil bilgileri ortak demo MongoDB veritabanındadır.
- Talepler, görevli/müdürlük ataması, durumlar, vatandaşa mesajlar, uygulama içi bildirimler ve değerlendirmeler aynı backend üzerinden çalışır.
- Yönetici tarafından vatandaşlara yayınlanan duyuru, etkinlik ve diğer içerikler mobilde görünür. Taslaklar görünmez. Mobil anket yanıtları backend'e kaydedilir.
- İç hizmet/operasyon kayıtları otomatik olarak kamuya yayınlanmaz. Hizmet merkezlerindeki **Vatandaş Yayınları** veya ilgili içerik yönetimi kullanılır.
- Önceki **05_Mobil_Prototip** çevrimdışıdır; oradaki yerel kayıtlar ortak sisteme aktarılmaz. Mobil kayıtlar kendi içinde kopyalanarak senkronize edilmez, doğrudan ortak API'ye yazılır.

## Güvenlik ve bağlantı

Bu, **yerel ağ sunumu**, canlı belediye sistemi değildir. HTTP şifreli değildir; yalnız kurgusal veri ve demo parolaları kullanın. Misafir/açık Wi-Fi veya internet üzerinden kullanmayın. Modemde port yönlendirmesi yapmayın.

Telefon yalnız vatandaş API ağ geçidine erişir. Yönetici API uçları ağ geçidinde reddedilir. MongoDB ve asıl API yalnız `127.0.0.1` üzerinde kalır. Başlatıcı yalnız `akilli-bayat-demo-v270` kimlikli demo backend'i kabul eder; canlı backend'e otomatik geçmez.

Bu bilgisayarda onaylanan **Buyruk_5G** profili Özel yapıldı. `AkilliBayat-Citizen-Demo-LAN-4188` adlı güvenlik duvarı kuralı yalnız Özel profil, yerel alt ağ, TCP 4188, Node.js programı ve `192.168.1.3` yerel adresiyle sınırlandı. Yeni IP/ağ için kural ayrıca gözden geçirilmelidir; Genel profili veya tüm portları açmayın.

Paylaşımı kapatmak için Windows bildirim alanında Akıllı Bayat Ortak Mobil → **Mobil paylaşımı kapat**. Yönetici uygulaması ve veritabanı silinmez. Kuralı kaldırmak isterseniz yönetici PowerShell'de yalnız şu komutu kullanın:

```powershell
Remove-NetFirewallRule -Name 'AkilliBayat-Citizen-Demo-LAN-4188'
```

Yönetici uygulaması açık değilse bağlantı ekranı bunu bildirir. Telefon erişemiyorsa aynı ağ/alt ağ, Wi-Fi istemci izolasyonu ve Özel ağ profilini kontrol edin. Sunum sırasında bilgisayar uykuya geçmemelidir.

## Teslim ve canlıya geçiş sınırları

- Bu paket gerçek MongoDB dosyalarını, özel `.runtime` klasörünü, yönetici parolalarını veya imza anahtarlarını içermez.
- Ortak başlatıcı Windows x64 ve mevcut yönetici kurulumunun `C:\Program Files\nodejs\node.exe` bileşenini kullanır. .NET çalışma zamanı başlatıcıya dahildir. Başka bilgisayarda önce yönetici kurulumunu ve önkoşullarını tamamlayın.
- Android paketinin asgari sürümü Android 8'dir. Geliştirme imzasıyla hazırlanmıştır; mağaza/canlı sürüm değildir. Kaynak paketinde imzalama anahtarı yoktur.
- API, tarayıcı ve derleme testleri yapılmıştır. Fiziksel Android telefonda ağ erişimi, kamera/dosya seçimi ve yükseltme kullanıcı cihazında ayrıca denenmelidir.
- Ekler backend'in dosya güvenliği sürecine tabidir. Zararlı yazılım taraması tamamlanmamış dosyalar indirilemez; dosya tarama servisi canlı kurulumda yapılandırılmalıdır.
- Gerçek ödeme, SMS/e-posta/push sağlayıcısı, GPS/harita anahtarı ve kurumsal hizmet entegrasyonları bu yerel bağlantı çalışmasının parçası değildir. Canlı için HTTPS, kurum sunucusu, yedekleme, izleme, güvenli Android yayın imzası ve cihaz kabul testleri gerekir.

Kaynak ek paketi, önceki `04_Teknik_Teslim` içindeki yönetici/backend kaynaklarının üzerine uygulanacak mobil ve ağ geçidi değişikliklerini içerir. Backend ve yönetici uygulamasının çalışan altyapısı bu çalışma için değiştirilmedi.
