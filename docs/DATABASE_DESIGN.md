# Veritabanı tasarımı — 2.11.0

MongoDB/Mongoose korunur. SQL tablosu/FK varmış gibi raporlanmaz: koleksiyon anahtarı `_id`, ilişkiler ObjectId + uygulama düzeyinde kapsam/varlık doğrulamasıdır.

| Alan | Koleksiyonlar | İlişki / kısıt |
| --- | --- | --- |
| Kimlik | users, departments, neighborhoods, rolepolicies | Kullanıcı birimi, yönetilen birimler, mahalle; benzersiz e-posta/telefon/kod/rol |
| Güvenlik | authsessions, refreshtokens, authchallenges | Kullanıcı/oturum, hash token, TTL, authVersion |
| İşler | municipalityrequests, operationrecords, operationcounters | Vatandaş/birim/personel, benzersiz takip/kayıt no, revision ve geçmiş |
| Yayın | contentitems, municipalitysites, mapregions | Tür/yayın/hedef, kaynak URL, silinme/harita alanı |
| İletişim | notificationcampaigns, notificationreceipts, citizendeliveries | Olay anahtarı, kullanıcı/mesaj okundu benzersizliği |
| Randevu | bookingslots, bookingclaims, bookingpolicies | Slot kapasitesi; vatandaş/zaman benzersiz claim; birim politikası |
| Vatandaş hesabı | citizenverifications, citizenavatars, passkeys, passkeychallenges, webpushsubscriptions | Sahiplik, OTP/challenge TTL, benzersiz avatar/endpoint hash |
| Diğer | files, auditlogs, surveyresponses, systemsettings, privacytickets, demopayments | Özel dosya/sahip, denetim, anket+vatandaş unique, ayar key, yalnız demo ödeme |

Toplam 30 uygulama koleksiyonu. Migration 001: 29 koleksiyon / 86 şema indeksi; migration 002: mapregions / 1 indeks. MongoDB'nin otomatik `_id` indeksleri ayrıca vardır. Migration kayıt/kilit koleksiyonları teknik metaveridir.

## Veri kuralları

- Joi HTTP sınırında bilinmeyen alanları ve operatör girişlerini reddeder; model enum/boyut/sayı kısıtları ikinci katmandır.
- Atama hedefi etkin ve aynı müdürlükte olmalıdır; yabancı vatandaş/iş/dosya sahipliği kontrol edilir.
- Personel oluşturduğu işte otomatik kendisine atanır; başka personele atama ayrı yetkidir.
- Başvuru, kullanıcı ve çoğu yönetim kaydı soft-delete/pasifleştirilir; geçmiş kaybolmaz. Evrak arşivlenir, onaydaki/tamamlanan kayıt serbestçe değiştirilemez.
- Şema enum/indexleri SQL FK değildir; doğrudan DB yöneticisinin yazdığı veriler API doğrulamasını atlayabilir. Üretim DB yazma yetkileri dar tutulmalıdır.
- Çok-belgeli audit/bildirim tesliminin kesinti anında tam atomikliği henüz kanıtlanmış değildir. Bu durum açık risk olarak raporlanır.

Ayrıntılı yürütülebilir tanım: `backend/src/models/`, `backend/src/validation/`, `backend/src/migrations/`.
