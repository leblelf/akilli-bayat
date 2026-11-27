# Kurulum ve canlıya geçiş — 2.6.0 (tarihsel arşiv; güncel kabul raporu değildir)

## 1. Ön koşul ve sorumluluk

Bu paket merkezi sunucu kurmaz. Kurum bilgi işlem birimi HTTPS alan adı/sertifikası, sunucu, destekli Node.js, MongoDB, yedekleme, ağ kuralları ve yetkili ilk hesap işlemlerini üstlenmelidir. İstemci veritabanına doğrudan bağlanmaz. Sunucu sağlanana kadar `05_Onizleme/Onizleme.html` tasarım sunumunda kullanılabilir.

## 2. Windows kurulumu

1. ZIP'i yeni bir klasöre çıkarın. SHA-256 manifestini `Paketi_Dogrula.ps1` ile doğrulayın. Güvenlik kontrollerini kapatmayın; dosyalar imzasız teknik teslimdir.
2. Açık uygulamadaki kaydedilmemiş işlemleri kaydedin ve uygulamayı normal şekilde kapatın.
3. `01_Windows_Kurulum/AkilliBayatAdminSetup-2.6.0.exe` çalıştırın. Kurumun yönetici yetkisi gerekebilir. Mevcut uygulama varsa kaldırmadan aynı AppId ile üzerine güncellenir.
4. Alternatif: `02_Tasinabilir_Windows` klasörünü bütün dosyalarıyla taşıyıp EXE'yi açın. .NET 10 çalışma zamanı dahildir; geliştirme SDK'sı gerekmez.
5. Giriş ekranında **Sunucu bağlantı ayarları** açın. Kurumun verdiği `https://.../api/v1/` adresini girin, bağlantıyı test edin ve kaydedin. HTTP/localhost adresi bu kurumsal kurulum ekranından kaydedilemez.
6. İlk hesabın bilgilerini kurum yöneticisinden alın. İlk parola değişimi ve gerekiyorsa MFA kurulumunu tamamlayın.

Kurulu oturum dosyaları silinmez. “Beni Hatırla” DPAPI ile Windows kullanıcısına ve API adresine bağlıdır. Sunucunun oturum süresi, parola/rol değişimi veya güvenlik iptali yeniden giriş gerektirebilir; süresiz giriş garantisi verilmez.

Harita için Microsoft Edge WebView2 ve internet gerekir. Runtime yoksa uygulama uyarı ve dış tarayıcı seçeneği sunar. WebView2 yalnız Microsoft'un resmî dağıtımından veya kurum yazılım dağıtımından temin edilmelidir.

## 3. Backend'i devralma

Kaynak ZIP'ini geliştirme/sunucu çalışma dizinine açın. `backend/.env.example` şablonunu **mevcut ayarları ezmeden** kullanın. Gerçek sırları istemcilere, Git'e veya teslim ZIP'ine koymayın.

- Destekli Node.js 24 ve `npm ci`; bağımlılık kilit dosyasını koruyun.
- `NODE_ENV=production`; TLS ve kimlik doğrulamalı MongoDB uygulama hesabı.
- Birbirinden farklı, kriptografik rastgele JWT sırları; base64 32 byte MFA şifreleme anahtarı.
- HTTPS `PUBLIC_API_ORIGIN`, tam `CORS_ORIGINS`, doğru güvenilir proxy ayarı; backend'in iç portunu internete doğrudan açmayın.
- `PRIVATE_STORAGE_PATH` web kökünden ayrı; uygulama hesabına dar izin. Antivirüs ayarlı değilken dosyalar karantinada kalır.
- `npm run db:security:preview`; yedek/staging/inceleme ardından onaylı operatörün `CONFIRM_SECURITY_INDEX_MIGRATION=yes` ayarıyla `npm run db:security:apply` işlemi.
- Güvenli sunucu ortamında benzersiz `BOOTSTRAP_ADMIN_*` değerleri ve `npm run seed:superadmin`. İlk hesap için `ILK_YONETICI_KURULUMU.txt` izlenir. Başlangıç parolasını sonra kaldırın.
- Servisi kurumun süreç yöneticisi/servis hesabıyla işletin; otomatik yeniden başlatma, log toplama, sağlık kontrolü ve alarm tanımlayın.

Üretimden önce gerçek SMTP, AV, gerekli diğer sağlayıcılar ve yedek geri yükleme ayrıca kabul edilmelidir. `queued` harici SMS/push teslimatı demek değildir.

## 4. Vatandaş istemcisi

`mobile_app` HTTPS statik hosting altında yayınlanır; varsayılan API yolu aynı origin'de `/api/v1` olur. Ayrı API kullanılırsa `api-base-url` meta ayarı ve CORS listesi birlikte düzenlenir. PWA, Android/iOS için imzalı native mağaza paketi değildir; bu teslimde APK/AAB/IPA yoktur.

## 5. Güncelleme ve geri dönüş

Bu sürüm kaynaklarında GitHub güncelleyici SHA-256 ve güvenilir Authenticode yayıncı pini olmadan otomatik kurulum yapmaz. Kurum kod imzalama sertifikası, timestamp ve bağımsız dağıtılan `AKILLI_BAYAT_UPDATE_SIGNER_SHA256` pini sağlamalıdır. Sonra aynı sürüm etiketiyle imzalı installer yayımlanıp staging üzerinde denenir. Bu teslimde GitHub yayını yapılmadı.

Güncellemeden önce onaylı eski installer/paket, istemci ayarları, MongoDB ve özel dosya alanını kurumun yedek politikasına göre koruyun. Oturum dosyalarını başka kullanıcı/makineye taşımayın. Geri dönüşte yalnız EXE değiştirmek veri şeması geri dönüşü sayılmaz. Uyumlu istemci/API sürümleri ve veri geri yüklemesi staging'de birlikte test edilmelidir. Bu çalışma gerçek geri yükleme gerçekleştirmedi.

## 6. Yeniden üretim

Kaynak kökünden, .NET 10 SDK ve Inno Setup 6 ile:

```powershell
npm.cmd --prefix backend ci
.\delivery\verify-release.ps1 -DotNet 'C:\Program Files\dotnet\dotnet.exe' -OutputDirectory 'C:\TeslimTestleri\YeniKontrol'
.\delivery\build-delivery.ps1 -VerificationDirectory 'C:\TeslimTestleri\YeniKontrol' -Destination 'C:\Teslim\Akilli_Bayat_Yeni'
```

Yeni çıktı dizinleri kullanın. Betikler mevcut teslim klasörlerini silmez veya üzerine yazmaz. Kod, test kanıtındaki parmak iziyle eşleşmiyorsa paketleme reddedilir.
