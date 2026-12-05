# PC-KEY (Gerçek Çalışan Versiyon)

Pardus XFCE / GNOME / ETAP için QR bağlantı sistemi.  
**Sistem dosyalarına dokunmaz, kilit ekranını değiştirmez, bilgisayara zarar vermez.**

## Dosyalar
- `web/index.html` → Bağlantı dosyası oluşturur ve indirir
- `web/registry.json` → Kayıtlı cihazlar (GitHub Pages’te durur)
- `web/index1.html` → XFCE kontrol sayfası
- `web/index2.html` → GNOME kontrol sayfası
- `web/index3.html` → ETAP kontrol sayfası
- `desktop/*.sh` → Gerçek QR gösterir

## Kullanım
1. Repoyu GitHub’a yükle
2. Settings → Pages → Source: main / `/web`
3. Site açılır: `https://muhammed3000-beep.github.io/PC-KEY/`
4. Sitede cihaz adı + sürüm seç → dosya indir
5. İndirdiğin `.json` dosyasındaki bilgileri `registry.json` içine ekle ve tekrar push et
6. Bilgisayarda:
   ```bash
   sudo apt install qrencode
   chmod +x desktop/*.sh
   ./desktop/xfce-kilit.sh   # veya gnome / etap
   ```
7. QR tara → telefonda aynı `.json` dosyasını seç
8. Kontrol sırası çalışır → eşleşirse yeşil tik, eşleşmezse kırmızı çarpı

## Gerçeklik notu
- Dosya oluşturma, QR, sayfa kontrolü **gerçek**.
- USB’ye otomatik yazma tarayıcı kısıtı yüzünden manuel kopyalama gerekir.
- Bilgisayarın gerçek kilit ekranını açmak/kapatmak riskli olduğu için yapılmadı. Script sadece QR gösterir ve şifre sorar.
