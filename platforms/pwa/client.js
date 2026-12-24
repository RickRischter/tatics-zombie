const byId = id => document.getElementById(id);
let updateReady = false;
// A manifest lock works in supported installed apps. In other browsers,
// keep the game paused until the phone is turned sideways.
export const portraitPhone = matchMedia('(orientation: portrait) and (max-width: 700px) and (any-pointer: coarse)');
const touchDevice = matchMedia('(any-pointer: coarse)');
const rotateNotice = byId('rotate-notice');
const rotateButton = byId('rotate');
export async function requestLandscape(fullscreen = false) {
  if (!touchDevice.matches || typeof screen.orientation?.lock !== 'function') return;
  try {
    await screen.orientation.lock('landscape');
  } catch {
    if (!fullscreen || !document.documentElement.requestFullscreen || document.fullscreenElement) return;
    try {
      await document.documentElement.requestFullscreen();
      await screen.orientation.lock('landscape');
    } catch {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
    }
  }
}

export function initialize(onRotate, busy) {
  function sync() {
    rotateNotice.hidden = !portraitPhone.matches;
    rotateButton.hidden = typeof screen.orientation?.lock !== 'function';
    onRotate();
  }
  rotateButton.onclick = () => requestLandscape(true);
  portraitPhone.addEventListener('change', sync);
  sync();
  if (matchMedia('(display-mode: standalone)').matches) requestLandscape();
  if ('serviceWorker' in navigator) {
    const controlled = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!controlled) return;
      if (busy()) updateReady = true;
      else location.reload();
    });
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(registration => {
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden && navigator.onLine) registration.update().catch(console.warn);
      });
    }).catch(console.warn);
  }
}

export function applyUpdate(count,missionId) {
  if (!updateReady) return false;
  if (count !== undefined) {
    try { sessionStorage.setItem('restart-zombies', JSON.stringify({count,missionId})); } catch {}
  }
  location.reload();
  return true;
}

export function pendingBattle() {
  try {
    const count = sessionStorage.getItem('restart-zombies');
    if (count !== null) {
      sessionStorage.removeItem('restart-zombies');
      const restart = JSON.parse(count);
      return typeof restart === 'number' ? {count:restart,missionId:'meadow-ridge'} : restart;
    }
  } catch {}
  return null;
}
