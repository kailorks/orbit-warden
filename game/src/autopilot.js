// A simple pilot that plays the real rules: it picks the most urgent enemy, leads its shot, moves
// around the ring to cut that enemy off while steering clear of anything about to touch it and of
// every Lancer's red line and the Wyrm's dive arc, lets the flare go when it would catch a crowd,
// and drafts boons from a fixed taste. It drives the title screen's attract mode and the screenshot
// scenes. A 'fair' pilot aims a little off and lets go of the trigger now and then, like a person;
// a 'weak' pilot stops dodging.
import { BOLT, CORE, ORBIT } from './config.js';
import { polar } from './enemies.js';
import { inDiveArc } from './wyrm.js';

/** The pilot's taste in boons, best first. */
const TASTE = ['twin', 'rapid', 'drone', 'pierce', 'ward', 'spark', 'nova', 'lance', 'halo', 'chain', 'hunter', 'thrust', 'mend'];

const LOOK_AHEAD = 0.28;

function wrap(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

/** How urgent an enemy is: the closer to the Heartstone (or the warden), the higher. */
function urgency(enemy, ship) {
  const fromCore = polar(enemy.x, enemy.y).distance;
  const fromShip = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
  let value = 1000 - fromCore - fromShip * 0.4;
  if (enemy.kind === 'lancer' && enemy.state !== 'approach') value += 260;
  if (enemy.kind === 'spore') value -= 120;
  if (enemy.kind === 'maw') value -= 500;
  if (enemy.kind === 'wyrm') value -= 300;
  if (enemy.kind === 'coil') value -= 160;
  return value;
}

/** Distance from point (px, py) to the ray from (x, y) along `angle`. */
function distanceToRay(px, py, x, y, angle) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  const along = (px - x) * dx + (py - y) * dy;
  if (along < 0) return Math.hypot(px - x, py - y);
  return Math.abs((px - x) * dy - (py - y) * dx);
}

function danger(world, angle) {
  const x = CORE.x + Math.cos(angle) * ORBIT.radius;
  const y = CORE.y + Math.sin(angle) * ORBIT.radius;
  let total = inDiveArc(world, angle) ? 260 : 0;
  for (const enemy of world.enemies) {
    const ex = enemy.x + enemy.vx * LOOK_AHEAD;
    const ey = enemy.y + enemy.vy * LOOK_AHEAD;
    const gap = Math.hypot(ex - x, ey - y) - enemy.radius;
    if (gap < 70) total += (70 - gap) * (enemy.kind === 'maw' || enemy.kind === 'wyrm' || enemy.kind === 'coil' ? 3 : 1.5);
    if (enemy.kind === 'lancer' && (enemy.state === 'aim' || enemy.state === 'dash')) {
      const line = distanceToRay(x, y, enemy.x, enemy.y, enemy.facing);
      if (line < 42) total += (42 - line) * 4;
    }
  }
  return total;
}

/** The controls this pilot would press for `world` this step. */
export function autopilot(world, skill = 'good') {
  const ship = world.ship;
  const controls = { turn: 0, aimX: ship.x, aimY: ship.y - 100, fire: true, flare: false, start: false, clicked: false, pause: false, mute: false, pick: -1, nav: 0, aimed: true };
  if (world.waveState === 'draft' && world.draft) {
    controls.fire = false;
    if (world.draft.time > 1.1) {
      const rank = (id) => (id === 'mend' && world.lives <= 1 ? -1 : TASTE.indexOf(id));
      const options = world.draft.options;
      controls.pick = options.indexOf([...options].sort((first, second) => rank(first) - rank(second))[0]);
    }
    return controls;
  }
  let target = null;
  let best = -Infinity;
  for (const enemy of world.enemies) {
    const value = urgency(enemy, ship);
    if (value > best) {
      best = value;
      target = enemy;
    }
  }
  if (target !== null) {
    const travel = Math.hypot(target.x - ship.x, target.y - ship.y) / BOLT.speed;
    controls.aimX = target.x + target.vx * travel;
    controls.aimY = target.y + target.vy * travel;
    if (skill === 'fair') {
      const off = Math.sin(world.time * 2.3 + target.id) * 0.2;
      const angle = Math.atan2(controls.aimY - ship.y, controls.aimX - ship.x) + off;
      const reach = Math.hypot(controls.aimX - ship.x, controls.aimY - ship.y);
      controls.aimX = ship.x + Math.cos(angle) * reach;
      controls.aimY = ship.y + Math.sin(angle) * reach;
      controls.fire = Math.sin(world.time * 3.1) > -0.35;
    }
  }
  const wanted = target === null ? ship.angle : polar(target.x, target.y).angle;
  let bestTurn = 0;
  let bestCost = Infinity;
  for (const turn of [0, -1, 1]) {
    const angle = ship.angle + turn * ORBIT.speed * LOOK_AHEAD;
    const chase = Math.abs(wrap(wanted - angle)) * 40;
    const cost = chase + (skill !== 'weak' ? danger(world, angle) * 3 : 0);
    if (cost < bestCost) {
      bestCost = cost;
      bestTurn = turn;
    }
  }
  controls.turn = bestTurn;
  if (skill === 'weak') {
    // A tired pilot: drifts, fires in bursts and never flares.
    controls.turn = Math.sin(world.time * 0.7) > 0 ? 1 : -1;
    controls.fire = Math.sin(world.time * 5) > 0.2;
    return controls;
  }
  if (world.flare.charge >= 1) {
    let caught = 0;
    let breach = false;
    for (const enemy of world.enemies) {
      if (Math.hypot(enemy.x - ship.x, enemy.y - ship.y) < world.stats.flareRadius) caught += 1;
      if (polar(enemy.x, enemy.y).distance < CORE.radius + 70 && enemy.kind !== 'maw' && enemy.kind !== 'coil') breach = true;
    }
    controls.flare = caught >= 7 || breach;
  }
  return controls;
}
