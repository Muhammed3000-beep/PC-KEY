#!/bin/bash
# PC-KEY GNOME - Gerçek QR gösterimi (sisteme zarar vermez)
QR_URL="https://muhammed3000-beep.github.io/PC-KEY/index2.html"

clear
echo "======================================"
echo "   PC-KEY GNOME"
echo "======================================"
echo ""
echo "1) QR İle Giriş"
echo "2) Şifre İle Giriş (normal şifre)"
echo ""
read -p "Seçim (1/2): " c

if [ "$c" = "1" ]; then
    echo ""
    echo "QR Kod (telefonla tarayın):"
    if command -v qrencode >/dev/null 2>&1; then
        qrencode -t ANSIUTF8 -s 1 "$QR_URL"
    else
        echo "qrencode yok → sudo apt install qrencode"
        echo "URL: $QR_URL"
    fi
    echo ""
    echo "Telefonda dosyayı yükleyip kontrol edin."
    echo "Eşleşirse: SUNUCU BAĞLANDI ✓"
    echo "Eşleşmezse: SUNUCUDA TAKILDI ✕"
elif [ "$c" = "2" ]; then
    echo ""
    echo "Normal bilgisayar şifresi ile giriş"
    read -p "Kullanıcı: " u
    read -s -p "Şifre: " p
    echo ""
    echo "Şifre alındı. (Gerçek oturum açma sistem tarafından yapılır)"
else
    echo "Geçersiz."
fi
echo ""
echo "Bitti. Sistem zarar görmedi."
