// input.js — keyboard and mouse, translated into match intentions. Held
// keys drive movement and sprinting; fresh presses become one-shot events
// (pass, tackle, switch, pause) that the match consumes; the mouse aims
// passes and shots through the camera's inverse projection.

import { unproject } from './projection.js';

const held = new Set();
const pressed = new Set();
let mouseX = 640;
let mouseY = 360;
let mouseDown = false;
let clicked = false;

const KEY_ALIASES = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyJ: 'pass', KeyZ: 'pass',
  KeyK: 'shoot', KeyX: 'shoot',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', KeyL: 'sprint',
  Space: 'tackle',
  KeyQ: 'switch', Tab: 'switch',
  KeyP: 'pause', Escape: 'pause',
  KeyR: 'restart',
  Enter: 'confirm',
  KeyM: 'mute',
  Digit1: 'diff1', Digit2: 'diff2', Digit3: 'diff3',
};

export function attachInput(canvas) {
  window.addEventListener('keydown', (event) => {
    const name = KEY_ALIASES[event.code];
    if (!name) return;
    if (['up', 'down', 'left', 'right', 'tackle', 'switch'].includes(name)) event.preventDefault();
    if (!held.has(name)) pressed.add(name);
    held.add(name);
  });
  window.addEventListener('keyup', (event) => {
    const name = KEY_ALIASES[event.code];
    if (name) held.delete(name);
  });
  window.addEventListener('blur', () => {
    held.clear();
    mouseDown = false;
  });
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouseX = ((event.clientX - rect.left) / rect.width) * 1280;
    mouseY = ((event.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button === 0) {
      mouseDown = true;
      clicked = true;
      pressed.add('pass');
    }
    if (event.button === 2) {
      pressed.add('shoot');
      held.add('shoot');
    }
  });
  canvas.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouseDown = false;
    if (event.button === 2) held.delete('shoot');
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export function isHeld(name) {
  return held.has(name);
}

// True once per fresh press; the press is spent by asking.
export function wasPressed(name) {
  if (!pressed.has(name)) return false;
  pressed.delete(name);
  return true;
}

export function clearPresses() {
  pressed.clear();
  clicked = false;
}

export function wasClicked() {
  const was = clicked;
  clicked = false;
  return was;
}

export function mouseScreen() {
  return { x: mouseX, y: mouseY, down: mouseDown };
}

// Where the mouse is pointing on the turf, in field metres.
export function aimPoint() {
  return unproject(mouseX, mouseY);
}

// The movement intention from the held keys, as a unit-ish vector.
export function moveVector() {
  let x = 0;
  let y = 0;
  if (held.has('left')) x -= 1;
  if (held.has('right')) x += 1;
  if (held.has('up')) y -= 1;
  if (held.has('down')) y += 1;
  const len = Math.hypot(x, y);
  if (len > 1) { x /= len; y /= len; }
  return { x, y };
}
