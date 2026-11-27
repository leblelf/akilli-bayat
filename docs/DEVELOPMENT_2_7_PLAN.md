# 2.7 demo geliştirme ve kabul planı

8 Kasım 2026. Başlangıç: kurulu/kaynak Windows 2.6.1. Bu belge bir üretim onayı değildir.

## Koruma ve geri dönüş

- Başlangıç kaynak arşivi ve kurulu EXE: `artifacts/baseline-2.6.1-20261108-153956`.
- Mevcut Program Files kurulumu, 4000 portundaki yerel API, gerçek `.env`, oturumlar ve MongoDB kayıtları geliştirme sırasında değiştirilmez.
- Demo ayrı port, ayrı veri dizini, ayrı MongoDB işlemi ve yalnız demo isimli veritabanı kullanır. Kaynakta parola bulunmaz.
- Demo seed tekrarında mevcut kimlikler korunur; gerçek veritabanına seed/restore reddedilir.
- Eski kurulumun geri dönüş yedekleri `%LOCALAPPDATA%/AkilliBayat/updates` altında korunur. Yeni demoyu durdurmak mevcut kurulumu değiştirmez.

## Bağımlılık sırası

1. Kaynak envanteri, yedek ve kabul listesi.
2. Rol kapsamları, evrak/görev modelleri, doğrulama, denetim ve onay API'si.
3. İzole demo altyapısı ve tabloda istenen 1.415 ilişkili kurgusal kayıt.
4. Türkçe WPF operasyon merkezi, detay paneli, filtre/sayfalama ve demo uyarısı.
5. Referans panel/harita görsel dili; gerçek sorgu sonuçları ve offline sınırları.
6. Negatif yetki, kayıt bütünlüğü, iş akışı, regresyon ve masaüstü testleri.
7. Demo çalıştırma paketi, test kanıtı ve Türkçe kabul/üretim gereksinimleri.

## Kabul kapıları

Her modül için önceki/son durum, gerçek test sonucu ve kalan işlem ayrı kaydedilir. Kontrol edilmemiş iş için "tamamlandı" denmez. HTTPS alan adı, üretim MongoDB hesabı/TLS sertifikası, kod imzalama sertifikası, SMS/push/e-posta/AV sağlayıcıları, kurum rol matrisi, fiziksel cihaz ve bağımsız güvenlik/KVKK kabulü operatör girdisi gerektirir.

## Demo sayım sözleşmesi

40 kullanıcı, 15 müdürlük, 150 vatandaş başvurusu, 200 talep/şikâyet, 100 gelen evrak, 100 giden evrak, 120 görev, 25 duyuru, 20 etkinlik, 10 anket, 50 hayvan kaydı, 75 veteriner işlemi, 30 tarım hizmeti, 30 turizm kaydı, 150 bildirim, 300 işlem kaydı: toplam 1.415 başlangıç iş kaydı. Destekleyici mahalle/oturum/rol politikası belgeleri bu iş kaydı toplamına dahil değildir. Sunum sırasında eklenen kayıtlar başlangıç sayısını doğal olarak artırır.
