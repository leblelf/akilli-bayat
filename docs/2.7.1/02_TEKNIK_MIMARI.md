# Teknik mimari

- Windows: WPF, .NET 10, CommunityToolkit.Mvvm; mevcut MVVM ve ortak tema kaynakları korunur.
- API: Node.js, Express, Joi, Mongoose/MongoDB. Yetkiler sunucuda her istekte değerlendirilir.
- Kimlik: erişim/yenileme belirteçleri, sunucu oturum kaydı, MFA politikası; Windows kalıcı oturumu mevcut DPAPI deposunda API adresine göre ayrılır.
- Demo API: yalnız 127.0.0.1:4100. Demo MongoDB: yalnız 127.0.0.1:47117 / akilli_bayat_demo_v270. Kurulu uygulamanın 4000 bağlantısı ve veritabanı değiştirilmez.
- Harita: mevcut Google Maps ekranı korunur; yeni saha haritası yerel Leaflet 1.9.4 + WebView2 kullanır. Yetkilendirilmiş kayıtlar C# üzerinden aktarılır; tarayıcıya erişim belirteci verilmez.
- Dış harita zemini OpenStreetMap'tir; internet ve sağlayıcı kullanım koşulları gerekir. Yerel JS/CSS lisansı paketle gelir.

Yeni OperationRecord modeli kayıt + revizyon + onay + geçmişi aynı MongoDB belgesinde atomik değiştirir. Ayrı AuditLog ve bildirim kuyruğu yazımları çok belgeli transaction içinde değildir: beklenmeyen süreç kesilmesinde kuyruk/denetim uzlaştırması gerekir. Üretim kabulü öncesinde replica-set transaction/outbox sağlamlaştırması açık iştir.
