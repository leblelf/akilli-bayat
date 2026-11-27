# Ortak API sözleşmesi (v1)

Kök `/api/v1`; eski istemciler için `/api` alias'ı korunur. JSON `{success:true,data,...meta}`; hata `{success:false,message,code,errors?}`. 401 oturum, 403 yetki/politika, 404 görünür kayıt yok, 409 çakışma, 413 büyük dosya, 415 içerik türü, 423 karantina, 429 sınır. Her yanıt X-Request-ID ve no-store taşır.

Yetkili istek `Authorization: Bearer <accessToken>` kullanır. Refresh yalnız gövdede; log veya URL'ye yazılmaz. JWT tek başına yeterli değildir: DB'de etkin session ve kullanıcı politikası da doğrulanır. Giriş sonucu normalde `{user,accessToken,refreshToken}`, MFA varsa `{mfaRequired,challengeToken,expiresIn}`.

| Rota | İşlem / yetki |
|---|---|
| GET health | Anonim, dar sağlık yanıtı |
| POST auth/citizen/register, auth/citizen/login | Vatandaş; rol istemciden alınmaz |
| POST auth/admin/login | Kurumsal giriş, ortak brute-force/MFA politikası |
| POST auth/refresh-token, auth/logout | Refresh body; rotation/revocation |
| GET auth/me, auth/security, auth/sessions | Kendi hesabı/oturumları |
| DELETE auth/sessions/:uuid; POST auth/logout-all | Kendi cihazları; başkasının UUID'siyle işlem yok |
| POST auth/mfa/enroll, confirm, disable, verify | Parola/TOTP/challenge; tek kullanımlık recovery |
| POST auth/forgot-password, reset-password | Gerçek SMTP gereği, token hash/expiry/one-use |
| GET/PATCH profile; PATCH profile/password; DELETE profile | Kendi profil/parola; muhtar scope değişemez; hesap kapatma citizen |
| GET public/home, public/content, public/content/:id, public/municipality | Yalnız genel kitlede yayındaki/geçerli içerik |
| GET citizen/content, citizen/content/:contentId | Kimlikli vatandaşın hedef kitlesi, özel staff içeriği değil |
| POST requests; GET requests/my, requests/:id, requests/tracking/:number | Talep sahibi veya açık kurumsal nesne kapsamı. Takip numarası anonim anahtar değildir |
| DELETE requests/:id; POST requests/:id/rating | Sahibi; izinli durumlarda iptal/değerlendirme |
| GET/PATCH citizen/preferences, POST/DELETE citizen/devices | Kendi tercih/cihazı |
| GET/POST/DELETE citizen/favorites[/:contentId], POST citizen/surveys/:surveyId/respond | Görünür içerik, tekil katılım |
| GET citizen/notifications | Hedef+tercih kapsamlı minimal inbox, isRead/readAt |
| POST citizen/notifications/:id/read, citizen/notifications/read-all | Kullanıcıya ait receipt, idempotent |
| GET/POST requests/:requestId/attachments | Kapsamlı liste / multipart `file` (JPG/PNG/PDF, ≤10 MB) |
| GET files/:id, files/:id/download; DELETE files/:id | Metadata/attachment/soft-delete; clean tarama olmadan indirme yok |
| GET admin/dashboard, admin/requests, admin/requests/:id | Rol/birim/atanan görev/mahalle kapsamında |
| PATCH admin/requests/:id | İzinli alan+geçiş, atama doğrulaması; note iç, citizenMessage açık |
| GET/POST/PATCH/DELETE admin/users, admin/citizens, admin/departments, admin/neighborhoods | Merkezi izin matrisi; yazma yetkisi rota/role göre. Liste minimum DTO |
| POST/DELETE admin/neighborhoods/:id/streets[/:streetId] | Kayıtlı mahalle altındaki sokak; ID doğrulama |
| GET/POST/PATCH/DELETE admin/content[/:id] | Editörün scope/yayın/acil yetkisi |
| GET/POST admin/notifications | Hedef yetkisi+kritik onay; local-outbox, gerçek push değildir |
| GET admin/reports/summary, admin/reports/export.csv | Yetki kapsamlı gerçek toplulaştırma, CSV kişisel bilgi içermez |
| GET/PATCH admin/settings | superAdmin; kurum, contact, kategori, appearance, retentionDays. Secret yok |
| GET admin/audit-logs | superAdmin, filtreli/sınırlı audit |
| POST admin/municipality/sync | superAdmin, resmî kaynak allowlist ve dar rate limit |

Liste parametreleri sayfalanır ve whitelist ile doğrulanır; her rota aynı parametreleri kabul etmez. Tam doğrulama kaynağı `backend/src/validation` ve rota şemalarıdır. `meta` sayfa/limit/toplam taşır; istemci bu bilgiyi yok sayıp ilk sayfayı bütün veri saymamalıdır. WPF'nin bazı listelerinde bu UI henüz eksiktir.

Sistem ayar DTO'su: `{municipalityName,contact:{phone,email,address},categories:[{key,label}],appearance:{defaultTheme,pageSize},retentionDays}`. Retention yalnız politika kaydı; otomatik silme yoktur. Rapor CSV `from/to` ISO tarih filtreleri, `Tür;Alan;Adet` başlığı kullanır.

Bu belge uygulanmış rotaları özetler, bütün modüllerin tamamlandığı iddiası değildir. Tür bazlı form, push teslimi, native mobil, heatmap ve özel PDF raporları için özellik envanterine bakın.
