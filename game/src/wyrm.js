// The Wyrm, the second boss (waves 10, 20, ...): an armoured serpent that circles outside the ring,
// body link after body link following the head's exact path. Every few seconds it rears (a red arc
// lights up the stretch of ring it is about to cross) and dives through the ring and the Brink, its
// whole body sweeping the arc behind it. Its head is armoured except while it rears and dives (jaws
// open: strike then). Bolts sever its coils one at a time, and every severed coil wounds the head;
// once enraged it also spits spores at the warden.
import { CORE, STEP } from './config.js';
import { makeEnemy, polar } from './enemies.js';

export const WYRM = {
  orbit: 318, // the radius it circles at
  sway: 28,
  turnRate: 0.62, // radians a second around the Heartstone
  gap: 10, // trail steps between one link and the next
  restSeconds: 3.8, // between dives
  warnSeconds: 1.05,
  diveSeconds: 2.3,
  diveDepth: 196, // how far inside its circle the dive reaches
  severDamage: 4, // what a severed coil costs the head
  spitEvery: 2.6,
};

const ENTER_SPEED = 190;

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** The Wyrm for boss appearance `level` (1, 2, ...): its coils, tail first, then its head. */
export function makeWyrm(x, y, level, rng) {
  const head = makeEnemy('wyrm', x, y, 1, rng);
  head.hp = 110 + level * 40;
  head.maxHp = head.hp;
  head.state = 'enter';
  head.timer = WYRM.restSeconds;
  head.spitTimer = WYRM.spitEvery;
  head.links = 12 + level * 2;
  head.trail = [];
  head.danger = null;
  head.rage = 1;
  head.armourTimer = 0;
  head.angle = polar(x, y).angle;
  // The body starts laid out behind the head, off the screen, and slithers in after it.
  const outward = Math.atan2(y - CORE.y, x - CORE.x);
  const length = (head.links + 2) * WYRM.gap;
  for (let index = 0; index < length; index += 1) head.trail.push({ x: x + Math.cos(outward) * index * ENTER_SPEED * STEP, y: y + Math.sin(outward) * index * ENTER_SPEED * STEP });
  const coils = [];
  for (let link = head.links; link >= 1; link -= 1) {
    const spot = head.trail[link * WYRM.gap];
    const coil = makeEnemy('coil', spot.x, spot.y, 1, rng);
    coil.hp = 9 + level * 3;
    coil.maxHp = coil.hp;
    coil.head = head;
    coil.link = link;
    coil.linkPos = link;
    coils.push(coil);
  }
  return [...coils, head];
}

/** The stretch of ring (from, to angles) a dive starting at `angle` will sweep. */
function diveArc(head, angle) {
  const travel = head.spin * WYRM.turnRate * head.rage;
  const start = angle + travel * WYRM.warnSeconds;
  return { from: start + travel * WYRM.diveSeconds * 0.18, to: start + travel * WYRM.diveSeconds * 0.82 };
}

function moveHead(head, world, dt, spawn) {
  const ship = world.ship;
  head.rage = head.hp < head.maxHp / 2 ? 1.3 : 1;
  const where = polar(head.x, head.y);
  let radius = WYRM.orbit + Math.sin(head.age * 1.3) * WYRM.sway;
  if (head.state === 'enter') {
    radius = Math.max(radius, where.distance - ENTER_SPEED * dt);
    if (where.distance <= WYRM.orbit + WYRM.sway) {
      head.state = 'circle';
      head.armourTimer = head.links * WYRM.gap * STEP + 0.4;
    }
  } else if (head.state === 'circle') {
    head.timer -= dt;
    // Rear only when the warden is a little ahead, so the dive is a real threat and a fair one.
    const ahead = wrap(polar(ship.x, ship.y).angle - head.angle) * head.spin;
    if (head.timer <= 0 && ((ahead > 0.3 && ahead < 2.2) || head.timer < -2.5)) {
      head.state = 'warn';
      head.timer = WYRM.warnSeconds;
      head.danger = { ...diveArc(head, head.angle), until: WYRM.warnSeconds + WYRM.diveSeconds + head.links * WYRM.gap * STEP + 0.3 };
      world.events.push({ type: 'wyrmRears', x: head.x, y: head.y });
    }
  } else if (head.state === 'warn') {
    head.timer -= dt;
    if (head.timer <= 0) {
      head.state = 'dive';
      head.timer = WYRM.diveSeconds;
    }
  } else if (head.state === 'dive') {
    head.timer -= dt;
    const progress = 1 - head.timer / WYRM.diveSeconds;
    radius -= WYRM.diveDepth * Math.sin(Math.PI * Math.min(1, progress));
    if (head.timer <= 0) {
      head.state = 'circle';
      head.timer = head.links > 0 ? WYRM.restSeconds / head.rage : 1.6;
    }
  }
  head.armourTimer = Math.max(0, head.armourTimer - dt);
  if (head.danger) {
    head.danger.until -= dt;
    if (head.danger.until <= 0) head.danger = null;
  }
  head.angle = head.state === 'enter' ? where.angle : head.angle + head.spin * WYRM.turnRate * head.rage * dt;
  const x = CORE.x + Math.cos(head.angle) * radius;
  const y = CORE.y + Math.sin(head.angle) * radius;
  head.vx = (x - head.x) / dt;
  head.vy = (y - head.y) / dt;
  head.facing = Math.atan2(head.vy, head.vx);
  head.x = x;
  head.y = y;
  head.trail.unshift({ x, y });
  head.trail.length = Math.min(head.trail.length, (head.links + 2) * WYRM.gap);
  if (head.rage > 1 && head.state !== 'enter') {
    head.spitTimer -= dt;
    if (head.spitTimer <= 0) {
      head.spitTimer = WYRM.spitEvery;
      const aim = Math.atan2(ship.y - head.y, ship.x - head.x);
      for (const offset of [-0.22, 0, 0.22]) {
        const angle = aim + offset;
        spawn('spore', head.x + Math.cos(angle) * 40, head.y + Math.sin(angle) * 40, { vx: Math.cos(angle) * 190, vy: Math.sin(angle) * 190 });
      }
      world.events.push({ type: 'mawSpit', x: head.x, y: head.y });
    }
  }
}

function moveCoil(coil, dt) {
  const head = coil.head;
  coil.linkPos += (coil.link - coil.linkPos) * Math.min(1, dt * 5);
  const index = Math.min(head.trail.length - 1, Math.round(coil.linkPos * WYRM.gap));
  const spot = head.trail[index];
  const ahead = head.trail[Math.max(0, index - 3)];
  coil.vx = (spot.x - coil.x) / dt;
  coil.vy = (spot.y - coil.y) / dt;
  coil.x = spot.x;
  coil.y = spot.y;
  coil.facing = Math.atan2(ahead.y - spot.y, ahead.x - spot.x);
}

/** Moves the Wyrm's head or one of its coils a step. */
export function updateWyrmPart(enemy, world, dt, spawn) {
  enemy.age += dt;
  enemy.flash = Math.max(0, enemy.flash - dt);
  if (enemy.kind === 'wyrm') moveHead(enemy, world, dt, spawn);
  else moveCoil(enemy, dt);
}

/**
 * Whether bolts glance off this part of the Wyrm: its head while the jaws are shut, and its coils
 * while it is still uncoiling onto the field.
 */
export function headArmoured(enemy) {
  if (enemy.kind === 'coil') return enemy.head.state === 'enter' || enemy.head.armourTimer > 0;
  return enemy.kind === 'wyrm' && enemy.state !== 'warn' && enemy.state !== 'dive';
}

/** A coil was destroyed: the body closes up behind it and the head takes the wound. */
export function severCoil(world, coil) {
  const head = coil.head;
  for (const other of world.enemies) {
    if (other.kind === 'coil' && other.alive && other.head === head && other.link > coil.link) other.link -= 1;
  }
  head.links -= 1;
  if (!head.alive) return false;
  head.hp -= WYRM.severDamage;
  head.flash = 0.12;
  return head.hp <= 0;
}

/** Whether ring angle `angle` lies inside a live dive arc of any Wyrm. */
export function inDiveArc(world, angle) {
  for (const enemy of world.enemies) {
    if (enemy.kind !== 'wyrm' || !enemy.danger) continue;
    const { from, to } = enemy.danger;
    const span = wrap(to - from);
    const into = wrap(angle - from);
    if (Math.sign(into) === Math.sign(span) && Math.abs(into) <= Math.abs(span)) return true;
  }
  return false;
}
