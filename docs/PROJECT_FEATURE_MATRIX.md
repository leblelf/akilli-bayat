# Özellik envanteri — 28 Ekim tarihsel incelemesi

Güncel 2.11.0 kabulü için PROJECT_COMPLETION_REPORT.md ve KNOWN_ISSUES.md kullanın. Aşağıdaki tablo tarihsel kayıttır; sonradan eklenen özellikleri kapsamaz.

28 Ekim 2026. Mevcut çalışan yapı korunarak güvenlik ve gerçek veri akışları geliştirildi. Sonraki açık kullanıcı isteğiyle bu bilgisayardaki kurulu uygulama 2.5.0'a güncellendi ve geçerli kayıtlı oturum korundu; işlem ve yedekler LOCAL_UPDATE_2_5_0.md içindedir. “API çalışıyor” o modülün bütün ekranları ve üretim entegrasyonları tamamlandı demek değildir.

| Özellik | İstemci / API / model | Roller ve gerçek davranış | Durum ve kalan |
|---|---|---|---|
| Vatandaş kayıt/giriş | PWA; auth/citizen; User/AuthSession | citizen, gerçek kayıt ve token | API+DOM testi geçti. Telefon/e-posta doğrulama ve native kalıcı kasa eksik |
| Admin giriş/beni hatırla | WPF; auth/admin; DPAPI+AuthSession | Kurumsal roller; HTTPS, refresh, politika | Uygulandı; auth testleri geçti. Gerçek ortam/MFA kabulü gerekli |
| MFA/reset/cihazlar | WPF güvenlik + auth; AuthChallenge | TOTP/recovery/session owner, tek kullanımlık reset | API testli. SMTP ve üretim kurtarma operasyonu dış yapılandırma |
| Profil/parola/hesap kapatma | Her iki istemci; profile; User | Kendi hesabı; scope değişmez; tokenlar iptal | API testli, temel PWA/WPF akışı. Native cihaz kabulü yok |
| Talep oluşturma | PWA sihirbaz; requests; MunicipalityRequest | Giriş yapan citizen kimliği, idempotent client ID | Gerçek form/konum/dosya/takip, DOM+API testli. Offline gönderim sahte başarı üretmez |
| Takip/iptal/değerlendirme | PWA; requests/my, :id, tracking, rating | Sahibi; anonim takip kapalı | API testli; gerçek geçmiş UI. Çok sayfa/not/ek işlem UX'i kısmi |
| Atama/durum/iç not/açık mesaj | WPF talepler; admin/requests | Birim/görev/mahalle nesne kapsamı | API/RBAC testli; staff payload ve muhtar detay düzeltildi. Tüm filtre/pagination kısmi |
| Görevler | WPF Kanban/tablo; admin/requests | İzinli taleplerden gerçek görev | Kart açma/arama var. Bağımsız görev modeli, sürükle-bırak/ileri akış yok |
| Dashboard | WPF; admin/dashboard | Her rol kendi scope sayımlarını görür | KPI/trend/mahalle/son talepler gerçek. Ayrı başkan/müdür/personel/muhtar özel analitik ve bazı drill-down eksik |
| Personel/rol | WPF; admin/users; User/Department | superAdmin; etkin birim/mahalle zorunlu | Ekle/düzenle+WPF smoke geçti, maskeli parola, yetki değişiminde oturum iptali. Muhtar mahalle seçici ve test eklendi; pagination/performans kısmi |
| Vatandaş yönetimi | WPF; admin/citizens; User | Rol kapsamlı minimum liste, yetkili yazma | Ekle/detay/düzenle/boş iletişim/filtre WPF smoke geçti. İleri rapor/pagination kısmi |
| Müdürlük | WPF; admin/departments; Department | superAdmin yazma; kapsamlı okuma | API CRUD ve UI oluştur/seç/düzenle/onaylı sil var; WPF kaydet testi geçti. Müdür atama ve performans UI'si eksik |
| Mahalle/sokak | WPF; admin/neighborhoods; Neighborhood | Yetkili yönetim | Kalıcı CRUD ve kaynak katalog import testli; 5 mahalle/384 sokak kaynak dosyası mevcut. Google Maps'ten izinsiz toplu kopyalama yapılmadı |
| Harita | WPF WebView2 + dış Google Maps | Bayat merkezi 40.642577,34.258556 | URL/koordinat C# testi; gerçek görsel bağlantı kullanıcı ağına bağlı. Clustering/heatmap/poligon yok |
| Duyuru/haber/hizmet | WPF+PWA; content; ContentItem | Editör/yayın izni, hedef kitle filtresi | Kalıcı CRUD, gerçek arama/durum filtresi, kaynak, taslak/yayın. Tam medya/ek editörü ve önizleme kısmi |
| Etkinlik | Ortak içerik editörü; ContentItem event | Yayın görünürlüğü | Genel kayıt çalışır. Takvim, kontenjan/katılımcı yönetimi eksik |
| Belediye kaynakları | WPF Belediye Bilgileri, PWA Hizmetler; MunicipalitySite | Kamu okuma, superAdmin sync | Önceki entegrasyon korunur: 61 kaynak içerik/83 bağlantı. Allowlist ve idempotency testli; canlı tekrar eşitleme yapılmadı |
| Hayvan/tarım/turizm/eczane | Ortak içerik sayfaları; ContentItem türleri | Yetkili editör/kamu yayın | Kalıcı ortak kayıt var. Tür bazlı tam form, canlı hava/ürün fiyatı, doğrulanmış eczane sağlayıcısı eksik |
| Anket | ContentItem survey + SurveyResponse | Görünür anket, tek vatandaş katılımı API | Güvenlik API testli; tam soru editörü, yanıt UI'si ve sonuç karşılaştırmaları henüz eksik |
| Dosya yükle/indir/sil | WPF detay+PWA gönderim; File özel disk | Kayıt sahibi/rol scope, clean şartı | Gerçek kayıt/MIME/boyut/AV karantina/soft-delete testli. AV dış servis, native cihaz ve kota/CDR iyileştirmesi gerekli |
| Uygulama içi bildirim | WPF kuyruk, PWA inbox; NotificationCampaign/Receipt | Hedef+tercih, durum olayı, okundu | Gerçek kalıcı/idempotent API testli. Hedef seçici UI ve dış push worker tam değil |
| E-posta/SMS/push | SMTP reset adaptörü; cihaz kayıt modeli | Sırlar sunucuda | Reset provider gerekli; push/SMS gerçek teslim entegrasyonu yok. Sahte sent/success yok |
| Sistem ayarları | WPF; admin/settings; SystemSettings | superAdmin | Kurum/contact/kategori kaydet/yeniden yükle gerçek ve testli. Secret/roller/backup sahte formdan yönetilmez |
| Rapor/CSV | WPF; reports/summary ve export.csv | Yönetici/birim scope | Gerçek özet+CSV, tarih/formül/audit testi. Özel PDF/yazdırma ve ileri raporlar eksik |
| Audit | WPF; AuditLog | superAdmin | İş/auth/dosya/export olayları, gerçek liste/arama. WORM/SIEM ve ileri pagination kısmi |
| Yardım/güncelleme | WPF rehber+UpdateService | Kullanıcı onayı, güvenilir kaynak | Sahte destek/görev toast'ları kaldırıldı. İmza/hash/ACL var; imzalı installer/gerçek update testi dış gereksinim |
| Tema/design system | WPF merkezi fırça/stil, PWA tema | Cihaz tercihi | Kaynak uygulandı, PWA tema DOM testi. Bütün ekranların kontrast/DPI/erişilebilirlik kabulü yapılmadı |
| Android/iOS | Mevcut PWA | citizen | Native proje, imzalı APK/AAB/IPA, Keychain/Keystore/biometri/mağaza dağıtımı yok |
| CI/migration/dağıtım | .github/workflows, index preview/apply, docs | Operatörün staging/onay süreci | Kaynak hazır; GitHub CI, canlı migration/backup restore/secret rotation uygulanmadı |

## Sonuç

Güvenlik ve temel ortak veri akışlarında somut, testli ilerleme vardır. Bütün ekranlar/etkileşimler/native mobil/üretim operasyonları tamamlanmış değildir. UI boşlukları ve durumları UI_INTERACTION_AUDIT.md; gerçek test kapsamı TEST_REPORT.md; üretim engelleri SECURITY_DEPLOYMENT_CHECKLIST.md içindedir.
