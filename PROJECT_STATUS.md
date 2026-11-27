# Akıllı Bayat — proje durum raporu

Güncelleme: 27 Kasım 2026. Bu rapor final-release kabulünün gerçek durum kaydıdır; yerel sunum kabulü ile üretim güvenliği onayı ayrıdır.

## Korunacak mevcut yapı

- Windows personel istemcisi: C# / WPF, .NET 10; mevcut logo, tema ve ekranlar korunacak.
- Vatandaş istemcisi: JavaScript PWA ve ayrı Android sunum kabuğu; personel istemcisiyle birleştirilmeyecek.
- Ortak sunucu: Node.js / Express, MongoDB / Mongoose. SQL tablosu yerine koleksiyon, ObjectId ilişkileri, indeks ve uygulama düzeyindeki ilişki kontrolleri esas alınacak.
- Kabul adayı: Windows/API 2.11.0; Android 1.5.0-demo. Yerel kabulde 174 backend testi, Windows gerçek API iş/CRUD kontrolleri, 19 offline mobil kontrol, 27 ortak mobil kontrol ve 62 otomatik erişilebilirlik ekran/durum kontrolü geçti.
- İzole yerel demo, gerçek API/CRUD, kayıtlı oturum, merkezi izinler, birim/kayıt kapsamı, başvuru ve iş onay akışları mevcut.

## Git durumu

- Ayrı proje deposu: `akilli_bayat_mobil`; üst klasördeki diğer projeler kapsam dışı.
- Mevcut remote: `https://github.com/leblelf/akilli-bayat.git`; yeni depo veya görünürlük değişikliği yapılmayacak.
- HEAD: `e5a3938`. Çok sayıda mevcut değiştirilmiş ve izlenmeyen proje dosyası var. Kullanıcı değişiklikleri ve geçmiş korunacak; toplu sıfırlama yapılmayacak.
- Git geçmişi Gitleaks 8.30.1 ile, çalışma ağacı ve yayın indeksi ayrıca redakte edilerek tarandı; bulgu yok. Kaynak sürümü `6d2d0c3` ile mevcut `origin/main` dalına fast-forward olarak yayınlandı; force-push uygulanmadı.

## Tamamlanan kabul işleri

- Sürüm kayıtlı, tekrar çalıştırılabilir checksum/kilit korumalı migration ve 87 açık indeks doğrulandı.
- Gerçek MongoDB araçlarıyla, yeni izole geri yükleme hedefinde tam yedek/geri yükleme doğrulandı.
- Dokuz yönetim rolü için rastgele ilk parolalı demo hesapları, zorunlu parola değişimi, yenileme ve kapsam test edildi.
- Personelin kendi biriminde kayıt açması; görevlendirme ve tamamlanma onaylarının ayrılması; 12 adımlı akış, dosya, audit ve CSV rapor test edildi.
- Personel/vatandaşta sunucu arama, filtreleme, sıralama, sayfalama; gerçek WPF API/CRUD test edildi.
- Yerel Windows paketi, GUI başlatıcısı ve 111 MB 2.11.0 kurulum dosyası üretildi; paket kendi izole demo kabulünden geçti.
- Güncel mimari, güvenlik, veri, rol, kurulum, kullanıcı ve üretim hazırlık belgeleri oluşturuldu.

## Henüz doğrulanamayan / dış bağımlı kabul

- Temiz Windows sanal makine veya ikinci bilgisayar kabulü bu mevcut kurulumda yapılmış sayılmaz.
- Kurumsal HTTPS sunucu, sertifika, gerçek servis hesapları ve kurum onayları yoktur; üretime otomatik geçilmeyecek.
- Gerçek SMS/e-posta/push teslimi ve resmî entegrasyonlar yapılandırılmamışken başarı mesajıyla taklit edilmeyecek.
- OWASP kapsamındaki otomatik ve elle yapılan kontroller kapsamlarıyla raporlanacak; bağımsız güvenlik denetimi veya tam ASVS uygunluğu iddia edilmeyecek.

## Kalan kabul / dış bağımlılıklar

- Kurulu uygulamanın 2.11.0 güncellemesi ve mevcut kayıt/oturum koruma kontrolü.
- GitHub sürüm varlığına imzasız yerel demo kurulumunun, açık release-candidate uyarısıyla eklenmesi.
- Tüm ekranların bütün rol ve canlı veri kombinasyonlarında kullanıcı kabulü; diğer listelerde kapsamlı sunucu sayfalaması.
- Temiz ikinci Windows, yüksek DPI/ekran okuyucu, yük ve felaket kurtarma kabulü.
- Çok belgeli iş/audit/bildirim yazımları için transaction/outbox dayanıklılığı.

## Kabul durumu

Final-release kabulü: **yerel sunum için güçlü aday; kurulu güncelleme ve yayın kontrolleri sürüyor**. Önceki veya yeni paketin varlığı bütün üretim kriterlerinin geçtiği anlamına gelmez. Ayrıntılar `docs/PROJECT_COMPLETION_REPORT.md`, `docs/FUNCTIONAL_TEST_REPORT.md` ve `docs/KNOWN_ISSUES.md` içindedir.
