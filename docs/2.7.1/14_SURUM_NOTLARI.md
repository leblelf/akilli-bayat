# 2.7.1 demo sürüm notları — 10 Kasım 2026

2.7.0 üzerine: personel Bildirimlerim ekranı ve üst zil sayacı, kalıcı okundu/sayfa işlemi, yetki denetimli ilgili kayda geçiş, başkan yardımcısı çoklu müdürlük formu, kapalı/kesişmeyen alan doğrulaması. Harita görünümü gizlenince eski veriler temizlenir ve geciken istek sonuçları düşürülür. Personel düzenlemede değişmeyen e-posta tekrar gönderilmez; ayrılmış demo adreslerinin diğer alanları düzenlemeyi engellemesi giderildi.

Demo kimliği/veritabanı v270 olarak korunur; bu bir şema sıfırlama değildir. Paketleme sürüm numarasını ve belge klasörünü projeden alır. Önceki teslim paketine ve kurulu 2.6.1 gerçek uygulamaya dokunulmaz.

2.6.1 kaynak/exe yedeği alındı. Yeni kaynaklar mevcut projeye eklendi; eski kurulu exe ve gerçek veri dizini değiştirilmedi.

Eklenenler: OperationRecord/Counter, tür doğrulama, kayıt/özet/CSV rotaları, sıralı onay ve reauth, revizyon çatışma denetimi, RolePolicy, FieldMap/MapRegion, evrak ekleri, demo seed/başlat/durdur/reset, WPF OperationsView/OperationFormWindow/RolePolicyWindow/FieldMapView, yeni API modelleri ve testler.

Değişen ortak alanlar: rol listesi, başkan yardımcısı nesne kapsamı, oturum kullanıcı DTO'su, uygulama menüsü ve tema paleti, demo API doğrulaması, çıkışta yeni kayıtların temizlenmesi, paket filtreleri. Önceki kullanıcı değişiklikleri korunur; sürüm boyunca git reset/checkout veya gerçek veritabanı temizliği yapılmadı.

SYSLIB0057 uyarısı devam eder. Authenticode PE imzası doğrulamasını körlemesine X509CertificateLoader ile değiştirmek doğru olmadığından güvenlik denetimi korunmuştur. Modern WinTrust sertifika çıkarma geçişi ve gerçek imzalı test ayrı iştir; uyarı susturulmamıştır.
