# Yedek ve geri yükleme

Yerel demo/test için resmî MongoDB Database Tools ile arşiv + özel dosya yedeği uygulanır. Yedekler parolaların hashlerini ve kişisel veriyi içerebilir; GitHub'a ve sunum klasörüne konulmaz. Windows dizini kullanıcı/SYSTEM erişimiyle sınırlandırılır.

## Yerel araç

Node/Express ve yazan tüm işçileri durdurun; MongoDB açık kalsın. Demo başlatıcısı her ikisini birlikte kapattığı için gerektiğinde yalnız sahipliği doğrulanmış demo MongoDB ayrı bakım sürecinde açılmalıdır. Aktif sistemde yalnızca bir bayrak vermek tutarlı yedek sağlamaz.

```powershell
$env:LOCAL_BACKUP_MONGODB_URI='mongodb://127.0.0.1:47117/akilli_bayat_demo_v270'
$env:LOCAL_BACKUP_DIRECTORY='C:\\KurumYedekleri\\yeni-demo-yedegi'
$env:LOCAL_BACKUP_STORAGE_DIRECTORY='C:\\Kurulum\\demo\\.runtime\\private-storage'
$env:MONGODB_TOOLS_DIRECTORY='C:\\MongoDB-Tools\\bin'
$env:CONFIRM_WRITERS_STOPPED='yes'
node backend/src/scripts/local-backup.js backup
# Geri yükleme: yalnız YENİ akilli_bayat_restore_* DB ve YENİ dosya dizini:
$env:LOCAL_BACKUP_MONGODB_URI='mongodb://127.0.0.1:47117/akilli_bayat_restore_kabul'
$env:LOCAL_BACKUP_STORAGE_DIRECTORY='C:\\KurumYedekleri\\yeni-kabul-dosyalari'
node backend/src/scripts/local-backup.js restore
```

Örnek yolları gerçek bakım alanına uyarlayın; üst dizinler önceden bulunmalı. Var olan yedek/dosya dizini veya dolu hedef DB üzerine yazılmaz. Kaynak DB ile aynı DB'ye geri yükleme yasaktır. Symlink/junction ve dosya yolu kaçışı reddedilir. SHA-256, dosya boyutu ve geri gelen koleksiyon kayıt sayıları doğrulanır. Başarısız kısmi hedef kabul edilmez, kendiliğinden silinmez.

## Test

`backend/test/backup-restore.test.js` geçici MongoDB'ye BSON ilişkileri/tarihleri/indeksleri/migration ledger'ı ve PDF örneği koyar; gerçek mongodump/mongorestore ile yeni DB'ye döner. Alanlar, kayıtlar, indeks sırası/özellikleri ve dosya baytları karşılaştırılır; bozuk arşiv, dolu hedef ve kaynak üzerine yazma reddedilir. Gerçek kullanıcı DB'si test hedefi değildir.

## Üretim

Yerel yardımcı üretim kimlik bilgili/uzak URI kabul etmez. Kurum için TLS, en az yetkili backup hesabı, şifreli/değiştirilemez ayrı kopya, anahtar saklama, saklama süresi, RPO/RTO ve düzenli izole geri yükleme kabulü gerekir. Replika kümesi/continuous backup veya yazma durdurma stratejisi kurumca seçilir. DB arşivi tek başına özel dosya ve güvenlik şifreleme anahtarını içermez; bunlar ayrı güvenli geri dönüş planında korunur. Kaynak: [MongoDB restore davranışı](https://www.mongodb.com/docs/database-tools/mongorestore/).
