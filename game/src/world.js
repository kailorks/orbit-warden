// The rules of Orbit Warden, stepped at a fixed rate: waves arrive, bolts, drones and the flare
// destroy enemies, an enemy that touches the warden or reaches the Heartstone costs a life (and the
// banner says which), every cleared wave opens a boon draft, and the run ends when the last life is
// gone. Nothing here draws or plays a sound: it pushes `events` that the renderer and the audio read.
import { ARENA, BOLT, CORE, FLARE, SHIP, WAVE } from './config.js';
import { createRandom } from './random.js';
import { ENEMY_KINDS, hitsShield, isBossPart, makeEnemy, makeMaw, updateEnemy } from './enemies.js';
import { buildWave } from './waves.js';
import { createWarden, releaseFlare, updateDrones, updateWarden } from './warden.js';
import { addPoints, awardGraze, awardKill, awardWaveClear, createScore, tickChain } from './scoring.js';
import { burst, createEffects, flash, shake, shockRing, updateEffects } from './effects.js';
import { BOONS, createBoons, deriveStats, openDraft, stepDraft, takeBoon } from './boons.js';
import { headArmoured, makeWyrm, severCoil, updateWyrmPart } from './wyrm.js';
import { drawGoals, updateGoals } from './goals.js';

const SPAWN_MARGIN = 26;
export const SPAWN_DELAY = 0.9;

/** A new run from `seed`, starting at wave `firstWave`. */
export function createWorld(seed, firstWave = 1) {
  const rng = createRandom(seed);
  const world = {
    seed,
    rng,
    time: 0,
    mode: 'play',
    lives: SHIP.startLives,
    ship: createWarden(),
    bolts: [],
    enemies: [],
    popups: [],
    events: [],
    fx: createEffects(createRandom(seed ^ 0x5bd1e995)),
    scoring: createScore(),
    flare: { charge: 0, timer: 0, x: 0, y: 0 },
    wave: null,
    waveState: 'fight',
    clearTimer: 0,
    lostThisWave: false,
    banner: null,
    deathReason: '',
    dyingTimer: 0,
    final: null,
    boons: createBoons(),
    stats: null,
    taken: [],
    draft: null,
    wardLeft: 0,
    drones: [],
    bossesFelled: 0,
    coilsSevered: 0,
    flawlessWaves: 0,
    bestFlare: 0,
    goals: drawGoals(createRandom(seed ^ 0x2545f491)),
  };
  world.stats = deriveStats(world.boons);
  startWave(world, firstWave);
  return world;
}

function startWave(world, number) {
  world.wave = buildWave(number, world.rng);
  world.waveState = 'fight';
  world.lostThisWave = false;
  world.wardLeft = world.stats.wards;
  world.banner = { text: world.wave.title, sub: world.wave.subtitle, time: WAVE.introSeconds, color: world.wave.boss ? '#ff4f7b' : '#3ff3ff' };
  world.events.push({ type: 'wave', number });
}

/** Where a ray from the Heartstone at `angle` leaves the arena, just past its edge. */
export function edgePoint(angle) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const tx = dx > 0 ? (ARENA.right + SPAWN_MARGIN - CORE.x) / dx : dx < 0 ? (ARENA.left - SPAWN_MARGIN - CORE.x) / dx : Infinity;
  const ty = dy > 0 ? (ARENA.bottom + SPAWN_MARGIN - CORE.y) / dy : dy < 0 ? (ARENA.top - SPAWN_MARGIN - CORE.y) / dy : Infinity;
  const t = Math.min(tx, ty);
  return { x: CORE.x + dx * t, y: CORE.y + dy * t };
}

function spawnEnemy(world, kind, x, y, extra) {
  const enemy = makeEnemy(kind, x, y, world.wave.pace, world.rng);
  if (kind !== 'mote' && kind !== 'spore') {
    enemy.hp += world.wave.armor;
    enemy.maxHp = enemy.hp;
  }
  if (extra.vx !== undefined) {
    enemy.vx = extra.vx;
    enemy.vy = extra.vy;
  }
  world.enemies.push(enemy);
  return enemy;
}

function runDirector(world, dt) {
  const wave = world.wave;
  wave.time += dt;
  while (wave.next < wave.spawns.length && wave.spawns[wave.next].at + SPAWN_DELAY <= wave.time) {
    const spawn = wave.spawns[wave.next];
    wave.next += 1;
    const point = edgePoint(spawn.angle);
    if (spawn.kind === 'maw' || spawn.kind === 'wyrm') {
      if (spawn.kind === 'maw') world.enemies.push(makeMaw(point.x, point.y, spawn.boss, world.rng));
      else world.enemies.push(...makeWyrm(point.x, point.y, spawn.boss, world.rng));
      world.events.push({ type: 'bossArrives' });
      shake(world.fx, 10);
    } else {
      spawnEnemy(world, spawn.kind, point.x, point.y, {});
    }
  }
  if (world.waveState === 'fight' && wave.next >= wave.spawns.length && world.enemies.length === 0) {
    const bonus = awardWaveClear(world, wave.number, !world.lostThisWave);
    if (bonus > 0) world.flawlessWaves += 1;
    world.waveState = 'clear';
    world.clearTimer = WAVE.breakSeconds + (bonus > 0 ? 0.6 : 0);
    world.banner = { text: `WAVE ${wave.number} CLEAR`, sub: bonus > 0 ? `FLAWLESS  +${bonus.toLocaleString('en-US')}` : 'Next wave incoming', time: world.clearTimer, color: '#7dffb2' };
    world.events.push({ type: 'waveClear', flawless: bonus > 0 });
  } else if (world.waveState === 'clear') {
    world.clearTimer -= dt;
    if (world.clearTimer <= 0) {
      const draft = openDraft(world);
      if (draft.options.length === 0) {
        startWave(world, wave.number + 1);
        return;
      }
      world.waveState = 'draft';
      world.draft = draft;
      world.bolts.length = 0;
      world.events.push({ type: 'draft' });
    }
  }
}

/** The boon draft between waves: waits for a pick, applies it and sends the next wave. */
function runDraft(world, controls, dt) {
  const id = stepDraft(world, controls, dt);
  if (id === null) return;
  takeBoon(world, id);
  world.events.push({ type: 'boon', id });
  const spec = BOONS[id];
  world.popups.push({ x: world.ship.x, y: world.ship.y - 34, text: spec.name, tag: '', life: 1.4, max: 1.4, color: spec.color, big: false });
  world.draft = null;
  startWave(world, world.wave.number + 1);
}

/** Destroys `enemy`, scores it, and lets a Seeder burst, a Wyrm coil wound its head, or a boss fall. */
function destroy(world, enemy, byFlare) {
  if (!enemy.alive) return;
  enemy.alive = false;
  const spec = ENEMY_KINDS[enemy.kind];
  awardKill(world, enemy, byFlare);
  burst(world.fx, enemy.x, enemy.y, spec.color, spec.boss ? 140 : 16 + enemy.radius, spec.boss ? 520 : 260);
  shockRing(world.fx, enemy.x, enemy.y, spec.color, enemy.radius * (spec.boss ? 5 : 3.2), spec.boss ? 0.6 : 0.35);
  shake(world.fx, spec.boss ? 16 : enemy.radius > 18 ? 4 : 1.5);
  world.events.push({ type: 'kill', kind: enemy.kind, x: enemy.x, y: enemy.y });
  if (enemy.kind === 'seeder') {
    const heading = Math.atan2(enemy.vy, enemy.vx);
    for (const side of [-1, 1]) {
      const angle = heading + side * Math.PI / 2;
      const child = spawnEnemy(world, 'mote', enemy.x + Math.cos(angle) * 14, enemy.y + Math.sin(angle) * 14, {});
      child.x += Math.cos(angle) * 10;
    }
  }
  if (enemy.kind === 'coil') world.coilsSevered += 1;
  if (enemy.kind === 'coil' && severCoil(world, enemy)) destroy(world, enemy.head, byFlare);
  if (spec.boss) {
    world.bossesFelled += 1;
    for (const other of world.enemies) {
      if (other.kind === 'spore' && other.alive) other.alive = false;
      if (other.kind === 'coil' && other.alive && other.head === enemy) destroy(world, other, true);
    }
    flash(world.fx, '#ffd0e0', 0.8);
    world.banner = { text: `${spec.name.toUpperCase()} FALLS`, sub: `+${spec.points.toLocaleString('en-US')} and more`, time: 2, color: '#ffd25a' };
  }
}

/** Costs a life, says why, and clears the space around the Heartstone and the warden. */
function loseLife(world, reason) {
  world.lives -= 1;
  world.lostThisWave = true;
  world.deathReason = reason;
  world.scoring.chain = 0;
  world.ship.invulnerable = SHIP.invulnerable;
  world.flare.charge = Math.min(1, world.flare.charge + 0.35);
  burst(world.fx, world.ship.x, world.ship.y, '#3ff3ff', 60, 420);
  shockRing(world.fx, CORE.x, CORE.y, '#ff3b4f', 300, 0.6);
  shake(world.fx, 14);
  flash(world.fx, '#ff3050', 0.55);
  for (const enemy of world.enemies) {
    if (isBossPart(enemy) || !enemy.alive) continue;
    const nearCore = Math.hypot(enemy.x - CORE.x, enemy.y - CORE.y) < 260;
    const nearShip = Math.hypot(enemy.x - world.ship.x, enemy.y - world.ship.y) < 170;
    if (nearCore || nearShip) {
      enemy.alive = false;
      burst(world.fx, enemy.x, enemy.y, ENEMY_KINDS[enemy.kind].color, 10, 200);
    }
  }
  world.events.push({ type: 'lifeLost', reason });
  if (world.lives <= 0) {
    world.mode = 'dying';
    world.dyingTimer = 1.6;
    world.banner = { text: 'WARDEN DOWN', sub: reason, time: 1.6, color: '#ff3b4f' };
  } else {
    world.banner = { text: 'LIFE LOST', sub: reason, time: 1.8, color: '#ff3b4f' };
  }
}

/** Deals `damage` to `enemy` (from a bolt or a drone); destroys it when its hit points run out. */
function hurt(world, enemy, damage, x, y) {
  enemy.hp -= damage;
  enemy.flash = 0.08;
  if (enemy.hp <= 0) destroy(world, enemy, false);
  else {
    burst(world.fx, x, y, '#ffffff', 3, 120);
    world.events.push({ type: 'hit' });
  }
}

function moveBolts(world, dt) {
  for (const bolt of world.bolts) {
    bolt.x += bolt.vx * dt;
    bolt.y += bolt.vy * dt;
    bolt.life -= dt;
    if (bolt.life <= 0) continue;
    for (const enemy of world.enemies) {
      if (!enemy.alive || bolt.hits.includes(enemy.id)) continue;
      const reach = enemy.radius + BOLT.radius;
      if ((bolt.x - enemy.x) ** 2 + (bolt.y - enemy.y) ** 2 > reach * reach) continue;
      if (hitsShield(enemy, bolt.x - bolt.vx * 0.04, bolt.y - bolt.vy * 0.04) || headArmoured(enemy)) {
        bolt.life = 0;
        burst(world.fx, bolt.x, bolt.y, '#e2ccff', 5, 160);
        world.events.push({ type: 'deflect' });
        break;
      }
      bolt.hits.push(enemy.id);
      if (bolt.pierce > 0) bolt.pierce -= 1;
      else bolt.life = 0;
      hurt(world, enemy, BOLT.damage, bolt.x, bolt.y);
      break;
    }
  }
  world.bolts = world.bolts.filter((bolt) => bolt.life > 0 && bolt.x > ARENA.left - 30 && bolt.x < ARENA.right + 30 && bolt.y > ARENA.top - 30 && bolt.y < ARENA.bottom + 30);
}

/** Each drone that touches an enemy deals it a blow, then needs a moment before the next. */
function droneStrikes(world) {
  for (const drone of world.drones) {
    if (drone.cooldown > 0) continue;
    for (const enemy of world.enemies) {
      if (!enemy.alive) continue;
      if (Math.hypot(enemy.x - drone.x, enemy.y - drone.y) > enemy.radius + drone.radius) continue;
      drone.cooldown = 0.3;
      hurt(world, enemy, 1, drone.x, drone.y);
      break;
    }
  }
}

function resolveFlare(world) {
  const radius = world.stats.flareRadius;
  world.flare.radius = radius;
  let caught = 0;
  for (const enemy of world.enemies) {
    if (!enemy.alive) continue;
    if (Math.hypot(enemy.x - world.flare.x, enemy.y - world.flare.y) > radius + enemy.radius) continue;
    caught += 1;
    if (isBossPart(enemy)) {
      // Bosses and their armoured coils only take a heavy blow; everything else is gone.
      enemy.hp -= ENEMY_KINDS[enemy.kind].boss ? FLARE.bossDamage : FLARE.bossDamage / 3;
      enemy.flash = 0.2;
      if (enemy.hp <= 0) destroy(world, enemy, true);
    } else destroy(world, enemy, true);
  }
  world.bestFlare = Math.max(world.bestFlare, caught);
  shockRing(world.fx, world.flare.x, world.flare.y, '#fff27a', radius, FLARE.duration);
  burst(world.fx, world.flare.x, world.flare.y, '#fff27a', 70, 520);
  flash(world.fx, '#fff6b0', 0.35);
  shake(world.fx, 8);
}

function moveEnemies(world, dt) {
  const ship = world.ship;
  const spawn = (kind, x, y, extra) => spawnEnemy(world, kind, x, y, extra);
  const count = world.enemies.length;
  for (let index = 0; index < count; index += 1) {
    const enemy = world.enemies[index];
    if (!enemy.alive) continue;
    const part = isBossPart(enemy);
    if (enemy.kind === 'wyrm' || enemy.kind === 'coil') updateWyrmPart(enemy, world, dt, spawn);
    else updateEnemy(enemy, world, dt, spawn);
    const fromShip = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
    if (world.mode === 'play' && ship.invulnerable <= 0 && fromShip < enemy.radius + SHIP.radius) {
      if (!part) enemy.alive = false;
      const name = ENEMY_KINDS[enemy.kind].name;
      loseLife(world, enemy.kind === 'coil' ? "Caught in the Wyrm's coils" : part ? `Struck by ${name}` : `Struck by a ${name}`);
      continue;
    }
    if (!enemy.grazed && ship.invulnerable <= 0 && fromShip < enemy.radius + world.stats.grazeDistance && !ENEMY_KINDS[enemy.kind].boss) {
      enemy.grazed = true;
      awardGraze(world, enemy);
    }
    const fromCore = Math.hypot(enemy.x - CORE.x, enemy.y - CORE.y);
    if (fromCore < CORE.radius + enemy.radius * 0.6 && !part) {
      enemy.alive = false;
      burst(world.fx, enemy.x, enemy.y, '#ffc93c', 30, 300);
      if (world.mode !== 'play') continue;
      if (world.wardLeft > 0) {
        world.wardLeft -= 1;
        shockRing(world.fx, CORE.x, CORE.y, '#ffd25a', 120, 0.5);
        world.popups.push({ x: CORE.x, y: CORE.y - 52, text: 'WARDED', tag: '', life: 1, max: 1, color: '#ffd25a', big: false });
        world.events.push({ type: 'ward' });
      } else loseLife(world, `A ${ENEMY_KINDS[enemy.kind].name} breached the Heartstone`);
      continue;
    }
    if (enemy.kind === 'spore' && (enemy.x < ARENA.left - 60 || enemy.x > ARENA.right + 60 || enemy.y < ARENA.top - 60 || enemy.y > ARENA.bottom + 60)) enemy.alive = false;
  }
  world.enemies = world.enemies.filter((enemy) => enemy.alive);
}

/** Advances the world one fixed step under `controls`. */
export function stepWorld(world, controls, dt) {
  world.time += dt;
  if (world.banner) {
    world.banner.time -= dt;
    if (world.banner.time <= 0) world.banner = null;
  }
  updateEffects(world.fx, world.popups, dt);
  if (world.mode === 'over') return;
  if (world.mode === 'dying') {
    world.dyingTimer -= dt;
    moveBolts(world, dt);
    if (world.dyingTimer <= 0) {
      world.mode = 'over';
      const score = world.scoring;
      world.final = { score: score.score, wave: world.wave.number, kills: score.kills, bestChain: score.bestChain, grazes: score.grazes, brinkKills: score.brinkKills, bosses: world.bossesFelled, taken: [...world.taken], goals: world.goals.reduce((sum, goal) => sum + goal.done, 0), reason: world.deathReason };
      world.events.push({ type: 'gameOver' });
    }
    return;
  }
  world.flare.timer = Math.max(0, world.flare.timer - dt);
  if (world.waveState === 'draft') {
    runDraft(world, controls, dt);
    updateDrones(world, dt);
    return;
  }
  updateWarden(world, controls, dt);
  updateDrones(world, dt);
  if (controls.flare && releaseFlare(world)) resolveFlare(world);
  runDirector(world, dt);
  moveBolts(world, dt);
  droneStrikes(world);
  moveEnemies(world, dt);
  tickChain(world, dt);
  updateGoals(world, (points) => addPoints(world, points), dt);
}
