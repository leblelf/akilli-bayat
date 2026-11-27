# Güvenlik test sonuçları — 2.11.0
26 Kasım 2026 · 174 backend testi geçti, 0 atlandı.

Negatif senaryolar: anonim/yabancı kayıt erişimi, query ile kapsam genişletme, başka birim/mahalle/atanan kişi, role göre gizlenmeyen API çağrıları, mass-assignment, Mongo operatörü, XSS çıktısı ve URL şeması, CSV formülü, dosya MIME/boyut/karantina, refresh yeniden kullanım/iptal, ilk parola, rol değişimi, yetkisiz audit/ayar/onay, kendi onayı, revizyon çakışması, migration kilidi/checksum ve restore hedef/hash kontrolleri.

`final-release-flow.test.js` gerçek Windows Defender ile zararsız PDF'yi taradı; yetkili indirme baytları aynı, yabancı indirme reddedildi. Zararlı gerçek dosya bilgisayara indirilmedi/çalıştırılmadı. Tarayıcı yok/hata senaryolarında dosya erişime açılmadı.

npm: 0 bilinen güvenlik açığı; NuGet geçişli tarama: açık bildirilmedi. Sır taraması: Git geçmişi 0; son yayın listesi ayrıca kontrol edilecek.

NoSQL kullanan sisteme SQL injection testi başarılı diye sahte etiket verilmedi: SQL yürütme yolu yok. Bunun yerine NoSQL operator ve girdi doğrulama testleri yapıldı.
Bu bir bağımsız saldırı testi, DDoS testi veya tüm ASVS maddeleri için uyumluluk beyanı değildir. Açık riskler [güvenlik incelemesinde](SECURITY_AUDIT.md).
