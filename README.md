# PC-KEY (Gerçek ve Güvenli)

Pardus XFCE / GNOME / ETAP için QR bağlantı sistemi.

**Kesinlikle güvenli:**
- Sistem dosyalarına dokunmaz
- Kilit ekranını değiştirmez
- Ctrl+C ile her an geri alınır
- Veri silinmez, bilgisayar kapanmaz, çökmez
- Masaüstü ve her şey normal kalır
- Sadece QR gösterir ve kontrol bilgisi verir

## Dosyalar
- `web/index.html` → Bağlantı dosyası oluşturur
- `web/registry.json` → Kayıtlı cihazlar
- `web/index1.html` → XFCE
- `web/index2.html` → GNOME
- `web/index3.html` → ETAP
- `desktop/*.sh` → Güvenli QR scriptleri

## Kullanım
1. GitHub Pages aç (Settings → Pages → main / web)
2. Siteden bağlantı dosyası oluştur
3. Bilgisayarda:
   ```bash
   chmod +x desktop/*.sh
   ./desktop/xfce-kilit.sh
   ```
4. İstediğin zaman Ctrl+C ile çık. Her şey normale döner.
