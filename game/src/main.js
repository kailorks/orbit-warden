// Orbit Warden: boots the canvas, runs the fixed-step game loop and switches between the title,
// play, pause and game over screens. Restarting is instant: Enter or a click on the game over screen
// starts a fresh run in the same frame. With ?shot=<scene> in the address it draws a screenshot
// scene instead (see shots.js).
import { FIELD, STEP } from './config.js';
import { attachInput, createControls } from './input.js';
import { createAudio } from './audio.js';
import { autopilot } from './autopilot.js';
import { createWorld, stepWorld } from './world.js';
import { drawField } from './render.js';
import { drawGameOver, drawHud, drawPaused, drawTitle } from './hud.js';
import { renderScene } from './shots.js';
import { BOONS } from './boons.js';

const BEST_KEY = 'orbit-warden.best';
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
canvas.width = FIELD.width;
canvas.height = FIELD.height;

/** Letterboxes the 16:9 field inside the window. */
function fitCanvas() {
  const width = window.innerWidth || FIELD.width;
  const height = window.innerHeight || FIELD.height;
  const scale = Math.min(width / FIELD.width, height / FIELD.height);
  canvas.style.width = `${Math.floor(FIELD.width * scale)}px`;
  canvas.style.height = `${Math.floor(FIELD.height * scale)}px`;
  canvas.style.left = `${Math.floor((width - FIELD.width * scale) / 2)}px`;
  canvas.style.top = `${Math.floor((height - FIELD.height * scale) / 2)}px`;
}

function readBest() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private mode: the best score lasts for this visit only.
  }
}

function startGame() {
  const params = new URLSearchParams(location.search);
  fitCanvas();
  window.addEventListener('resize', fitCanvas);
  const shot = params.get('shot');
  if (shot !== null) {
    renderScene(ctx, shot, Number(params.get('seed') ?? 1) || 1);
    document.body.dataset.ready = '1';
    return;
  }

  const audio = createAudio();
  const controls = createControls();
  const clearPresses = attachInput(canvas, controls, () => audio.unlock());
  let best = readBest();
  let screen = 'title';
  let world = createWorld(Date.now() % 100000);
  let attract = createWorld(7);
  let newBest = false;
  let last = performance.now();
  let lag = 0;
  let clock = 0;

  const begin = () => {
    world = createWorld((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    screen = 'play';
    newBest = false;
    status.textContent = 'Wave 1. Guard the Heartstone.';
  };

  function update(dt) {
    clock += dt;
    if (controls.mute) audio.toggleMute();
    if (screen === 'title') {
      stepWorld(attract, autopilot(attract), dt);
      attract.events.length = 0;
      if (attract.mode === 'over') attract = createWorld(Math.floor(clock * 1000));
      if (controls.start) begin();
    } else if (screen === 'play') {
      if (controls.pause) {
        screen = 'paused';
        return;
      }
      stepWorld(world, controls, dt);
      audio.play(world.events, world.scoring.chain);
      audio.pulse(dt, world.wave.number, world.mode === 'play');
      for (const event of world.events) {
        if (event.type === 'wave') status.textContent = `Wave ${event.number}`;
        if (event.type === 'draft') status.textContent = `Choose a boon: ${world.draft.options.map((id, index) => `${index + 1} ${BOONS[id].name}`).join(', ')}.`;
        if (event.type === 'boon') status.textContent = `Boon taken: ${BOONS[event.id].name}.`;
        if (event.type === 'lifeLost') status.textContent = `Life lost: ${event.reason}. ${world.lives} left.`;
      }
      world.events.length = 0;
      if (world.mode === 'over') {
        screen = 'over';
        if (world.final.score > best) {
          best = world.final.score;
          newBest = true;
          saveBest(best);
        }
        status.textContent = `Game over. Final score ${world.final.score}.`;
      }
    } else if (screen === 'paused') {
      if (controls.pause || controls.start) screen = 'play';
    } else if (screen === 'over') {
      stepWorld(world, controls, dt);
      world.events.length = 0;
      if (controls.start) begin();
    }
    clearPresses();
  }

  function draw() {
    if (screen === 'title') {
      drawField(ctx, attract, { aimed: false }, clock, { hideReticle: true });
      drawTitle(ctx, best, clock);
      return;
    }
    drawField(ctx, world, controls, clock, { hideReticle: screen !== 'play' });
    drawHud(ctx, world, best, clock);
    if (screen === 'paused') drawPaused(ctx);
    if (screen === 'over') drawGameOver(ctx, world, best, newBest, clock);
  }

  function frame(now) {
    lag += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (lag >= STEP) {
      update(STEP);
      lag -= STEP;
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

startGame();
