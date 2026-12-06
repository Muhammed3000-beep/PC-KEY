(() => {
  const canvas = document.getElementById('qr-canvas');
  const placeholder = document.getElementById('qr-loading');
  const state = document.getElementById('state');
  const hint = document.getElementById('phone-hint');
  const newButton = document.getElementById('new-qr');
  let activeToken = null;
  let pollTimer = null;
  let expiryTimer = null;

  function showState(message, kind = '') {
    state.textContent = message;
    state.className = 'state ' + kind;
  }

  async function createQr() {
    clearInterval(pollTimer);
    clearTimeout(expiryTimer);
    activeToken = null;
    canvas.hidden = true;
    placeholder.hidden = false;
    placeholder.textContent = 'Güvenli bağlantı hazırlanıyor…';
    showState('Yeni QR bağlantısı oluşturuluyor…');
    newButton.disabled = true;

    try {
      const response = await fetch('/api/start', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        cache: 'no-store',
        body: '{}'
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Yerel ağ bağlantısı hazırlanamadı.');
      if (!window.QRCode) throw new Error('QR oluşturma kütüphanesi yüklenemedi. İnternet bağlantısını kontrol et.');

      activeToken = data.token;
      await QRCode.toCanvas(canvas, data.phoneUrl, {
        width: 280, margin: 2, errorCorrectionLevel: 'H',
        color: {dark: '#101827', light: '#ffffff'}
      });
      placeholder.hidden = true;
      canvas.hidden = false;
      hint.textContent = 'Telefon bağlantısı: ' + data.phoneUrl;
      showState('Telefon onayı bekleniyor', 'waiting');
      pollTimer = setInterval(checkStatus, 1200);
      expiryTimer = setTimeout(() => {
        if (activeToken) {
          clearInterval(pollTimer);
          activeToken = null;
          canvas.hidden = true;
          placeholder.hidden = false;
          placeholder.textContent = 'QR kodun süresi doldu.';
          showState('Süre doldu. Yeni QR oluştur.', 'error');
        }
      }, data.expiresIn * 1000);
    } catch (error) {
      placeholder.textContent = error.message;
      showState(error.message, 'error');
    } finally {
      newButton.disabled = false;
    }
  }

  async function checkStatus() {
    if (!activeToken) return;
    try {
      const response = await fetch('/api/status?token=' + encodeURIComponent(activeToken), {cache: 'no-store'});
      const data = await response.json();
      if (data.state === 'approved') {
        clearInterval(pollTimer);
        clearTimeout(expiryTimer);
        activeToken = null;
        showState('✓ Giriş onaylandı. BOS açılıyor…', 'success');
        setTimeout(() => { location.href = '/index1.html'; }, 650);
      } else if (data.state === 'expired') {
        clearInterval(pollTimer);
        activeToken = null;
        showState('QR bağlantısının süresi doldu. Yeni QR oluştur.', 'error');
      }
    } catch (_) {
      showState('Bağlantı kontrol edilemiyor. Yerel sunucu çalışıyor mu?', 'error');
    }
  }

  newButton.addEventListener('click', createQr);
  createQr();
})();
