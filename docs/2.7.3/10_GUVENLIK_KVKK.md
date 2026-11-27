# Güvenlik ve KVKK kontrol listesi

Korunan/eklenen teknik kontroller: etkin sunucu oturumu, erişim ve yenileme iptali, MFA politikası, Joi girdi doğrulama, merkezi RBAC + nesne kapsamı, rate limit, özel dosya dizini, gerçek dosya imzası kontrolü, karantina, güvenli hata, dinamik izin tavanı, revizyon kontrolü ve kritik işlemde yeniden parola.

Demo parolaları rastgele üretilir; kaynakta veya genel teslim manifestinde bulunmaz. Gerçek veritabanı ve .env pakete alınmaz. Sahte kişisel bilgiler gerçek kişi kaydı gibi sunulmaz; demo etiketi ana pencere ve formlarda görünür.

Üretim öncesi açık işler:

- Kurumsal KVKK işleme amaçları, hukuki dayanak, aydınlatma, yetki onayı, saklama/imha ve dış sağlayıcı değerlendirmesi yetkili kişilerce onaylanmalı.
- Tarayıcı döşeme sağlayıcısına IP ve harita alanı bilgisi gidebilir; talep açıklaması, kişi adı ve token gönderilmez. Kurumsal harita sağlayıcı sözleşmesi seçilmeli.
- Tam tarihsel Git ve eski dağıtım dosyası gizli bilgi taraması ayrıca tamamlanmalı. Kaynak paket filtresi/anahtar deseni taraması kapsamlı tarihsel tarama yerine geçmez.
- AV sağlayıcısı tanımlanmadığında dosyalar pending kalır. Gerçek ClamAV kurulum/tarama kabulü gerekir.
- SMS/push sağlayıcısı, e-posta doğrulama, güvenlik alarmı/SIEM operatör entegrasyonu ve otomatik saklama/imha işlemleri tamamlanmış sayılmaz.

Bu belge hukuki görüş veya bağımsız sızma testi raporu değildir.
