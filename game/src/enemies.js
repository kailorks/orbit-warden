// The Hollow Swarm: every enemy kind, how it is made and how it moves each step. Each kind has one
// readable rule (a Mote drifts straight in, a Lancer aims before it strikes, a Bulwark's shield
// turns to face you) so a player learns it in one meeting and spends the rest of the run mastering it.
import { CORE } from './config.js';

export const ENEMY_KINDS = {
  mote: { name: 'Mote', radius: 16, hp: 1, points: 50, color: '#ff4fa3', speed: 62, blurb: 'drifts straight at the gem' },
  seeder: { name: 'Seeder', radius: 23, hp: 2, points: 120, color: '#ffa62b', speed: 46, blurb: 'bursts into two Motes' },
  weaver: { name: 'Weaver', radius: 17, hp: 1, points: 150, color: '#a6ff3d', speed: 44, blurb: 'spirals in around the ring' },
  lancer: { name: 'Lancer', radius: 18, hp: 2, points: 250, color: '#ff3b4f', speed: 90, blurb: 'aims a red line, then strikes' },
  bulwark: { name: 'Bulwark', radius: 27, hp: 5, points: 400, color: '#b67bff', speed: 30, blurb: 'shield faces you: flank it' },
  spore: { name: 'Spore', radius: 10, hp: 1, points: 20, color: '#ff7ad9', speed: 175, blurb: 'spat by the Maw' },
  maw: { name: 'The Maw', radius: 64, hp: 60, points: 3000, color: '#ff2d6f', speed: 60, blurb: 'boss: spits spore fans', boss: true },
  wyrm: { name: 'The Wyrm', radius: 34, hp: 60, points: 4000, color: '#ff7a2b', speed: 0, blurb: 'boss: dives through the ring', boss: true },
  coil: { name: 'Wyrm Coil', radius: 21, hp: 4, points: 150, color: '#ff9d4a', speed: 0, blurb: 'sever it to wound the Wyrm', part: true },
};

/** Bosses and boss body parts: they are not cleared by a lost life and never breach the Heartstone. */
export function isBossPart(enemy) {
  const spec = ENEMY_KINDS[enemy.kind];
  return Boolean(spec.boss || spec.part);
}

const LANCER_AIM_SECONDS = 0.85;
const LANCER_DASH_SPEED = 780;
const LANCER_DASH_SECONDS = 1.3;
const BULWARK_TURN = 1.25;
export const BULWARK_SHIELD_HALF_ARC = 1.05;
const MAW_ORBIT = 262;

let nextId = 1;

/** A new enemy of `kind` at (x, y), its speed scaled by the wave's pace. */
export function makeEnemy(kind, x, y, pace, rng) {
  const spec = ENEMY_KINDS[kind];
  const toCore = Math.atan2(CORE.y - y, CORE.x - x);
  const enemy = {
    id: nextId++,
    kind,
    x,
    y,
    vx: Math.cos(toCore) * spec.speed * pace,
    vy: Math.sin(toCore) * spec.speed * pace,
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    age: 0,
    flash: 0,
    grazed: false,
    alive: true,
    pace,
    phase: rng() * Math.PI * 2,
    spin: rng.sign(),
    state: 'approach',
    timer: 0,
    facing: toCore + Math.PI,
    dashX: 0,
    dashY: 0,
  };
  return enemy;
}

/** The Maw for boss number `count` (1 for wave 5, 2 for wave 10, ...). */
export function makeMaw(x, y, count, rng) {
  const maw = makeEnemy('maw', x, y, 1, rng);
  maw.hp = 60 + count * 30;
  maw.maxHp = maw.hp;
  maw.timer = 1.6;
  maw.spawnTimer = 3.4;
  return maw;
}

/** Distance and angle of a point from the Heartstone. */
export function polar(x, y) {
  const dx = x - CORE.x;
  const dy = y - CORE.y;
  return { distance: Math.hypot(dx, dy), angle: Math.atan2(dy, dx) };
}

function steerToCore(enemy, speed) {
  const angle = Math.atan2(CORE.y - enemy.y, CORE.x - enemy.x);
  enemy.vx = Math.cos(angle) * speed;
  enemy.vy = Math.sin(angle) * speed;
}

function turnToward(current, target, maxStep) {
  let delta = target - current;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return current + Math.max(-maxStep, Math.min(maxStep, delta));
}

/**
 * Moves one enemy a step. `world` gives the warden (ship) and lets the Maw spit spores and call
 * Motes through `spawn(kind, x, y, extra)`.
 */
export function updateEnemy(enemy, world, dt, spawn) {
  const spec = ENEMY_KINDS[enemy.kind];
  const ship = world.ship;
  enemy.age += dt;
  enemy.flash = Math.max(0, enemy.flash - dt);
  switch (enemy.kind) {
    case 'mote': {
      const wobble = Math.sin(enemy.age * 3 + enemy.phase) * 18;
      steerToCore(enemy, spec.speed * enemy.pace);
      enemy.x += (enemy.vx - (enemy.vy / (spec.speed * enemy.pace)) * wobble) * dt;
      enemy.y += (enemy.vy + (enemy.vx / (spec.speed * enemy.pace)) * wobble) * dt;
      return;
    }
    case 'seeder': {
      steerToCore(enemy, spec.speed * enemy.pace);
      break;
    }
    case 'weaver': {
      const where = polar(enemy.x, enemy.y);
      const distance = where.distance - spec.speed * enemy.pace * dt;
      const angle = where.angle + enemy.spin * (0.55 + 70 / Math.max(120, distance)) * enemy.pace * dt;
      enemy.x = CORE.x + Math.cos(angle) * distance;
      enemy.y = CORE.y + Math.sin(angle) * distance;
      return;
    }
    case 'lancer': {
      const where = polar(enemy.x, enemy.y);
      if (enemy.state === 'approach') {
        steerToCore(enemy, spec.speed * enemy.pace);
        if (where.distance < 340) {
          enemy.state = 'aim';
          enemy.timer = LANCER_AIM_SECONDS / Math.min(1.35, enemy.pace);
        }
      } else if (enemy.state === 'aim') {
        enemy.vx *= 0.9;
        enemy.vy *= 0.9;
        enemy.facing = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
        enemy.timer -= dt;
        if (enemy.timer <= 0) {
          enemy.state = 'dash';
          enemy.timer = LANCER_DASH_SECONDS;
          enemy.dashX = Math.cos(enemy.facing);
          enemy.dashY = Math.sin(enemy.facing);
          world.events.push({ type: 'lancerDash', x: enemy.x, y: enemy.y });
        }
      } else if (enemy.state === 'dash') {
        enemy.vx = enemy.dashX * LANCER_DASH_SPEED;
        enemy.vy = enemy.dashY * LANCER_DASH_SPEED;
        enemy.timer -= dt;
        if (enemy.timer <= 0) enemy.state = 'drift';
      } else {
        steerToCore(enemy, 70 * enemy.pace);
      }
      break;
    }
    case 'bulwark': {
      steerToCore(enemy, spec.speed * enemy.pace);
      const toShip = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
      enemy.facing = turnToward(enemy.facing, toShip, BULWARK_TURN * dt);
      break;
    }
    case 'spore': {
      enemy.timer += dt;
      if (enemy.timer > 6) enemy.alive = false;
      break;
    }
    case 'maw': {
      const where = polar(enemy.x, enemy.y);
      if (where.distance > MAW_ORBIT + 4) {
        steerToCore(enemy, 70);
      } else {
        const angle = where.angle + 0.32 * dt * enemy.spin;
        const tx = CORE.x + Math.cos(angle) * MAW_ORBIT;
        const ty = CORE.y + Math.sin(angle) * MAW_ORBIT;
        enemy.vx = (tx - enemy.x) / dt;
        enemy.vy = (ty - enemy.y) / dt;
      }
      enemy.facing = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
      enemy.timer -= dt;
      enemy.spawnTimer -= dt;
      const rage = enemy.hp < enemy.maxHp / 2 ? 1.45 : 1;
      if (enemy.timer <= 0 && where.distance < MAW_ORBIT + 40) {
        enemy.timer = 2.3 / rage;
        const fan = rage > 1 ? 7 : 5;
        for (let index = 0; index < fan; index += 1) {
          const angle = enemy.facing + (index - (fan - 1) / 2) * 0.27;
          spawn('spore', enemy.x + Math.cos(angle) * (enemy.radius + 12), enemy.y + Math.sin(angle) * (enemy.radius + 12), { vx: Math.cos(angle) * 175, vy: Math.sin(angle) * 175 });
        }
        world.events.push({ type: 'mawSpit', x: enemy.x, y: enemy.y });
      }
      if (enemy.spawnTimer <= 0) {
        enemy.spawnTimer = 4.2 / rage;
        for (const side of [-1, 1]) {
          const angle = enemy.facing + side * 1.6;
          spawn('mote', enemy.x + Math.cos(angle) * 60, enemy.y + Math.sin(angle) * 60, {});
        }
      }
      break;
    }
    default:
      break;
  }
  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
}

/** Whether a bolt arriving from (fromX, fromY) strikes a Bulwark's shield instead of its body. */
export function hitsShield(enemy, fromX, fromY) {
  if (enemy.kind !== 'bulwark') return false;
  const from = Math.atan2(fromY - enemy.y, fromX - enemy.x);
  let delta = from - enemy.facing;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return Math.abs(delta) < BULWARK_SHIELD_HALF_ARC;
}
