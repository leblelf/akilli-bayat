# Sunum rehberi — 2.11.0

## Hazırlık

1. Kurulum paketini doğrulayın. Node.js 24, MongoDB Server ve harita için WebView2 gereksinimlerini tamamlayın.
2. **Akıllı Bayat Demo** kısayolunu açın. Başlatıcı API/DB'yi yalnız yerel sunum ortamında açar; ilk kurulum seed'i zaman alabilir.
3. Hesap bilgileri kurulum dizinindeki `demo/.runtime/demo-accounts.json` içinde, yalnız yetkili Windows kullanıcısına açıktır. Dosyayı ekranda sunmayın, paylaşmayın veya Git'e koymayın.
4. Yeni kurumsal demo hesapları ilk girişte parola değiştirir. Yeni parolayı parola yöneticisinde saklayın; başlangıç hesap dosyası değişen parolanızı temsil etmez.
5. Demo etiketi ve doğru API sağlık sürümünü kontrol edin. Sunumda yalnız açıkça kurgusal veri kullanın.

## 12 adımlı kabul senaryosu

1. Sistem yöneticisiyle giriş yapın, Personeller → Yeni Personel.
2. Rolü normal personel, birimi mevcut demo müdürlük seçin; geçici güçlü parola verin.
3. Personel olarak giriş yapıp ilk parolayı değiştirin; kullanıcı/rol/sistem ayarlarına erişemediğini gösterin.
4. Başvurular → Yeni Kayıt; örnek vatandaş, açıklama ve birimle kaydedin. İş personele otomatik bağlanır.
5. Onaya Gönder → **Görevlendirme onayı** → kendi birim müdürü.
6. Müdür hesabında aynı başvuruyu açın; başka birim kayıtlarının görünmediğini gösterin.
7. Müdür parolasını yeniden doğrulayıp görevlendirme onayını versin; gerektiğinde aynı birimde personel atasın.
8. Personel Başlat → Not Ekle → Onaya Gönder → **Tamamlama onayı**.
9. Müdür işi kontrol edip onaylasın; tamamlanma tarihi oluşsun.
10. Sistem yöneticisi İşlem Kayıtları üzerinden ilgili eylemleri görsün.
11. Müdür işlem özeti ve filtreli CSV raporunda sonucu göstersin.
12. Personel oturumuyla yönetici API/menü işlemlerinin reddedildiğini gösterin.

Test karşılığı: `backend/test/final-release-flow.test.js`. Kurulum kabulü ayrıca gereken 9 kurumsal rolün gerçek giriş/ilk parola/refresh/çıkış akışını test eder.

## Dosyalar ve bildirimler

JPG/PNG/PDF ekleyin. Yerel Windows Defender erişilebiliyorsa gerçek tarama yapılır; temiz dosya indirilir. Hata veya tarayıcı yoksa karantina sürer, sahte temiz sonucu üretilmez. Uygulama içi bildirim/onay kutusu kalıcıdır. Demo SMS/e-posta/push gerçek vatandaşa gönderilmez.

## Kapanış ve veri

Pencere kapatılınca sahip olunan demo API/DB düzenli kapanır. Beni Hatırla geçerli oturumu Windows kullanıcısı/API bazında korur; güvenlik iptali veya sunucu süre sınırı yine geçerlidir. Güncelleme .runtime ve mevcut kayıt/parolaları silmez. Demo verisini üretime taşımayın.
