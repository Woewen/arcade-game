// Keyboard + mouse input. Held keys are read every frame; one-shot presses
// (confirm, pause, mute, dash) are queued as bits and taken once per frame
// with takeActions(), so a press is never seen twice or lost between systems.
export const ACTION_CONFIRM = 1 << 0;
export const ACTION_PAUSE = 1 << 1;
export const ACTION_MUTE = 1 << 2;
export const ACTION_DASH = 1 << 3;
export const ACTION_RESTART = 1 << 4;

const KEY_ACTIONS = {
  Space: ACTION_CONFIRM,
  Enter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE,
  Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
  ShiftLeft: ACTION_DASH,
  ShiftRight: ACTION_DASH,
  KeyK: ACTION_DASH,
  KeyX: ACTION_DASH,
};

export function createInput(canvas) {
  const held = new Set();
  let queued = 0;

  function onKeyDown(event) {
    if (event.repeat) {
      held.add(event.code);
      return;
    }
    held.add(event.code);
    const action = KEY_ACTIONS[event.code];
    if (action) queued |= action;
    if (
      event.code === 'Space' ||
      event.code.startsWith('Arrow') ||
      event.code === 'KeyJ' ||
      event.code === 'KeyZ'
    ) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onBlur() {
    held.clear();
  }

  function onPointerDown() {
    // A click is both "confirm" (start / restart) and "dash" in play.
    queued |= ACTION_CONFIRM | ACTION_DASH;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', onPointerDown);

  function steer() {
    let x = 0;
    let y = 0;
    if (held.has('KeyA') || held.has('ArrowLeft')) x -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) x += 1;
    if (held.has('KeyW') || held.has('ArrowUp')) y -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) y += 1;
    return { x, y };
  }

  function firing() {
    return held.has('Space') || held.has('KeyJ') || held.has('KeyZ');
  }

  function takeActions() {
    const actions = queued;
    queued = 0;
    return actions;
  }

  return { steer, firing, takeActions };
}
