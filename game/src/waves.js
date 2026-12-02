// The wave director: what each wave sends and when. Waves escalate in a readable way: one new
// enemy kind joins at a time (announced on the wave's banner), groups come in named formations,
// the pace rises a little every wave, and every fifth wave a boss comes to the ring: the Maw on
// waves 5, 15, 25 ..., the Wyrm on waves 10, 20, 30 ....
import { WAVE } from './config.js';

/** The wave each kind first appears in, and the banner line that introduces it. */
const UNLOCKS = [
  { kind: 'mote', wave: 1, line: 'MOTES drift in. Keep them off the Heartstone.' },
  { kind: 'seeder', wave: 2, line: 'SEEDERS burst into two Motes.' },
  { kind: 'weaver', wave: 3, line: 'WEAVERS spiral around your ring.' },
  { kind: 'lancer', wave: 4, line: 'LANCERS aim a red line, then strike. Move!' },
  { kind: 'bulwark', wave: 6, line: 'BULWARKS turn their shield to you. Orbit and flank.' },
];

const COST = { mote: 1, seeder: 2, weaver: 2, lancer: 3, bulwark: 4 };
const WEIGHT = { mote: 5, seeder: 3, weaver: 3, lancer: 2, bulwark: 1.5 };
const FORMATIONS = ['cluster', 'pincer', 'line', 'single'];

/** How fast this wave's enemies move, relative to wave 1. */
export function wavePace(number) {
  return Math.min(1.95, 1 + 0.075 * (number - 1));
}

/** The sectors of the run, five waves each, named for what waits at their end. */
const SECTORS = ['THE DRIFT', 'EMBER REACH', 'THE HOLLOW', 'STARFALL', 'THE DEEP', 'NULL CROWN'];

/** The sector wave `number` lies in: its number (from 1) and its name. */
export function sectorOf(number) {
  const index = Math.floor((number - 1) / WAVE.bossEvery);
  return { number: index + 1, name: SECTORS[Math.min(index, SECTORS.length - 1)] };
}

/** What the next few waves bring, for the HUD: the next boss and the next new enemy kind. */
export function lookAhead(number) {
  const bossWave = Math.ceil(number / WAVE.bossEvery) * WAVE.bossEvery;
  const boss = bossOf(bossWave);
  const unlock = UNLOCKS.find((entry) => entry.wave > number);
  return { bossIn: bossWave - number, boss: boss.kind, unlock: unlock ? { kind: unlock.kind, in: unlock.wave - number } : null, armourIn: 6 - ((number - 1) % 6) };
}

/** Extra hit points every enemy but Motes and Spores carries on wave `number`: +1 every six waves. */
export function armorOf(number) {
  return Math.floor((number - 1) / 6);
}

export function isBossWave(number) {
  return number % WAVE.bossEvery === 0;
}

/** Which boss wave `number` brings, and how many times that boss has come before (1 for its first). */
export function bossOf(number) {
  const count = number / WAVE.bossEvery;
  return count % 2 === 1 ? { kind: 'maw', level: (count + 1) / 2 } : { kind: 'wyrm', level: count / 2 };
}

function unlockedKinds(number) {
  return UNLOCKS.filter((unlock) => unlock.wave <= number).map((unlock) => unlock.kind);
}

function weightedKind(kinds, rng) {
  const total = kinds.reduce((sum, kind) => sum + WEIGHT[kind], 0);
  let roll = rng() * total;
  for (const kind of kinds) {
    roll -= WEIGHT[kind];
    if (roll <= 0) return kind;
  }
  return kinds[kinds.length - 1];
}

/** The spawns of one formation of `kind` starting at time `at`, centred on `angle`. */
function formation(shape, kind, at, angle, rng) {
  const out = [];
  if (shape === 'cluster') {
    const size = kind === 'mote' ? 4 + rng.int(3) : 2 + rng.int(2);
    for (let index = 0; index < size; index += 1) out.push({ at: at + index * 0.14, kind, angle: angle + (index - size / 2) * 0.13 });
  } else if (shape === 'pincer') {
    const size = kind === 'mote' ? 3 : 1 + rng.int(2);
    for (let index = 0; index < size; index += 1) {
      out.push({ at: at + index * 0.22, kind, angle: angle + index * 0.1 });
      out.push({ at: at + index * 0.22, kind, angle: angle + Math.PI + index * 0.1 });
    }
  } else if (shape === 'line') {
    const size = kind === 'mote' ? 5 : 3;
    for (let index = 0; index < size; index += 1) out.push({ at: at + index * 0.45, kind, angle });
  } else {
    out.push({ at, kind, angle });
  }
  return out;
}

/**
 * The packs that fly with a boss: `packs` times, `every` seconds apart from `from`, two small
 * formations of two of `kinds` (taken in turn) come in from opposite sides.
 */
function escorts(kinds, packs, from, every, rng) {
  const out = [];
  for (let index = 0; index < packs; index += 1) {
    const angle = rng() * Math.PI * 2;
    for (let side = 0; side < 2; side += 1) {
      const kind = kinds[(index + side) % kinds.length];
      const shape = kind === 'bulwark' ? 'single' : 'cluster';
      out.push(...formation(shape, kind, from + index * every + side * 0.5, angle + side * Math.PI, rng));
    }
  }
  return out;
}

/** A ring of Motes closing from every side at once: the swarm's signature attack. */
function ring(at, count, offset) {
  const out = [];
  for (let index = 0; index < count; index += 1) out.push({ at, kind: 'mote', angle: offset + (index / count) * Math.PI * 2 });
  return out;
}

/**
 * Everything wave `number` sends, sorted by time: its spawns, its pace, its banner title and the line
 * that names what is new.
 */
export function buildWave(number, rng) {
  const pace = wavePace(number);
  const spawns = [];
  let subtitle = '';
  const fresh = UNLOCKS.find((unlock) => unlock.wave === number);
  if (isBossWave(number)) {
    const count = number / WAVE.bossEvery;
    const boss = bossOf(number);
    spawns.push({ at: 0.4, kind: boss.kind, angle: rng() * Math.PI * 2, boss: boss.level });
    if (boss.kind === 'maw') {
      for (let index = 0; index < 2 + count; index += 1) spawns.push(...ring(4 + index * 7, 6 + count * 2, rng() * Math.PI));
      spawns.push(...escorts(['seeder', 'weaver', 'lancer'], 1 + count, 6, 7, rng));
      subtitle = boss.level === 1 ? 'THE MAW rises. Break its hide before it breaks your ring.' : `THE MAW returns, angrier. (${boss.level})`;
    } else {
      for (let index = 0; index < count; index += 1) spawns.push(...ring(7 + index * 9, 5 + count, rng() * Math.PI));
      spawns.push(...escorts(['weaver', 'lancer', 'bulwark'], 1 + count, 3, 6, rng));
      subtitle = boss.level === 1 ? 'THE WYRM uncoils, its brood around it. Sever the coils, strike the head as it dives.' : `THE WYRM returns, longer. (${boss.level})`;
    }
  } else {
    const kinds = unlockedKinds(number);
    let budget = 9 + number * 5;
    let at = 0.3;
    const gap = Math.max(0.75, 2.5 - number * 0.13);
    let introduced = false;
    while (budget > 0) {
      const kind = fresh && !introduced ? fresh.kind : weightedKind(kinds, rng);
      introduced = true;
      const shape = number >= 3 && rng() < 0.12 ? 'ring' : rng.pick(FORMATIONS);
      const angle = rng() * Math.PI * 2;
      const group = shape === 'ring' ? ring(at, 6 + Math.min(10, number), angle) : formation(shape, kind, at, angle, rng);
      spawns.push(...group);
      for (const spawn of group) budget -= COST[spawn.kind];
      at += gap * rng.range(0.8, 1.25);
    }
    subtitle = fresh ? fresh.line : number % 2 === 0 ? 'The swarm thickens. Chain your kills.' : 'Faster now. Let them into the Brink for double.';
  }
  spawns.sort((first, second) => first.at - second.at);
  return { number, pace, armor: armorOf(number), boss: isBossWave(number), title: `WAVE ${number}`, subtitle, spawns, next: 0, time: 0 };
}
