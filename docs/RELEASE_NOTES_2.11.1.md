# Akıllı Bayat 2.11.1 — bağımsız sunum paketi

- Windows sunum kurulumuna Node.js 24 ve MongoDB Community Server 8.3 çalışma zamanları eklendi.
- Başlatıcı önce paket içindeki Node.js çalışma zamanını güvenli şekilde seçer; sistemde Node.js bulunması gerekmez.
- Yerel demo hostu önce paket içindeki MongoDB çalışma zamanını seçer; sistemde MongoDB bulunması gerekmez.
- Paket kabul testi, uygulamayı paket içindeki Node.js ve MongoDB ile başlatır; sistemdeki çalışma zamanlarını seçmez.
- Kurulum, mevcut uygulama kimliği ile 2.11.0 kurulumunun üzerine güncelleme olarak uygulanabilir.

Bu düzenleme yalnız yerel, izole demo paketinin bağımlılıklarını kapsar. Canlı kurumsal ortam için merkezi HTTPS API, yetkili MongoDB, TLS, yedekleme ve izleme yapılandırması gerekir.
