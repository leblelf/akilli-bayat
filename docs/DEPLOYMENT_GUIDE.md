# Windows kurulum ve güncelleme
## Yerel demo
Windows x64, Node.js 24, MongoDB Server 8 ve harita için WebView2 gereklidir. İkinci temiz bilgisayar testi henüz yoktur.
1. Mevcut uygulamayı kapatın. Sunucuyu kurulum klasöründeki durdurma aracıyla temiz kapatın.
2. Veri/dosya/özel ayar yedeği alın; yedeği yayın klasörüne koymayın.
3. `AkilliBayatDemoSetup-2.11.0.exe` çalıştırın. Aynı AppId/dizin güncellenir; kaldırıp yeniden kurmak gerekmez.
4. Masaüstünde **Akıllı Bayat Demo** açın. Sessiz başlatıcı yerel API/Mongo ve WPF istemcisini açar.
5. İlk kurulumda özel hesap dosyasından kendi demo hesabınızı alın. İlk parolayı değiştirin. Mevcut hesaplar sıfırlanmaz.

Uygulama dosyaları varsayılan olarak kullanıcı yerel uygulama dizinindedir. `demo/.runtime` kişisel/veritabanı/hesap/anahtar içerir: kopyasını GitHub'a göndermeyin. Bu dizin kurulum payload'ına alınmaz.
Kaynak derleme: `dotnet publish admin_desktop/AkilliBayatAdmin.csproj -c Release -r win-x64 --self-contained true`.

## Üretim
[Üretime hazırlık](PRODUCTION_READINESS.md) tamamlanmadan demo kurulumunu kamuya açmayın. Ayrı DB, kimlikli servis hesabı, HTTPS, özel storage, rastgele sırlar, MFA, yedek/izleme, kod imzası gerekir. Demo seed ve hesaplar üretime taşınmaz.
Kaynak `.env.example` yalnız şablondur. `config.example` açıklayıcıdır, otomatik okunmaz.

## Güncelleme
Kurum yayıncı sertifikası yoktur; otomatik güncellemenin imza denetimi devre dışı bırakılmaz. Bu imzasız yerel demo kurulumu elle uygulanır. SHA-256 manifest yayıncı kimliği kanıtı değildir.
Geri dönüş: uygulama ve sunucuyu durdurun, önceki uygulama paketini ve uygun yedeği ayrı doğrulama ortamında sınayın. Yeni migration sonrası eski yazılımla veri uyumluluğunu varsaymayın; veri üzerine otomatik restore yapılmaz.
