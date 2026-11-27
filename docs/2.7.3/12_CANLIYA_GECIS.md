# Canlıya geçiş kapıları

1. Belediye ürün sahibi ve veri sorumlusu kapsam/rol matrisini onaylar.
2. Kurumsal HTTPS alan adı, TLS sertifikası, reverse proxy, güvenlik duvarı ve izinli origin sağlanır.
3. MongoDB authentication/TLS, least-privilege servis hesabı, replica set, disk şifreleme ve secret vault yapılandırılır.
4. Demo DB ve hesapları kesinlikle üretime taşınmaz. Gerçek kullanıcılar yetkili operatör tarafından güvenli ilk yönetici süreciyle açılır.
5. Çok belgeli outbox/audit tutarlılığı, otomatik yedek/geri yükleme, log saklama ve alarm testleri tamamlanır.
6. AV, e-posta/SMS/push, harita sağlayıcıları ve KVKK süreçleri kabul edilir.
7. İmzalı installer/update üzerinde temiz cihaz kurulum, güncelleme, uninstall ve rollback kabulü yapılır.
8. Bağımsız güvenlik testi, kullanıcı kabulü, performans ve fiziksel cihaz testleri geçilir.
9. Kalan özellikler (bilinen eksikler matrisi) kapatılır veya yazılı olarak kapsam dışı onaylanır.

Şu anda kurumsal sunucu adresi ve kod imzalama sertifikası sağlanmadı. Canlı yayın veya kurum adına resmî kabul yapılmadı.
