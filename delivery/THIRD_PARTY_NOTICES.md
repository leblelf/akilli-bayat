# Üçüncü taraf bileşenler

Bu paket üçüncü taraf bileşenlerin mülkiyetini devretmez. Her bileşen kendi lisansına tabidir.

- .NET 10 Windows Desktop çalışma zamanı: Microsoft/.NET Foundation. Lisans ve bildirim metinleri bu klasördeki `dotnet-*` dosyalarındadır.
- CommunityToolkit.Mvvm 8.4.0: MIT; lisans ve üçüncü taraf bildirimleri eklenmiştir.
- Microsoft.Web.WebView2 1.0.4314.35 SDK: Microsoft lisansı ve NOTICE dosyası eklenmiştir. WebView2 Runtime bu pakete dahil değildir; Microsoft'un resmî dağıtım ve lisans koşullarına tabidir.
- Backend ve test JavaScript bağımlılıkları: `backend/package.json` ve `backend/package-lock.json` kaynak arşivindedir. `node_modules` dağıtılmaz; `npm ci` lisans dosyalarıyla birlikte bağımlılıkları kurar. Kilit dosyasındaki bileşen/lisans bilgileri teknik sorumlu tarafından incelenmelidir.
- Inno Setup kullanılarak kurulum paketi üretilir; derleyici teslim paketine dahil edilmez.

Akıllı Bayat marka/logo kullanımı ve kurum adına yayınlama yetkisi kurumun onayına tabidir. Kaynak kod için ayrıca bir mülkiyet/teslim sözleşmesi veya genel açık kaynak lisansı uydurulmamıştır.
