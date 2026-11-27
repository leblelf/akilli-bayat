# Rol ve yetki matrisi

| Rol | Veri sınırı | Yeni iş akışı |
|---|---|---|
| Sistem yöneticisi | Tüm kurum | Oluştur, düzenle, ata, arşivle, izin politikası |
| Başkan | Tüm kurum | İncele ve sıradaki onayı ver |
| Başkan yardımcısı | managedDepartments listesi | İncele, kapsam içi yönlendir, sıradaki onay |
| Müdür | Kendi müdürlüğü | Oluştur/düzenle/ata/onaya gönder/onayla |
| Personel | Kendi müdürlüğünde kendine atanmış | Başlat, izinli alanları düzenle, not ve onaya gönder |
| Danışma | Kendi oluşturduğu, kendi müdürlüğündeki başvuru | Başvuru kaydet |
| Evrak kayıt | Kendi müdürlüğü | Kaydet, düzenle, ek yükle, onaya gönder |
| Salt-okunur | Kendi müdürlüğü | Görüntüle |
| Denetçi | Kendi müdürlüğü | Görüntüle ve rapor dışa aktar |

Muhtar/vatandaşın eski kapsam kuralları korunur. Vatandaş admin girişini kullanamaz. Dinamik politika izin üst sınırını aşamaz; '*' yalnız sistem yöneticisidir. Bir kaydın oluşturucusu kendi kaydını onaylayamaz. Ardışık onay sırası ve güncel revizyon zorunludur.

Testler nesne kapsamı, doğrudan kimlik erişimi, sorgu alanıyla kapsam genişletme ve açık oturumda politika değişikliğini kapsar. Kurumsal matris onayı henüz yoktur.
