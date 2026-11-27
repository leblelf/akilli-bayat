# Yedekleme ve geri dönüş

## Bu çalışmanın kaynak yedeği
artifacts/baseline-2.6.1-20261108-153956/source-before.zip
SHA256: 798F1C31DC9D27981D85E5E78E16AAC1F4D5827039D3CE691A4835B1A953E8D1

Kurulu exe yedeği aynı dizinde AkilliBayatAdmin-2.6.1.exe:
SHA256: 1A2775E98F9E9CD34BB54DE0F03F828F8488B3221C0A613FD1FB7ADC5C100F50

Geri dönerken çalışan uygulamayı normal kapatın; kaynak arşivini ayrı klasöre çıkarıp karşılaştırın. Mevcut kirli çalışma ağacının üzerine topluca yazmayın. Gerçek DB için bu arşiv yedek değildir.

## Demo sıfırlama
Önce DURDUR.cmd ve masaüstünü kapatın. Sonra node demo/reset-demo.mjs --confirm-demo-reset çalıştırın. Script iki demo portunun boş olduğunu ve demo sahiplik işaretini doğrular; yalnız o dizini zaman damgalı komşu yedeğe taşır. Silme/dropDatabase yoktur. Yeniden başlatmada yeni rastgele hesaplar ve 1.415 örnek kayıt kurulur.

Eski demo, API/Mongo tamamen kapalıyken sahiplik ve dosya bütünlüğü doğrulanarak geri alınmalıdır. Eski/yeni dizinleri birleştirmeyin. Parolalar/özel anahtarlar içeren demo runtime yedeği herkese açık teslim ZIP'ine dahil edilmemelidir.

## Üretim için henüz uygulanmamış süreç
Tutarlı yedek için API yazma penceresi/maintenance, MongoDB snapshot veya oplog destekli dump, aynı zaman aralığındaki özel dosyalar, SHA256 manifest, şifreli yedek saklama ve anahtar erişim politikası gerekir. Ayrı makinede geri yükleme testi ile referans ilişkileri/dosya hashleri doğrulanmalı, RPO/RTO kurumca onaylanmalıdır. Bu süreç bu sürümde otomatik çalıştırılmış ve kabul edilmiş değildir.
