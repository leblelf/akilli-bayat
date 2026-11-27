# GitHub yayın kontrol listesi — 2.11.0
- [x] Mevcut depo ve main dalı tespit edildi; geçmiş korunuyor.
- [x] Remote: https://github.com/leblelf/akilli-bayat.git (mevcut PUBLIC depo). Görünürlük değiştirilmez.
- [x] Git geçmişi Gitleaks 8.30.1 ile redakte tarandı: 0 bulgu.
- [x] Sırlar/oturum/yedek/runtime/derleme çıktıları .gitignore ile korunuyor.
- [x] .env.example ve config.example gerçek sır içermez.
- [ ] Çalışma ağacı + yayın için seçilen dosyalarda redakte tarama ve elle inceleme.
- [ ] Son staged diff, kişisel veri, binary ve kaynak bağımlılık kontrolü.
- [ ] Mevcut remote'a fast-forward commit/push; force-push yok.
- [ ] Yayın commit kimliği ve uzaktaki doğrulama.
- [ ] Kaynak, test kanıtı, belgeler, anonim ekranlar, sürüm notları teslim manifestinde.

Özel demo hesap dosyaları, kurulu profil/oturum, gerçek yüklenen dosyalar ve DB yedekleri hiçbir koşulda yayın içeriği değildir. İmzalanmamış kurulumu üretim otomatik güncellemesi diye yayınlamayın.
