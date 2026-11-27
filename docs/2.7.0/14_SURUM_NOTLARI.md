# 2.7.0 demo sürüm notları

2.6.1 kaynak/exe yedeği alındı. Yeni kaynaklar mevcut projeye eklendi; eski kurulu exe ve gerçek veri dizini değiştirilmedi.

Eklenenler: OperationRecord/Counter, tür doğrulama, kayıt/özet/CSV rotaları, sıralı onay ve reauth, revizyon çatışma denetimi, RolePolicy, FieldMap/MapRegion, evrak ekleri, demo seed/başlat/durdur/reset, WPF OperationsView/OperationFormWindow/RolePolicyWindow/FieldMapView, yeni API modelleri ve testler.

Değişen ortak alanlar: rol listesi, başkan yardımcısı nesne kapsamı, oturum kullanıcı DTO'su, uygulama menüsü ve tema paleti, demo API doğrulaması, çıkışta yeni kayıtların temizlenmesi, paket filtreleri. Önceki kullanıcı değişiklikleri korunur; sürüm boyunca git reset/checkout veya gerçek veritabanı temizliği yapılmadı.

SYSLIB0057 uyarısı devam eder. Authenticode PE imzası doğrulamasını körlemesine X509CertificateLoader ile değiştirmek doğru olmadığından güvenlik denetimi korunmuştur. Modern WinTrust sertifika çıkarma geçişi ve gerçek imzalı test ayrı iştir; uyarı susturulmamıştır.
