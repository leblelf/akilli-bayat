# Akıllı Bayat 2.11.0 — Yerel Kabul Adayı

27 Kasım 2026

Bu GitHub sürümü, Windows yerel demo/sunum kullanımına yönelik **imzasız release candidate**tır. Kurumsal üretim onayı veya güvenli otomatik güncelleme yayını değildir.

## Öne çıkanlar

- Personelin kendi biriminde iş kaydı açması ve görevlendirme/tamamlama onaylarının ayrılması.
- Personel ve vatandaş dizininde sunucu taraflı arama, etkinlik filtresi, sıralama ve sayfalama.
- Sürüm/checksum/kilit korumalı migration; gerçek yerel MongoDB yedek/geri yükleme testi.
- Yetkili dosya erişimi, karantina ve Windows Defender taraması.
- Gerçek API ile WPF iş/CRUD kabulü, mobil ortak veri akışı, açık/koyu tema ve erişilebilirlik kontrolleri.

## Doğrulama özeti

- 174 backend testi: başarılı; hata/atlama yok.
- 62 mobil erişilebilirlik durumu: otomatik ihlal yok.
- Dokuz yönetim rolünde ilk parola değişimi, token yenileme, kapsam ve salt-okunur red testi.

## Kurulum notu

Windows x64, Node.js 24, MongoDB Server 8 ve harita için WebView2 gerekir. Kurulumdan önce uygulamayı kapatın ve özel verinin yedeğini alın. Kurulum mevcut demo çalışma alanını silmez; ancak kod imzası olmadığı için Windows uyarısı kurumsal imza ile giderilmelidir.

## Açık üretim işleri

Kurumsal HTTPS sunucusu, TLS/kod imzası, gerçek dış servis sağlayıcıları, temiz ikinci Windows kabulü, yük/felaket senaryosu ve bağımsız güvenlik incelemesi henüz yoktur. Ayrıntılar: [üretime hazırlık](PRODUCTION_READINESS.md) ve [açık işler](KNOWN_ISSUES.md).
