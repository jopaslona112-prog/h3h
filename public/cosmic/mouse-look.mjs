// Pointer lock keeps relative mouse motion working at the edge of the screen.
export function createMouseLook({canvas, document, isPlaying, onMove, onUnlock, onChange = () => {}, onError = () => {}}) {
  let wasLocked = false, expectedRelease = false, pending = false;
  const locked = () => document.pointerLockElement === canvas;
  function release() {
    if (locked()) { expectedRelease = true; document.exitPointerLock(); }
  }
  function failed() { if (pending) { pending = false; onError(); } }
  function request() {
    if (!isPlaying() || locked() || pending) return;
    if (!canvas.requestPointerLock) { onError(); return; }
    expectedRelease = false; pending = true;
    try { const result = canvas.requestPointerLock(); result?.catch?.(failed); } catch { failed(); }
  }
  document.addEventListener('pointerlockchange', () => {
    const active = locked();
    if (active) { pending = false; wasLocked = true; if (!isPlaying()) release(); }
    else if (wasLocked) {
      wasLocked = false; const intentional = expectedRelease; expectedRelease = false;
      if (!intentional && isPlaying()) onUnlock();
    }
    onChange(active);
  });
  document.addEventListener('pointerlockerror', failed);
  document.addEventListener('mousemove', event => {
    if (locked() && isPlaying()) onMove(Number(event.movementX) || 0, Number(event.movementY) || 0);
  });
  return {request, release, locked};
}
