# Yönetici kılavuzu

Gerçek kurum hesabına otomatik rol dağıtılmadı. Mevcut kullanıcılar taşınmadı/silinmedi. Demo hesapları yalnız demo veritabanında etkindir.

Rol ve Yetkiler menüsü yalnız sistem yöneticisine görünür. İzinler kodla tanımlı güvenli üst sınırın alt kümesidir; onay kutusu, gerekçe ve yeniden parola gerekir. Müdürlük kapsamı bu ekranla genişletilemez. Değişiklik sunucuda bir sonraki istekte uygulanır; istemci menüleri yeniden girişte yenilenir.

Başkan yardımcısı için managedDepartments ataması gereklidir. Atama yoksa erişim kapalıdır. API atama ve oturum iptalini destekler; mevcut personel ekranında çoklu müdürlük seçicisinin tamamlanması açık iştir. Canlı kurumda onaylı matris olmadan bu alanları genişletmeyin.

Demo ortamında harici e-posta/SMS/push gönderilmez. Kayıt içi işlem geçmişi ve kuyruk kayıtları gerçek veritabanına yazılır; kuyruğa yazılması harici teslim edildiği anlamına gelmez.
