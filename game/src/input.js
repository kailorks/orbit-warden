// Keyboard and mouse, read into one plain `controls` object the world steps on: which way to
// orbit, where the mouse aims (in field coordinates), whether to fire, and one-shot presses
// (flare, start, pause, a boon card picked with 1/2/3, a left/right nudge) that the game consumes
// once per frame.
import { FIELD } from './config.js';

const LEFT_KEYS = new Set(['KeyA', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['KeyD', 'ArrowRight']);
const FIRE_KEYS = new Set(['KeyJ', 'KeyZ']);
const FLARE_KEYS = new Set(['Space', 'KeyK', 'KeyX']);
const START_KEYS = new Set(['Enter', 'NumpadEnter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);
const PICK_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Numpad1: 0, Numpad2: 1, Numpad3: 2 };

/** A fresh controls object: what the world reads each step. */
export function createControls() {
  return { turn: 0, aimX: FIELD.width / 2, aimY: 80, fire: false, flare: false, start: false, clicked: false, pause: false, mute: false, pick: -1, nav: 0, aimed: false };
}

/** Wires the canvas and window to `controls`; returns a function that clears the one-shot presses. */
export function attachInput(canvas, controls, onFirstGesture) {
  const held = new Set();
  let mouseFire = false;
  const refreshTurn = () => {
    let turn = 0;
    for (const code of held) {
      if (LEFT_KEYS.has(code)) turn -= 1;
      if (RIGHT_KEYS.has(code)) turn += 1;
    }
    controls.turn = Math.max(-1, Math.min(1, turn));
    controls.fire = mouseFire || [...held].some((code) => FIRE_KEYS.has(code));
  };
  const toField = (event) => {
    const box = canvas.getBoundingClientRect();
    controls.aimX = ((event.clientX - box.left) / box.width) * FIELD.width;
    controls.aimY = ((event.clientY - box.top) / box.height) * FIELD.height;
    controls.aimed = true;
  };

  window.addEventListener('keydown', (event) => {
    onFirstGesture();
    if (FLARE_KEYS.has(event.code) && !event.repeat) controls.flare = true;
    if (START_KEYS.has(event.code) && !event.repeat) {
      controls.start = true;
      controls.clicked = false;
    }
    if (event.code in PICK_KEYS && !event.repeat) controls.pick = PICK_KEYS[event.code];
    if (!event.repeat && LEFT_KEYS.has(event.code)) controls.nav = -1;
    if (!event.repeat && RIGHT_KEYS.has(event.code)) controls.nav = 1;
    if (PAUSE_KEYS.has(event.code) && !event.repeat) controls.pause = true;
    if (MUTE_KEYS.has(event.code) && !event.repeat) controls.mute = true;
    held.add(event.code);
    refreshTurn();
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
    refreshTurn();
  });
  window.addEventListener('blur', () => {
    held.clear();
    mouseFire = false;
    refreshTurn();
  });
  canvas.addEventListener('mousemove', toField);
  canvas.addEventListener('mousedown', (event) => {
    onFirstGesture();
    toField(event);
    if (event.button === 0) {
      mouseFire = true;
      controls.start = true;
      controls.clicked = true;
    }
    if (event.button === 2) controls.flare = true;
    refreshTurn();
  });
  window.addEventListener('mouseup', (event) => {
    if (event.button === 0) mouseFire = false;
    refreshTurn();
  });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return () => {
    controls.flare = false;
    controls.start = false;
    controls.clicked = false;
    controls.pick = -1;
    controls.nav = 0;
    controls.pause = false;
    controls.mute = false;
  };
}
