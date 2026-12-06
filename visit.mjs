import {sendNotification} from './notifications.mjs';
let started = false;
async function notifyVisit() {
  if (started || document.visibilityState !== 'visible') return;
  started = true;
  const key = 'h3h.visit-notified-at', now = Date.now();
  try { const last = Number(sessionStorage.getItem(key)); if (last > 0 && now - last >= 0 && now - last < 60000) return; } catch {}
  try {
    await sendNotification('visit');
    try { sessionStorage.setItem(key, String(now)); } catch {}
  } catch (error) { console.warn('H3H: уведомление о посещении не подтверждено', error.name, error.message); }
}
if (document.visibilityState === 'visible') notifyVisit();
document.addEventListener('visibilitychange', notifyVisit);
