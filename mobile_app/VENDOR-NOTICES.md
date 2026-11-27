# Yerel istemci bağımlılıkları

- **Leaflet 1.9.4** — BSD-2-Clause. `leaflet.js`, `leaflet.css`; lisans: `LEAFLET-LICENSE.txt`. Kaynak: https://leafletjs.com/reference-1.9.4.html
- **qrcode-generator 2.0.4**, Kazuhiko Arase — MIT. `qrcode.js` içindeki telif/lisans bildirimi korunmuştur. Kaynak: https://github.com/kazuhikoarase/qrcode-generator
  - npm paket bütünlüğü: `sha512-mZSiP6RnbHl4xL2Ap5HfkjLnmxfKcPWpWe/c+5XxCuetEenqmNFf1FH/ftXPCtFG5/TDobjsjz6sSNL0Sr8Z9g==`.
  - Yerel JavaScript SHA-256: `79EC86F82856005B1C887905CFCCFCFBEC3821CA61C7FD5A952FAA5F778F791C`.

Harita sağlayıcısı kullanıcı “Haritayı yükle” dediğinde OpenStreetMap standart karolarıdır. Attribution haritada görünür; toplu/çevrimdışı karo indirme yapılmaz. Sağlayıcı, görüntülenen alanı ve IP adresini alır. Politika: https://operations.osmfoundation.org/policies/tiles/

## qrcode-generator MIT lisansı

Copyright (c) 2009 Kazuhiko Arase

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
