// The screenshot scenes behind ?shot=<scene>. Each plays the real rules forward from a fresh seeded
// run, steered by the autopilot (which drafts its own boons), and stops on a moment worth showing: a
// busy wave with a chain going, a flare going off, the boon draft, the Maw or the Wyrm mid-fight,
// the title screen over an attract run, and the game over screen after a real run ends. The same
// seed always gives the same frame.
import { CORE, STEP } from './config.js';
import { autopilot } from './autopilot.js';
import { createWorld, stepWorld } from './world.js';
import { drawField } from './render.js';
import { drawGameOver, drawHud, drawTitle } from './hud.js';

const MAX_STEPS = 60 * 60 * 12;

function run(world, until, skill = () => 'good') {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    if (until(world)) return true;
    const controls = autopilot(world, skill(world));
    world.lastControls = controls;
    stepWorld(world, controls, STEP);
    world.events.length = 0;
  }
  return false;
}

const SCENES = {
  play(world) {
    const near = (w) => w.enemies.filter((e) => Math.hypot(e.x - CORE.x, e.y - CORE.y) < 400).length;
    const kinds = (w) => new Set(w.enemies.map((e) => e.kind)).size;
    const aiming = (w) => w.enemies.some((e) => e.kind === 'lancer' && e.state === 'aim');
    run(world, (w) => w.wave.number >= 6 && !w.wave.boss && w.banner === null && w.popups.length <= 4 && w.enemies.length >= 14 && near(w) >= 5 && kinds(w) >= 4 && aiming(w) && w.scoring.chain >= 8);
    return { hud: true };
  },
  boss(world) {
    const spread = (w) => w.enemies.filter((e) => e.kind === 'spore' && e.age > 0.45).length >= 4;
    // The Maw a third hurt, clear of the HUD, its spores fanned out.
    const framed = (m) => m.hp < m.maxHp * 0.75 && m.hp > m.maxHp * 0.4 && m.y > 200 && m.y < 540;
    run(world, (w) => w.banner === null && w.enemies.some((e) => e.kind === 'maw' && framed(e)) && spread(w));
    return { hud: true };
  },
  flare(world) {
    const near = (w) => w.enemies.filter((e) => Math.hypot(e.x - CORE.x, e.y - CORE.y) < 420).length;
    const kinds = (w) => new Set(w.enemies.map((e) => e.kind)).size;
    // Just after a flare goes off, with a mixed swarm closing in.
    run(world, (w) => w.wave.number >= 6 && !w.wave.boss && w.banner === null && w.flare.timer > 0.22 && w.flare.timer < 0.3 && w.enemies.length >= 10 && kinds(w) >= 4 && near(w) >= 4 && w.lives <= 5);
    return { hud: true };
  },
  draft(world) {
    const kinds = (w) => new Set(w.taken.filter((id) => id !== 'mend')).size;
    run(world, (w) => w.waveState === 'draft' && w.wave.number >= 7 && kinds(w) >= 5 && w.draft.time > 0.5 && !w.draft.options.includes('mend'));
    return { hud: true };
  },
  wyrm(world) {
    const head = (w) => w.enemies.find((e) => e.kind === 'wyrm');
    const diving = (h) => h && h.state === 'dive' && h.timer < 1.5 && h.timer > 1.0 && h.links >= 6 && h.hp < h.maxHp * 0.9;
    const kinds = (w) => new Set(w.enemies.map((e) => e.kind)).size;
    // Mid-dive, its brood around it (five kinds on the field) and the warden firing.
    run(world, (w) => w.wave.number === 10 && w.banner === null && diving(head(w)) && w.lives >= 2 && kinds(w) >= 5 && w.bolts.length >= 5, (w) => (w.wave.number >= 10 ? 'fair' : 'good'));
    return { hud: true };
  },
  title(world) {
    run(world, (w) => w.time > 14);
    return { title: true };
  },
  end(world) {
    run(world, (w) => w.mode === 'over' && w.time > 0, (w) => (w.wave.number >= 11 ? 'weak' : 'good'));
    for (let step = 0; step < 50; step += 1) stepWorld(world, world.lastControls, STEP);
    return { hud: true, over: true };
  },
};

/** Draws scene `name` for `seed` onto `ctx` and returns once the frame is final. */
export function renderScene(ctx, name, seed) {
  const scene = SCENES[name] ?? SCENES.play;
  const world = createWorld(seed);
  const view = scene(world);
  const controls = world.lastControls ?? { aimed: false };
  const time = world.time;
  drawField(ctx, world, controls, time, { still: true, hideReticle: view.title || view.over });
  if (view.title) drawTitle(ctx, 0, 0.1);
  else drawHud(ctx, world, 0, time);
  if (view.over) drawGameOver(ctx, world, world.final ? world.final.score : 0, true, 0.1);
}
