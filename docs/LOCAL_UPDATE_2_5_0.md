# Bu bilgisayardaki yerel güncelleme — 28 Ekim 2026

Kullanıcının güncelleme, mevcut hesapla giriş ve Beni Hatırla oturumunu koruma isteği üzerine kurulu Windows uygulaması **2.4.0 → 2.5.0** olarak yerinde güncellendi. Bu, önceki kaynak denetiminin ardından yapılan ayrı bir yerel kurulum işlemidir; GitHub veya üretim yayını değildir.

## Uygulanan işlemler

- Kurulum hedefi aynı: `C:\Program Files\Akilli Bayat Yönetim\AkilliBayatAdmin.exe`. Kısayol hedefi değişmedi. Kurulum sürüm kaydı 2.5.0; kopyalanan EXE hash'i derlenen paketle eşleşiyor.
- Uygulama normal kapatıldı. Yalnız ona bağlı eski yerel Node API süreci durduruldu. MongoDB hizmeti durdurulmadı veya sıfırlanmadı.
- 11 koleksiyon / 91 doküman BSON yedeği alındı; bütün BSON parçaları tekrar ayrıştırılıp sayımla doğrulandı. Güncelleme sonrası 8 iş koleksiyonunun sayısı ve bütün mevcut kullanıcı parola hashleri yedekle karşılaştırılarak değişmediği doğrulandı.
- Mevcut kurulumun tamamı yedeklendi. Eski paket içindeki backend, yedeğe taşındı; veri veya hesap silinmedi. Yeni API istemciden ayrı, yalnız 127.0.0.1:4000 adresinde çalışıyor.
- Yeni güvenlik indeksleri additive migration ile kuruldu. Eski index/koleksiyon düşürülmedi; kullanıcı veya iş kaydı resetlenmedi.
- Eski DPAPI CurrentUser oturum kaydının JWT imzası, geçerlilik süresi, DB hash'i, iptal durumu ve etkin kullanıcı kimliği doğrulandı. Parola/MFA atlatılmadı. Geçerli legacy refresh bir kez tüketilerek aynı hesap için yeni sunucu session'ına aktarıldı; yeni tokenlar API adresine bağlı DPAPI dosyasına kaydedildi. MFA etkin hesap için bu araç yeniden doğrulama ister.
- Windows ortam değişkenleri değiştirilmeden uygulamaya özel `client-settings.json` kullanıldı. Bu dosyada parola/JWT/DB sırrı yok; yalnız yerel API ve server klasörü tanımı var.

## Kalıcılık kontrolü

1. Kayıtlı oturum gerçek API'de doğrulandı: authenticated=true, rememberMe=true.
2. Test aracında yalnız erişim anahtarı geçersizleştirilerek 401 → refresh 200 → me 200 akışı doğrulandı; gerçek parolaya dokunulmadı.
3. Kurulu 2.5.0 açıldı; me ve dashboard istekleri 200 döndü.
4. Uygulama normal kapatılıp tekrar açıldı; kayıtlı oturumla me/dashboard yeniden 200 döndü. Çıkış isteği gönderilmedi.

Beni Hatırla, uygulamanın kapatılmasını çıkış saymaz. Açık Çıkış Yap işlemi, parola/rol değişikliği, iptal edilmiş oturum veya güvenlik süresi dolması yeniden giriş gerektirebilir; sınırsız ve iptal edilemez bir oturum oluşturulmadı. Yerel refresh/session politikası 30 gündür; eski on yıllık token yeni sunucuda sürdürülmez.

## Kurtarma ve yerler

- Özel güncelleme/yedek kökü: `C:\Users\ghost\AppData\Local\AkilliBayat\updates\2.5.0-20261028`.
- DB yedeği: `database-backup`; eski kurulum: `installed-backup`; şifreli eski oturum: `saved-session-backup.dat`.
- Yeni yerel API: aynı kökte `server`; dosya karantinası `private-files`.
- İstemci profili: `C:\Users\ghost\AppData\Local\AkilliBayatAdmin\client-settings.json`; DPAPI oturumları altındaki `sessions` klasörü.

Yedek köküne yalnız mevcut Windows kullanıcısı için ACL uygulandı. Yedekler DB kayıtları ve eski sunucu yapılandırmasını içerdiğinden GitHub'a veya destek mesajlarına yüklenmemelidir. Geri dönüş gerektiğinde çalışan API/istemci sürümü ve oturum uyumluluğu birlikte ele alınmalı; canlı DB otomatik geri yüklenmemelidir.

## Sınırlar

Bu bilgisayar hâlâ yerel geliştirme/tek makine kurulumudur. Merkezi HTTPS/Mongo auth+TLS, gerçek SMTP/push/SMS/antivirüs, güvenilir kod imzası ve imzalı GitHub update kabulü önceki üretim kontrol listesinde durur. Bu işlem o gereksinimleri tamamlandı saymaz. Mevcut UI modüllerinin kalanları özellik matrisinde listelenmiştir.

Eklenen legacy session geçişi için 4 negatif/pozitif test dahil son backend test kümesi **86 test** olarak başarılı çalıştı; Windows publish/build başarılıdır. Mevcut SYSLIB0057 uyarısı üretim bakım maddesi olarak devam eder.
