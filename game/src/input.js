// Golden Boot Derby — keyboard + mouse input, as action flags.
// WASD/arrows move, Space shoots (hold to charge), Shift sprints, click
// passes toward the click, P/Esc pauses, M mutes, Enter/Space confirms.
export const ACTIONS = { CONFIRM: 1, PAUSE: 2, MUTE: 4, SHOOT: 8 };

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]);

export function createInput(canvas) {
  const held = new Set();
  const actions = { flags: 0 };
  let passTarget = null;
  let mouseX = 0;
  let mouseY = 0;
  let shootHeld = false;
  let shootReleased = false;

  function canvasPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onKeyDown(event) {
    if (MOVE_KEYS.has(event.code) || event.code === 'Space') event.preventDefault();
    if (event.repeat) return;
    held.add(event.code);
    if (event.code === 'Space') {
      shootHeld = true;
      actions.flags |= ACTIONS.SHOOT | ACTIONS.CONFIRM;
    }
    if (event.code === 'Enter') actions.flags |= ACTIONS.CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions.flags |= ACTIONS.PAUSE;
    if (event.code === 'KeyM') actions.flags |= ACTIONS.MUTE;
  }

  function onKeyUp(event) {
    held.delete(event.code);
    if (event.code === 'Space') {
      shootHeld = false;
      shootReleased = true;
    }
  }

  function onPointerMove(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
  }

  function onPointerDown(event) {
    const p = canvasPoint(event.clientX, event.clientY);
    mouseX = p.x;
    mouseY = p.y;
    passTarget = { x: p.x, y: p.y };
    actions.flags |= ACTIONS.CONFIRM;
  }

  function onBlur() {
    held.clear();
    shootHeld = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);

  function axes() {
    let ax = 0;
    let ay = 0;
    if (held.has('KeyA') || held.has('ArrowLeft')) ax -= 1;
    if (held.has('KeyD') || held.has('ArrowRight')) ax += 1;
    if (held.has('KeyW') || held.has('ArrowUp')) ay -= 1;
    if (held.has('KeyS') || held.has('ArrowDown')) ay += 1;
    const len = Math.hypot(ax, ay);
    if (len > 1) { ax /= len; ay /= len; }
    return { ax, ay };
  }

  return {
    axes,
    shooting() { return shootHeld; },
    sprinting() { return held.has('ShiftLeft') || held.has('ShiftRight'); },
    mouse() { return { x: mouseX, y: mouseY }; },
    takeShootRelease() {
      const released = shootReleased;
      shootReleased = false;
      return released;
    },
    takePass() {
      const target = passTarget;
      passTarget = null;
      return target;
    },
    takeActions() {
      const flags = actions.flags;
      actions.flags = 0;
      return flags;
    },
  };
}
