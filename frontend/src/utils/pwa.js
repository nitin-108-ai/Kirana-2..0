let deferredInstallPrompt = null;
const listeners = new Set();

function notifyListeners() {
  listeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore subscriber callback errors
    }
  });
}

export function initPwaInstall() {
  if (typeof window === 'undefined') return;

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    notifyListeners();
  });

  if ('serviceWorker' in navigator && import.meta.env.PROD) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    });
  }
}

export function subscribePwaState(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function isAppInstalled() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.navigator?.standalone === true
  );
}

export function canPromptInstall() {
  return Boolean(deferredInstallPrompt);
}

export async function promptInstallApp() {
  if (!deferredInstallPrompt) {
    return { status: 'unavailable' };
  }
  deferredInstallPrompt.prompt();
  const choice = await deferredInstallPrompt.userChoice;
  if (choice?.outcome === 'accepted') {
    deferredInstallPrompt = null;
  }
  notifyListeners();
  return { status: choice?.outcome || 'dismissed' };
}
