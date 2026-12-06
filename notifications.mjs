export function visitorPayload() {
  return {language:navigator.language, screen:`${screen.width}×${screen.height}`, viewport:`${innerWidth}×${innerHeight}`, referrer:document.referrer};
}
export const requestId = () => crypto.randomUUID?.() || `${Date.now()}_${Math.random().toString(36).slice(2)}`;
export async function sendNotification(kind, payload = {}, id = requestId()) {
  const response = await fetch(`https://iridescent-lolly-73cae4.netlify.app/api/${kind}`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({...visitorPayload(), ...payload, requestId:id}), credentials:'same-origin', keepalive:kind === 'visit', signal:AbortSignal.timeout(15000)});
  let result;
  try { result = await response.json(); } catch { throw new Error('ENDPOINT_MISSING'); }
  if (!response.ok || result.delivered !== true) throw new Error(result.error || `HTTP_${response.status}`);
  return result;
}
