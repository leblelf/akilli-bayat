# Akıllı Bayat — GitHub üzerinden uygulama güncelleme

## 2.6.0 güvenlik ve teslim notu

Bu teknik teslim GitHub'a yayımlanmadı ve installer dijital imzalı değildir. Otomatik güncelleme için **zorunlu SHA-256 özeti, geçerli Authenticode imzası/zinciri ve kurum tarafından ayrı kanaldan tanımlanmış `AKILLI_BAYAT_UPDATE_SIGNER_SHA256` sertifika pini** gerekir. Bunlar olmadan uygulama kurulumu reddeder. Güvenlik denetimleri kaldırılarak veya kapatılarak yayın yapılmamalıdır. Güncel kurulum/test/geri dönüş adımları `docs/DEPLOYMENT_GUIDE.md` içindedir. Aşağıdaki yayın adımları ancak bu ön koşullar tamamlandığında uygulanır.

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
SHA-256 özeti zorunludur. Uygulama indirmeden sonra bu özeti ve güvenilir
yayıncı imzasını doğrular; doğrulama eksikse kuruluma geçmez.
