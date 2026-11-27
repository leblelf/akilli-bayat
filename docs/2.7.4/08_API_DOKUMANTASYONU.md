# Yeni API yüzeyi

## Genel arama

`GET /api/v1/admin/search` yalnız yetkili yönetim oturumu içindir. Mevcut `requests.read` / `operations.read` izinleri ve nesne kapsamları birlikte uygulanır. Yalnız izinli kayıtlar birleştirilir.

Parametreler: `search` (en fazla 120 karakter), `kind` (all, request veya sekiz işlem türü), `state` (all/waiting/active/completed/rejected/archived), `priority` (all/normal/high/critical), `assignment` (all/mine/unassigned/assigned), `department` (ObjectId), `neighborhood`, `from` (dahil ISO anı), `until` (hariç ISO anı), `sort` (newest/oldest/title), `page`, `limit` (1–50). Masaüstü seçilen bitiş tarihini ertesi günün yerel başlangıcına dönüştürüp UTC olarak gönderir.

`data` içinde `items`, `total`, `page`, `pages` döner. Satırlar yalnız kimlik, tür, numara, başlık, mahalle, müdürlük adı, talep sahibi adı, durum, öncelik ve oluşturulma tarihini taşır; telefon, e-posta ve kimlik doğrulama alanları taşımaz.

## Diğer yönetim uçları

Temel yol /api/v1. Yönetim uçları Bearer erişim belirteci, etkin oturum, rol, izin ve nesne kapsamı denetler. Kullanıcıdan gelen role/permissions alanı güven kaynağı değildir.

- POST /auth/reauthenticate — {password}; kritik işlem için 5 dakikalık yeniden doğrulama.
- GET /admin/operations/records — kind,status,search,department,assignedStaff,from,to,page,limit,sort. limit≤100.
- GET /admin/operations/options — izinli seçimler; telefon/e-posta içermeyen isim listeleri.
- POST /admin/operations/records — tür, başlık, açıklama, müdürlük, türe özgü details.
- GET/PATCH /admin/operations/records/:id — düzenlemede revision zorunlu.
- POST /admin/operations/records/:id/actions — action,revision,note; submit için approvers[], assign için department/assignedStaff.
- GET /admin/operations/summary — gerçek MongoDB toplulaştırmaları.
- GET /admin/operations/export.csv — rapor dışa aktarma izni; CSV formül enjeksiyonu kaçışı.
- GET/POST /admin/operations/records/:id/attachments — çok parçalı file; en fazla 10 ek.
- GET /files/:id/download — yalnız temiz taranmış, kapsam içi ek.
- GET/PUT /admin/role-policies[/role] — yalnız sistem yöneticisi; değişiklikte reason,confirmed,permissions.
- GET /admin/field-map — kapsam içi konumlar, toplam, truncated, regions. Üst sınır 5.000.
- POST /admin/field-map/regions — name ve kapalı [boylam,enlem] koordinat dizisi.
- DELETE /admin/field-map/regions/:id — yumuşak arşivleme.
- GET /admin/inbox — personelin kendi hedeflenmiş kutusu; page,limit≤100,unreadOnly. items,total,pages,unreadCount döner. Gelecekteki/iptal/silinmiş kampanyalar görünmez. İş kaydının güncel nesne kapsamı tekrar denetlenir.
- POST /admin/inbox/read — {ids:[...]}; 1–100 eşsiz bildirim kimliği. Tüm kimlikler kullanıcıya görünür olmalı; yabancı kimlik varsa 404 ve yazma yapılmaz. Aynı okundu işlemi tekrarlanabilir; ilk readAt korunur.
- POST/PATCH /admin/users[/id] — başkan yardımcısı için managedDepartments[] etkin müdürlük kimlikleri. Yetki değişikliğinde açık oturumlar iptal edilir.

Planlanmış yerel kutu mesajları zamanı geldiğinde okunabilir; bu API kampanyayı "push gönderildi" durumuna çevirmemektedir. Eski, iş referansı olmayan operation:* mesajları kapsam sızıntısını önlemek için personel kutusunda gösterilmez. Erişilemeyen işlerin yeni bildirimleri de gizlenir.

403 yetki/yeniden doğrulama, 404 erişilemeyen kayıt, 409 revizyon/durum çatışması, 423 karantina. İstemci hata mesajları Türkçedir. Mevcut API için kaynak rotaları ve önceki dokümantasyon geçerlidir.
