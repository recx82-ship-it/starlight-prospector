// Starlight Prospector — keyboard and mouse.
// One clear job: turn raw key and pointer events into one input frame the
// world steps with, and remember where the pilot clicked on the map.

export function makeInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 },
    /** True on the frame a key was pressed (edge, not hold). */
    pressed: new Set(),
  };
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'thrust', KeyW: 'thrust',
  ArrowDown: 'brake', KeyS: 'brake',
  Space: 'brake',
  KeyE: 'interact',
  Enter: 'confirm',
  KeyR: 'restart',
  KeyP: 'pause',
  KeyM: 'mute',
};

export function attachInput(input, canvas) {
  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) input.pressed.add(action);
    input.keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());
  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
    input.mouse.clicked = true;
    input.mouse.clickX = input.mouse.x;
    input.mouse.clickY = input.mouse.y;
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouse.x = e.clientX - rect.left;
    input.mouse.y = e.clientY - rect.top;
  });
}

/** The frame the world steps with: held keys plus this frame's edges. */
export function readFrame(input) {
  const frame = {
    left: input.keys.has('left'),
    right: input.keys.has('right'),
    thrust: input.keys.has('thrust'),
    brake: input.keys.has('brake'),
    interact: input.keys.has('interact'),
    confirm: input.pressed.has('confirm'),
    restart: input.pressed.has('restart'),
    pause: input.pressed.has('pause'),
    click: input.mouse.clicked,
    clickX: input.mouse.clickX,
    clickY: input.mouse.clickY,
    mouseX: input.mouse.x,
    mouseY: input.mouse.y,
  };
  input.pressed.clear();
  input.mouse.clicked = false;
  return frame;
}
