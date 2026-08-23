# Akıllı Bayat — GitHub üzerinden uygulama güncelleme

Windows uygulaması güncellemeleri doğrudan aşağıdaki deponun **Releases**
bölümünden denetler:

`https://github.com/leblelf/akilli-bayat/releases`

## Yeni sürüm yayınlama

1. Uygulamanın sürümünü `AkilliBayatAdmin.csproj` ve
   `installer/AkilliBayatAdmin.iss` içinde artırın. Örnek: `2.1.1`.
2. Uygulamayı yayınlayın ve Inno Setup paketini derleyin.
3. GitHub deposunda **Releases > Draft a new release** ekranını açın.
4. Etiketi sürümle aynı yazın. Örnek: `v2.1.1`.
5. Oluşan `AkilliBayatAdminSetup-2.1.1.exe` dosyasını Release varlığı olarak
   ekleyin.
6. Sürüm notlarını yazın ve **Publish release** seçeneğini kullanın.

Draft veya prerelease sürümleri normal kullanıcılara gösterilmez. Release
yayınlandıktan sonra kullanıcı uygulamada **Yardım > GitHub'da Güncelleme Ara >
İndir ve Otomatik Güncelle** adımlarını kullanır. Kurulum dosyası otomatik
indirilir; uygulama kapanır, mevcut kurulumun üzerine güncellenir ve yeniden
açılır. Oturum ve "Beni Hatırla" bilgileri korunur.

## Kabul edilen kurulum dosyası adları

- `AkilliBayatAdminSetup-2.1.1.exe` (önerilen)
- `AkilliBayatAdmin-Guncelleme-2.1.1.exe`
- `AkilliBayatAdminSetup.exe`

Sürüm etiketi ile uygulama sürümü aynı olmalıdır. GitHub Release varlığının
sağladığı SHA-256 özeti mevcutsa uygulama indirme sonrasında bu özeti otomatik
doğrular.
