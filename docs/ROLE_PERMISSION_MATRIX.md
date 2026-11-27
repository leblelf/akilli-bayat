# Rol ve yetki matrisi — 2.11.0

Kaynak: `permissions.js`, `role-policy.js`, `object-access.js`. İzin ve nesne kapsamı her API işleminde birlikte zorunludur; yalnız düğme gizleme güvenlik değildir.

| Rol | Kayıt kapsamı | İşlem yetkisi | Yönetim |
| --- | --- | --- | --- |
| superAdmin | Tümü | Oluştur/düzenle/ata/arşivle; onay sırası yine zorunlu | Kullanıcı, rol, izin, birim, ayar, audit |
| president | Global | Rapor, tanımlı talep/içerik işlemleri, kendisine gelen onay | Teknik kullanıcı/rol/ayar yok |
| vicePresident | Sorumlu etkin müdürlük listesi | Atama, onay, kapsamlı rapor | Kapsam listesini kendisi genişletemez |
| manager | Kendi etkin müdürlüğü | Kayıt, personeline atama, sıralı onay, rapor | Kullanıcı/rol/ayar yok |
| staff | Kendi biriminde kendisine atanmış işler | Kendi işini oluştur/düzenle/başlat/not/ek/onaya gönder | Atama, onay, kullanıcı/rol/ayar yok |
| registry | Kendi müdürlüğü | Kayıt, düzenle, evrak/ek, onaya gönder | Sistem yönetimi yok |
| receptionist | Kendi biriminde kendi oluşturduğu başvuru | Yalnız başvuru kaydı | Evrak, onay, hesap yönetimi yok |
| readOnly | Kendi müdürlüğü | İzinli kayıt/rapor okuma | Yazma/CSV dışa aktarma yok |
| auditor | Kendi müdürlüğü | İzinli kayıt ve rapor okuma/dışa aktarma | Değişiklik yok; global audit erişimi yok |
| mukhtar | Yetkili mahalle talepleri | Minimum alanlı okuma | İç not/hesap yönetimi yok |
| citizen | Kendi işlemleri + izinli kamu içeriği | Mobil vatandaş işlemleri | Windows admin girişine kabul edilmez |

Rol politikası yönetici tarafından yalnız sunucunun rol tavanı içinde daraltılır/geri açılır. Mevcut açık oturumlara da uygulanır. Kullanıcı rol/görev alanı değişikliği oturum iptaline yol açar.

Onay/ret/arşivde yakın tarihli parola doğrulaması; sıradaki onaycı kontrolü ve kendi oluşturduğu kaydı onaylama yasağı vardır. Normal personel taslak kayıt açarken otomatik kendisine atanır. Birim/personel seçimi istemcide değiştirilse bile backend yabancı atamayı reddeder.

Yeni demo kurumsal hesaplar ilk parolayı değiştirmeden iş ekranlarına erişemez. Mevcut hesapların parolası güncellemede sıfırlanmaz. Demo seed gereken 9 kurumsal rolü içerir; muhtar ayrıca yöneticiden etkin mahalleyle oluşturulabilir.
