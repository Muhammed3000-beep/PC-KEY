import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration
} from '@simplewebauthn/browser';
import './style.css';

const root = document.querySelector('#app');
const configuredApiBase = import.meta.env.VITE_API_BASE_URL?.replace(/\\/+$/, '') || (import.meta.env.DEV ? '' : null);
const api = configuredApiBase === null ? null : `${configuredApiBase}/api/v1`;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function setView(markup) {
  root.innerHTML = markup;
}
function message(text, kind = 'info') {
  const node = root.querySelector('[data-message]');
  if (!node) return;
  node.textContent = text;
  node.dataset.kind = kind;
}

function shell({ eyebrow, title, description, action, button = 'Devam et' }) {
  setView(`
    <div class="eyebrow">${escapeHtml(eyebrow)}</div>
    <div class="hero-icon">⌁</div>
    <h1>${escapeHtml(title)}</h1>
    <p class="description">${escapeHtml(description)}</p>
    <button class="primary" id="action">${escapeHtml(button)}</button>
    <p class="status" data-message>Hazır.</p>
    <p class="small-note">Telefonun ekran kilidi / Face ID doğrulaması istenir.</p>
  `);
  root.querySelector('#action').addEventListener('click', action);
}

async function jsonRequest(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    cache: 'no-store'
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || `HTTP ${response.status}`);
    error.code = body.code;
    error.details = body;
    throw error;
  }
  return body;
}

async function showEnroll(token) {
  shell({
    eyebrow: 'İLK CİHAZ EŞLEŞTİRMESİ',
    title: 'Bu telefonu kaydet',
    description: 'PC KEY, telefonda bir passkey oluşturmayı isteyecek. Gizli anahtar telefondan çıkmaz; sunucu yalnızca açık doğrulama anahtarını kaydeder.',
    button: 'iPhone ile eşleştir',
    action: async () => {
      const button = root.querySelector('#action');
      button.disabled = true;
      try {
        message('Eşleştirme isteği alınıyor…');
        const options = await jsonRequest(`${api}/enrollments/${encodeURIComponent(token)}/options`);
        message('iPhone güvenli anahtar oluşturuyor…');
        const credential = await startRegistration({ optionsJSON: options });
        message('Buluta aktarılıyor: yalnızca açık anahtar ve cihaz bilgisi gönderiliyor…');
        const result = await jsonRequest(`${api}/enrollments/${encodeURIComponent(token)}/verify`, {
          method: 'POST',
          body: JSON.stringify(credential)
        });
        message(result.message || 'Telefon eşleştirildi.', 'success');
        root.querySelector('#action').textContent = 'Eşleştirme tamamlandı';
      } catch (error) {
        message(error.message, 'error');
        if (error.code === 'SYNCABLE_CREDENTIAL_REJECTED') {
          const note = document.createElement('p');
          note.className = 'warning';
          note.textContent = 'Bu passkey iCloud/başka cihazlarla eşitlenebilir. Katı tek-cihaz modu bunu kabul etmedi. Güvenliği düşürmeden önce bunun anlamını öğrenmeliyiz.';
          root.append(note);
        }
        button.disabled = false;
      }
    }
  });
}

async function showLogin(sessionId) {
  let deviceLabel = 'Pardus bilgisayarı';
  try {
    const info = await jsonRequest(`${api}/login-sessions/${encodeURIComponent(sessionId)}/info`);
    deviceLabel = info.deviceLabel || deviceLabel;
  } catch (error) {
    setView(`<h1>Giriş isteği geçersiz</h1><p class="status" data-message>${escapeHtml(error.message)}</p>`);
    return;
  }
  shell({
    eyebrow: 'BİLGİSAYAR GİRİŞ İSTEĞİ',
    title: 'Bilgisayarı onayla',
    description: `${deviceLabel} oturum açmak istiyor. Yalnızca bu isteği sen başlattıysan kayıtlı passkey ile onay ver.`,
    button: 'Face ID / telefon kilidi ile onayla',
    action: async () => {
      const button = root.querySelector('#action');
      button.disabled = true;
      try {
        message('Güvenli giriş isteği alınıyor…');
        const options = await jsonRequest(`${api}/login-sessions/${encodeURIComponent(sessionId)}/options`);
        message('Telefon doğrulanıyor…');
        const assertion = await startAuthentication({ optionsJSON: options });
        message('İmza doğrulanıyor…');
        const result = await jsonRequest(`${api}/login-sessions/${encodeURIComponent(sessionId)}/verify`, {
          method: 'POST',
          body: JSON.stringify(assertion)
        });
        message(result.message || 'Bilgisayar isteği onaylandı.', 'success');
        root.querySelector('#action').textContent = 'Onay verildi';
        const note = document.createElement('p');
        note.className = 'warning';
        note.textContent = 'Sunucu onayı verdi. Bu geliştirme sürümünde LightDM/PAM entegrasyonu henüz yapılmadığından bilgisayar otomatik açılmaz.';
        root.append(note);
      } catch (error) {
        message(error.message, 'error');
        button.disabled = false;
      }
    }
  });
}

async function showHome() {
  const supported = browserSupportsWebAuthn();
  let platformAvailable = false;
  if (supported) {
    try { platformAvailable = await platformAuthenticatorIsAvailable(); } catch { /* unsupported browser */ }
  }
  setView(`
    <div class="eyebrow">PARDUS XFCE · LIGHTDM</div>
    <div class="hero-icon">⌁</div>
    <h1>Telefonunla güvenli onay</h1>
    <p class="description">PC KEY, QR bağlantısını tek kullanımlık tutar. Gerçek kimlik doğrulama QR ile değil, kayıtlı passkey imzasıyla yapılır.</p>
    <div class="feature-list">
      <div><span class="feature-dot"></span><span>Şifre ile giriş korunur</span></div>
      <div><span class="feature-dot"></span><span>Telefon doğrulaması WebAuthn ile yapılır</span></div>
      <div><span class="feature-dot"></span><span>Katı mod eşitlenebilir passkey'leri reddeder</span></div>
    </div>
    <div class="status" data-message>${!api ? 'GitHub Pages arayüzü hazır; doğrulama API sunucusu yapılandırılmadı.' : (supported ? (platformAvailable ? 'Bu cihazda platform doğrulayıcı mevcut.' : 'Tarayıcıda yerel doğrulayıcı bulunamadı.') : 'Bu tarayıcı WebAuthn desteklemiyor.')}</div>
    <p class="small-note">Bu web uygulaması test/eşleştirme içindir. Henüz Pardus giriş ekranını açmaz.</p>
  `);
}

async function route() {
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'enroll' && parts[1]) return showEnroll(parts[1]);
  if (parts[0] === 'login' && parts[1]) return showLogin(parts[1]);
  return showHome();
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
}
route().catch((error) => {
  setView(`<h1>PC KEY açılamadı</h1><p class="status" data-message>${escapeHtml(error.message)}</p>`);
});
window.addEventListener('hashchange', () => route().catch((error) => message(error.message, 'error')));
