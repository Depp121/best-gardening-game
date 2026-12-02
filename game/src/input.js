// Keyboard and pointer input. Held keys give a movement direction; one-shot presses (start,
// pause, use, select seed, shop, sleep, sell) are queued as flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice. A mouse click is a
// "use" aimed at a point in field (viewport) coordinates; the world converts it with its
// camera. While the shop is open, keys 1-4 buy seeds instead of selecting them.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const DIGITS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 };

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let actions = 0;
  let usePoint = null;
  let useKey = false;
  let select = -1;
  let shop = false;
  let sleep = false;
  let sell = false;
  let cycle = false;
  let muted = false;
  let mouse = { x: 0, y: 0 };

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyE') {
      if (!event.repeat) useKey = true;
    } else if (event.code === 'KeyB') {
      if (!event.repeat) shop = true;
    } else if (event.code === 'KeyT') {
      if (!event.repeat) sleep = true;
    } else if (event.code === 'KeyJ') {
      if (!event.repeat) sell = true;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) cycle = true;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) muted = true;
    } else if (event.code in DIGITS) {
      if (!event.repeat) select = DIGITS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
  });
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    usePoint = { x: mouse.x, y: mouse.y };
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    const rect = target.getBoundingClientRect();
    mouse = { x: event.clientX - rect.left, y: event.clientY - rect.top };
  });

  return {
    /** Movement direction, each component -1, 0 or 1. */
    move() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click point (canvas CSS pixels) since the last call, or null. */
    takeUsePoint() {
      const point = usePoint;
      usePoint = null;
      return point;
    },
    /** Whether E was pressed since the last call. */
    takeUseKey() {
      const taken = useKey;
      useKey = false;
      return taken;
    },
    /** Seed slot index 0-3 chosen with keys 1-4, or -1. */
    takeSelect() {
      const taken = select;
      select = -1;
      return taken;
    },
    takeShop() {
      const taken = shop;
      shop = false;
      return taken;
    },
    /** Whether T (sleep until tomorrow) was pressed since the last call. */
    takeSleep() {
      const taken = sleep;
      sleep = false;
      return taken;
    },
    /** Whether J (sell all harvest) was pressed since the last call. */
    takeSell() {
      const taken = sell;
      sell = false;
      return taken;
    },
    /** Whether Q (cycle the selected seed) was pressed since the last call. */
    takeCycle() {
      const taken = cycle;
      cycle = false;
      return taken;
    },
    takeMute() {
      const taken = muted;
      muted = false;
      return taken;
    },
    /** Last known mouse position in canvas CSS pixels. */
    mouse() {
      return mouse;
    },
  };
}
