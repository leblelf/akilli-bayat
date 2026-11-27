# Kullanım kılavuzu — Akıllı Bayat 2.6.0 (tarihsel arşiv; güncel kabul raporu değildir)

## Başlangıç

Sunucu bağlantısını bilgi işlem biriminin verdiği HTTPS adresiyle ayarlayın. Kurum hesabınızın e-posta/telefon bilgisi ve şifresiyle giriş yapın. Bu paketin ortak kullanıcı adı veya şifresi yoktur. Vatandaş hesabıyla yönetim paneline girilemez.

“Beni Hatırla” seçilirse uygulamayı normal kapatıp açtığınızda geçerli oturum yeniden kullanılabilir. **Çıkış Yap** oturumu kapatır. Güvenlik politikası nedeniyle sona eren veya iptal edilen oturum için yeniden giriş gerekir. Şifre kurtarma e-postası için kurumun SMTP hizmeti yapılandırılmış olmalıdır.

## Gezinme ve tema

- Soldaki bölüm adları ilgili ekranı açar. Menünün altındaki ok daraltır/genişletir. Profil, yardım ve çıkış altta sabittir.
- Ana ekrandaki simgeli Talepler, Harita, Görevler, Vatandaşlar, Mahalleler ve Bildirimler kısayollarını kullanabilirsiniz; erişim hesabınızın yetkileriyle sınırlıdır.
- Üstteki tema simgesi açık/koyu görünümü değiştirir. Tercih cihazda saklanır.
- Kaydırma çubuğu kullanılmadığında gizlenir; fare tekerleğiyle veya kenarda sürükleyerek kaydırabilirsiniz.

## Talep ve görevler

Talepler listesinden kaydı seçin; ayrıntılarını, konumunu, geçmişini ve eklerini inceleyin. Yetkili yönetici müdürlük/personel atayabilir, öncelik ve durum değiştirebilir. Personel yalnız kendi müdürlüğündeki kendisine atanmış görevi başlatabilir ve tamamlayabilir. İç not vatandaşa görünmez; “Vatandaşa mesaj” ayrı alandır. İşlem sonucunu ekrandaki geri bildirimden kontrol edin; hata varsa kayıt yapılmış varsaymayın.

Harita internet bağlantısı gerektirir. Dosyalar tarama tamamlanmadan karantinada kalabilir. Görev Kanban görünümü mevcut taleplerden oluşur; sürükle-bırak bağımsız görev yönetimi bu sürümün kapsamı değildir.

## Personel, vatandaş ve müdürlük

Yetkiniz varsa “Yeni Personel/Yeni Vatandaş” ile formu açın, zorunlu alanları doldurup **Kaydet** seçin. Var olan kaydı seçip **Değişiklikleri Kaydet** ile düzenleyin. Personel/müdür için etkin müdürlük, muhtar için kayıtlı mahalle gerekir. Geçici parola güçlü ve kişiye özel olmalıdır. Rol/yetki değişikliği eski oturumları sonlandırabilir.

Mahalleler ve Sokaklar bölümünde kayıt ekleyebilir, seçip düzenleyebilir ve arayabilirsiniz. Silme düğmesi sunulan modüllerde onayı dikkatle okuyun. Her modülde kalıcı silme sunulmaz; hesaplar çoğunlukla pasifleştirilir ve kayıtlar yumuşak silinir.

## İçerik ve bildirimler

Duyuru, haber ve hizmet türlerini ortak editörde oluşturun. Başlık, metin, kategori, hedef kitle ve yayın durumunu kontrol edin. Taslak kayıt kamuya yayınlanmaz. Kritik bildirim gönderiminden önce hedef ve içeriği yeniden okuyun. Uygulama içi bildirim kaydı, SMS veya mobil push'un dış sağlayıcıya gerçekten teslim edildiği anlamına gelmez.

## Profil, rapor ve destek

Profil bölümünden kendi bilgilerinizi, parolanızı, MFA ve oturum ayarlarınızı yönetin. Rapor merkezi yetkiniz kapsamındaki gerçek özetleri ve CSV çıktısını sunar. CSV Excel'de açılabilir; bu sürümde tam PDF/Excel tasarımlı rapor paketi yoktur.

Sorunda ekran adı, saat ve kişisel veri içermeyen hata metnini bilgi işlem birimine iletin. Parola, doğrulama/kurtarma kodu, token, vatandaş bilgisi veya `.env` dosyası göndermeyin. Tam özellik sınırları `KNOWN_ISSUES.md` dosyasındadır.
