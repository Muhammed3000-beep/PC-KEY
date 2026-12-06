# BOS 1.1 — QR ile telefondan onay

Bu sürümde `index.html` bilgisayarın QR kilit ekranıdır; QR kod telefonun açacağı yerel bağlantıyı taşır. Telefon bağlantıyı açıp **Girişi onayla** düğmesine bastığında bilgisayardaki ekran `index1.html` masaüstüne geçer.

## Çalıştırma (Pardus / Linux)

1. Bilgisayar ve telefon aynı Wi-Fi ağına bağlı olsun.
2. Terminalde bu klasöre girip çalıştır:

```bash
chmod +x run.sh
./run.sh
```

3. Bilgisayarda `http://127.0.0.1:8765/index.html` adresini aç.
4. Telefonun kamera uygulamasıyla ekrandaki QR kodu okut ve açılan sayfada **Girişi onayla** düğmesine bas.

## Sayfalar

- `index.html` — masaüstü QR kilit ekranı
- `phone.html` — telefondaki onay sayfası
- `index1.html` — BOS masaüstü ana sayfası
- `server.py` — aynı Wi-Fi üzerinden telefon ile bilgisayar arasında onay köprüsü
- `app.js`, `style.css`, `config.json` — arayüz ve ayarlar

## Ağ ve güvenlik notları

- Telefon ve bilgisayar aynı yerel Wi-Fi ağında olmalıdır. Misafir ağlarında cihazlar arası erişim engelli olabilir.
- QR bağlantısı kısa ömürlüdür (150 saniye), rastgele üretilir ve yeni QR üretildiğinde eski oturum iptal edilir.
- Bu, yerel ağda çalışan bir prototiptir; tam disk/işletim sistemi kilidi değildir. Hassas ortamlarda HTTPS, kalıcı kimlik doğrulama ve işletim sistemi kilidiyle birlikte kullanılmalıdır.
- QR üreten JavaScript kütüphanesi jsDelivr üzerinden yüklenir; QR üretimi için internet bağlantısı gerekir.
- Yerel sunucu `0.0.0.0:8765` üzerinde dinler. Telefonun QR bağlantısına erişebilmesi için bilgisayarın güvenlik duvarında bu porta yerel ağ erişimi verilmiş olmalıdır.
