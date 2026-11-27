# Mevcut rol ve yetki matrisi — 2.6.0 (tarihsel arşiv; güncel kabul raporu değildir)

Kaynak: `backend/src/middleware/permissions.js` ve `utils/object-access.js`. İstemcinin gönderdiği rol/izin beyanı yetki vermez. Aşağıdaki tablo **mevcut davranışı** anlatır; talep edilen ileri rol modelinin tamamlandığı anlamına gelmez.

| Rol | Talep kapsamı | Yazma/atama | Hesap ve sistem yönetimi |
| --- | --- | --- | --- |
| Süper yönetici | Tüm kayıtlar | Tüm yönetim işlemleri | Hesap/rol/müdürlük/mahalle/sistem/audit |
| Belediye başkanı | Global | Atama, durum, not, vatandaş ve içerik yönetimi; rapor | Teknik hesap/rol/sistem yönetimi yok |
| Başkan yardımcısı | **Şu an global** | Başkanla aynı mevcut operasyon izinleri | Teknik hesap/rol/sistem yönetimi yok; sorumlu müdürlük kısıtı henüz yok |
| Müdür | Kendi etkin müdürlüğü | Kendi müdürlüğünde atama/durum/not; kendi içerik kapsamı, rapor | Kullanıcı rolü veya sistem ayarı değiştiremez |
| Personel | Kendi müdürlüğünde kendisine atanmış talep | Görevi başlat/tamamla, iç not/açık mesaj; atama ve öncelik değiştiremez | Yok |
| Muhtar | Yetkili kayıtlı mahalle | Talep okuma; iç not ve gereksiz vatandaş iletişimi maskelenir | Mahallesini profilinden değiştirerek kapsam genişletemez |
| Vatandaş | Kendi başvuruları ve izin verilen kamu içeriği | Başvuru, kendi profil/tercihleri ve ilgili kişisel işlemler | Windows admin girişi yok |

Dosya erişimi ayrıca kayıt sahibi/bağlı talep kapsamına ve tarama durumuna bağlıdır. İçerik hedef kitle, yayın durumu ve tarihe göre filtrelenir. Rol/parola/görev alanı değişikliği ilgili oturumları iptal edebilir.

**Eksikler:** Dinamik yönetilebilir izin profilleri, danışma/salt-okunur roller, başkan yardımcısı sorumlu müdürlükleri ve kritik işlemlerde adım yükseltme doğrulaması. Bunlar canlı rol dağıtımından önce kurumla netleştirilmelidir.
