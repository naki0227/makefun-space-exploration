// Keyboard and mouse input, read every frame. WASD / arrows thrust, Space brakes,
// click sets an autopilot waypoint, E scans near a planet or docks near a station,
// P pauses, M mutes. Keys 1/2/3 trade while docked, 0 undocks.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'brake',
  KeyE: 'interact',
  KeyP: 'pause', Escape: 'pause',
  Enter: 'confirm',
  KeyM: 'mute',
  Digit1: 'buyFuel', Digit2: 'buyRepair', Digit3: 'buySell', Digit0: 'undock',
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let waypoint = null;
  let dockPressed = false;

  function onKeyDown(event) {
    const name = KEYMAP[event.code];
    if (!name) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(name);
    held.add(name);
  }
  function onKeyUp(event) {
    const name = KEYMAP[event.code];
    if (name) held.delete(name);
  }
  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    waypoint = {
      clientX: event.clientX - rect.left,
      clientY: event.clientY - rect.top,
      scaleX: canvas.width / rect.width,
      scaleY: canvas.height / rect.height,
    };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onClick);

  /** The frame's steering: -1/0/1 on each axis, brake, interact held, one-shot flags. */
  function takeFrame() {
    const x = (held.has('right') ? 1 : 0) - (held.has('left') ? 1 : 0);
    const y = (held.has('down') ? 1 : 0) - (held.has('up') ? 1 : 0);
    const frame = {
      x, y,
      brake: held.has('brake'),
      interact: held.has('interact'),
      waypoint: null,
      dockPressed: false,
      buyFuel: pressed.has('buyFuel'),
      buyRepair: pressed.has('buyRepair'),
      buySell: pressed.has('buySell'),
      undock: pressed.has('undock'),
    };
    if (waypoint) {
      frame.waypoint = waypoint;
      waypoint = null;
    }
    if (pressed.has('interact') && !dockPressed) {
      frame.dockPressed = true;
      dockPressed = true;
    }
    if (!held.has('interact')) dockPressed = false;
    pressed.clear();
    return frame;
  }

  /** One-shot screen actions (confirm / pause / mute), consumed on read. */
  function takeActions() {
    let actions = 0;
    if (pressed.has('confirm') || pressed.has('interact')) actions |= ACTION_CONFIRM;
    if (pressed.has('pause')) actions |= ACTION_PAUSE;
    if (pressed.has('mute')) actions |= ACTION_MUTE;
    return actions;
  }

  function clearPressed() { pressed.clear(); }

  return { takeFrame, takeActions, clearPressed };
}
