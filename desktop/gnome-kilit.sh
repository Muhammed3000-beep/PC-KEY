#!/bin/bash
# PC-KEY GNOME
# Tamamen geri alınabilir. Sisteme dokunmaz.
# Ctrl+C veya Enter ile hemen çıkılır. Masaüstü etkilenmez.
# Veri silinmez, bilgisayar kapanmaz, çökmez.

trap 'echo ""; echo "Çıkılıyor... Sistem normal."; exit 0' INT TERM

QR_URL="https://muhammed3000-beep.github.io/PC-KEY/index2.html"

clear
echo "======================================"
echo "   PC-KEY GNOME (Güvenli)"
echo "======================================"
echo "Bu script sadece QR gösterir."
echo "Ctrl+C ile her an çıkabilirsin."
echo ""
echo "1) QR İle Giriş"
echo "2) Şifre İle Giriş (sistem şifresi)"
echo "3) Çıkış"
echo ""
read -p "Seçim (1/2/3): " c

case "$c" in
  1)
    echo ""
    echo "QR Kod (telefonla tarayın):"
    if command -v qrencode >/dev/null 2>&1; then
      qrencode -t ANSIUTF8 -s 1 "$QR_URL"
    else
      echo "qrencode yok. Kurmak istersen: sudo apt install qrencode"
      echo "URL: $QR_URL"
    fi
    echo ""
    echo "Telefonda dosyayı yükle ve kontrol et."
    echo "Eşleşirse: SUNUCU BAĞLANDI ✓"
    echo "Eşleşmezse: SUNUCUDA TAKILDI ✕"
    echo ""
    read -p "Devam etmek için Enter..."
    ;;
  2)
    echo ""
    echo "Normal sistem şifresi ile giriş (script sadece sorar, sistemi değiştirmez)"
    read -p "Kullanıcı: " u
    read -s -p "Şifre: " p
    echo ""
    echo "Şifre alındı. Gerçek oturum sistem tarafından yönetilir."
    ;;
  *)
    echo "Çıkılıyor."
    ;;
esac

echo ""
echo "Script bitti. Masaüstü ve her şey normal."
exit 0
