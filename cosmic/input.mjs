// Each finger owns its own control. Abilities fire on contact, without waiting
// for the browser to synthesize a click after the movement finger is released.
export function bindAbilityButton(button, activate) {
  const pressed = new Set();
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.disabled) return;
    event.preventDefault();
    pressed.add(event.pointerId);
    button.setPointerCapture?.(event.pointerId);
    button.classList.add('held');
    activate();
  });
  const release = event => {
    pressed.delete(event.pointerId);
    if (!pressed.size) button.classList.remove('held');
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, release);
  button.addEventListener('click', event => {
    // Keyboard and assistive-technology activation has no pointer click count.
    if (event.detail === 0 && !button.disabled) activate();
  });
}

export function movementInput(keys, holds, stick) {
  return {
    forward: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) + stick.y,
    strafe: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + stick.x,
    vertical: (keys.has('KeyR') || holds.up ? 1 : 0) - (keys.has('KeyF') || holds.down ? 1 : 0),
    boost: keys.has('Space') || holds.boost,
    fire: keys.has('Digit1') || holds.fire
  };
}
