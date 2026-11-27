# Belediye sunum senaryosu

2.7.4 menü notu: Saha Haritası için **Harita Merkezi**, gelen/giden evrak için **Evrak Merkezi**, İş Görevleri için **Görev Merkezi** açılır ve üstteki ilgili sekme seçilir. Hayvan, veteriner, tarım ve turizm kayıtları da kendi hizmet merkezlerinde bulunur. Aynı hizmete ait vatandaş yayınları ayrı sekmede korunur. Mevcut senaryoların kayıt ve onay adımları değişmemiştir.

1. AkilliBayatDemo.exe ile açın; DEMO — ÖRNEK VERİ şeridini gösterin. Yerel hesap dosyasındaki ilgili hesabı kullanın; parolaları projeksiyonda göstermeyin.
2. Başkan hesabı: demo.02@bayat.example.invalid. Genel Bakış'ın 200 talebe dayanan sayıları, grafikleri ve Saha Haritası'nı gösterin.
3. Evrak kayıt: demo.34@bayat.example.invalid. Gelen Evrak'ta yeni yazı açın, açıklama ve kurum/tarih/gizlilik doldurun; kaydedip düzenleyin. İsterseniz güvenli örnek PDF ekleyin; AV yoksa karantina uyarısını açıklayın.
4. Onaya Gönder: Yazı İşleri müdürünü ilk, başkanı ikinci onaycı seçin.
5. Yazı İşleri müdürü: demo.09@bayat.example.invalid. Kendi müdürlüğünde evrakı açın, parolayla doğrulayıp onaylayın. Başkan hesabıyla son onayı verin. Tamamlandı ve işlem geçmişini gösterin.
6. Sistem yöneticisi: demo.01@bayat.example.invalid. İş Görevleri'nde yeni görev açın; Fen İşleri ve o birimin personelini seçin.
7. Fen İşleri personeli: demo.19@bayat.example.invalid. İşi Başlat ve not ekle; Fen İşleri müdürüne onaya gönderin.
8. Fen İşleri müdürü: demo.04@bayat.example.invalid. Onaylayın; liste/KPI ve CSV'ye sonucu yansıtın.
9. Başkan yardımcısı: demo.03@bayat.example.invalid; yalnız ilk altı örnek müdürlüğün kayıtlarını görür. Başka müdürlüğe doğrudan erişim API'de reddedilir.
10. Sistem yöneticisiyle Rol ve Yetkiler ekranında bir rolün izinlerini daraltıp geri yüklemeyi gösterebilirsiniz. Gerekçe ve açık onay gerekir.

İnternetsiz: demo giriş, DB kayıtları, iş akışı, arama ve CSV çalışır. Harita zemini, resmî site, dış e-posta/SMS/push ve merkezi üretim sunucusu çevrimdışıymış gibi sunulmaz.
