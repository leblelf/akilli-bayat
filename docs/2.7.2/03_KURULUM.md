# Kurulum

## Ayrı demo
1. Teslim klasörünü yazılabilir, kullanıcıya ait bir dizine çıkarın.
2. Node.js ve MongoDB Server kurulu olmalıdır. Windows x64 ve WebView2 gerekir. Masaüstü exe .NET runtime içerir; kaynak derleme için .NET 10 SDK ayrıca gerekir.
3. Demo paketinin kökündeki AkilliBayatDemo.exe dosyasını veya kurulumun oluşturduğu kısayolu çalıştırın. CMD/PowerShell penceresi açılmaz. İlk çalışmada rastgele parolalar ve ayrı veritabanı oluşturulur; yaklaşık 1 dakika sürebilir. İkinci tıklama yeni bir sunucu başlatmaz.
4. Hesaplar demo/.runtime/demo-accounts.json dosyasındadır. Dosya yalnız yerel kullanıcı ve SYSTEM erişimine sınırlandırılır. Parolaları herkese açık sunum dosyalarına kopyalamayın.
5. Masaüstü penceresi kapatıldığında demo API ve ayrı MongoDB durdurulur. Gerektiğinde demo/DURDUR.cmd kullanın.

Port doluysa başlatıcı başka servise bağlanmaz. Gerçek .env okunmaz. Mevcut demo hesap dosyası kaybolmuşsa var olan parolalar sessizce değiştirilmez.

## Normal Windows kurulum paketi
Kurulum exe'si admin istemcisini kurar; merkezi HTTPS sunucusu kurmaz. Demo için ayrı başlatıcı kullanılmalıdır. Kurumun gerçek API adresi olmadan normal kurulum üretim hizmeti vermez.

Kurulum paketinin SHA256 değerlerini DOSYA_DOGRULAMA.json ile karşılaştırın. SHA256 bütünlük kontrolüdür; kod imzasının yerine geçmez. 2.7.2 paketi kurumsal imzalı yayın olarak sunulmaz. 2.7.x demo kimliği aynı kaldığı için mevcut demo üzerine kurulum kayıtları/parolaları sıfırlamaz; başlamadan demo penceresini kapatın. Gerçek 2.6.1 uygulaması ayrı üründür.
