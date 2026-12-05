// Module PWA: đăng ký service worker, nút cài đặt, báo offline/cập nhật.

const OFFLINE_KEY = 'fv-offline-ready';

export const pwa = {
  deferredPrompt: null,
  installed: false,
  offlineReady: false,
};

export function isStandalone() {
  return (
    (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches) ||
    globalThis.navigator?.standalone === true
  );
}

export function isIos() {
  const ua = globalThis.navigator?.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Mac') && globalThis.navigator?.maxTouchPoints > 1);
}

try {
  pwa.offlineReady = localStorage.getItem(OFFLINE_KEY) === '1';
} catch {
  /* bỏ qua */
}
pwa.installed = isStandalone();

export async function promptInstall() {
  if (!pwa.deferredPrompt) return 'unavailable';
  pwa.deferredPrompt.prompt();
  const { outcome } = await pwa.deferredPrompt.userChoice;
  pwa.deferredPrompt = null;
  return outcome;
}

/** onChange() được gọi khi trạng thái cài đặt/offline thay đổi (để vẽ lại phần liên quan). */
export function initPwa({ onChange = () => {}, onUpdate = () => {} } = {}) {
  const badge = document.getElementById('offline-badge');
  const syncOnline = () => badge && (badge.hidden = navigator.onLine);
  addEventListener('online', syncOnline);
  addEventListener('offline', syncOnline);
  syncOnline();

  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pwa.deferredPrompt = e;
    onChange();
  });
  addEventListener('appinstalled', () => {
    pwa.deferredPrompt = null;
    pwa.installed = true;
    onChange();
  });

  if (!('serviceWorker' in navigator)) return;
  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'precached' && e.data.ok) {
      pwa.offlineReady = true;
      try {
        localStorage.setItem(OFFLINE_KEY, '1');
      } catch {
        /* bỏ qua */
      }
      onChange();
    }
  });
  // Có service worker mới tiếp quản trang đang mở => đề nghị tải lại để dùng bản mới.
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) onUpdate();
  });

  const register = () =>
    navigator.serviceWorker
      .register('sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Hỏi lại trạng thái cache (phòng khi thông báo cài đặt đến trước khi trang kịp lắng nghe).
        reg.active?.postMessage({ type: 'check' });
      })
      .catch((err) => console.warn('Không đăng ký được service worker:', err));
  // initPwa thường chạy SAU khi sự kiện load đã xảy ra, nên phải kiểm tra readyState.
  if (document.readyState === 'complete') register();
  else addEventListener('load', register);
}
