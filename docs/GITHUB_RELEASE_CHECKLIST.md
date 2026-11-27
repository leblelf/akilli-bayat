# GitHub yayın kontrol listesi — 2.11.0
- [x] Mevcut depo ve main dalı tespit edildi; geçmiş korunuyor.
- [x] Remote: https://github.com/leblelf/akilli-bayat.git (mevcut PUBLIC depo). Görünürlük değiştirilmez.
- [x] Git geçmişi Gitleaks 8.30.1 ile redakte tarandı: 0 bulgu.
- [x] Sırlar/oturum/yedek/runtime/derleme çıktıları .gitignore ile korunuyor.
- [x] .env.example ve config.example gerçek sır içermez.
- [x] Çalışma ağacı + yayın için seçilen dosyalarda redakte tarama ve elle inceleme: 0 bulgu.
- [x] Son staged diff, kişisel veri, binary ve kaynak bağımlılık kontrolü.
- [x] Mevcut remote'a fast-forward commit/push; force-push yok.
- [x] Yayın commit kimliği ve uzaktaki doğrulama: `6d2d0c35609e03f368c80b70123eda094809cf71`.
- [x] Kaynak, test kanıtı, belgeler, anonim ekranlar ve sürüm notları teslim kapsamına alındı.

Özel demo hesap dosyaları, kurulu profil/oturum, gerçek yüklenen dosyalar ve DB yedekleri hiçbir koşulda yayın içeriği değildir. İmzalanmamış kurulumu üretim otomatik güncellemesi diye yayınlamayın.
