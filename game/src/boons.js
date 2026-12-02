// Boons: after every cleared wave the warden drafts one of three. Each boon bends one rule (more
// bolts, a wider flare, a drone that rams the swarm, a ward on the Heartstone) and stacks up to its
// cap, so no two runs build the same warden. The rules read the build from `world.stats`, which is
// recomputed whenever a boon is taken.
import { BOLT, FIELD, FLARE, GRAZE, ORBIT, SCORING, SHIP } from './config.js';

/** Every boon: its card name, the one line that says what it does, its stack cap and its colour. */
export const BOONS = {
  twin: { name: 'TWIN BOLTS', line: 'Every shot fires two bolts', max: 1, color: '#3ff3ff', weight: 3 },
  rapid: { name: 'RAPID COIL', line: 'Fire 18% faster', max: 2, color: '#7df9ff', weight: 3 },
  lance: { name: 'LONG LANCE', line: 'Bolts fly 45% farther', max: 2, color: '#d8fdff', weight: 2 },
  pierce: { name: 'PIERCER', line: 'Bolts pass through a foe into the next', max: 1, color: '#e5d0ff', weight: 2 },
  drone: { name: 'ORBIT DRONE', line: 'A drone circles you and rams the swarm', max: 2, color: '#7dffb2', weight: 2 },
  nova: { name: 'WIDE FLARE', line: 'Flare blast radius +25%', max: 2, color: '#fff27a', weight: 2 },
  spark: { name: 'QUICK SPARK', line: 'Flare charges 40% faster', max: 2, color: '#ffd25a', weight: 2 },
  halo: { name: 'GRAZE HALO', line: 'Graze reach +60% and grazes pay x2', max: 1, color: '#bff8ff', weight: 2 },
  ward: { name: 'HEART WARD', line: 'The Heartstone shrugs off one breach a wave', max: 2, color: '#ffc93c', weight: 2 },
  chain: { name: 'LONG FUSE', line: 'Chains last 0.6s longer', max: 2, color: '#ff4fa3', weight: 2 },
  hunter: { name: 'BRINK HUNTER', line: 'Kills in the Brink pay x3, not x2', max: 1, color: '#ff7a95', weight: 1.5 },
  thrust: { name: 'THRUSTERS', line: 'Orbit 20% faster', max: 2, color: '#66d9ff', weight: 1.5 },
  mend: { name: 'MEND', line: 'Restore one life now', max: 99, color: '#7dffb2', weight: 1.5 },
};

export const BOON_IDS = Object.keys(BOONS);

/** Where the three draft cards sit on the field (the HUD draws them, the world hit-tests clicks). */
export const DRAFT_CARDS = [0, 1, 2].map((index) => ({ x: FIELD.width / 2 + (index - 1) * 330 - 145, y: 250, width: 290, height: 236 }));

/** Seconds a fresh draft ignores input, so a click meant for a bolt never picks a card by accident. */
export const DRAFT_GUARD = 0.6;

export function createBoons() {
  return Object.fromEntries(BOON_IDS.map((id) => [id, 0]));
}

/** The numbers the rules use, for this build. */
export function deriveStats(boons) {
  return {
    shots: 1 + boons.twin,
    cooldown: BOLT.cooldown * 0.85 ** boons.rapid,
    boltLife: BOLT.life * (1 + 0.45 * boons.lance),
    pierce: boons.pierce,
    drones: boons.drone,
    flareRadius: FLARE.radius * (1 + 0.25 * boons.nova),
    flareGain: 1 + 0.4 * boons.spark,
    grazeDistance: GRAZE.distance * (1 + 0.6 * boons.halo),
    grazePay: 1 + boons.halo,
    wards: boons.ward,
    chainWindow: SCORING.chainWindow + 0.6 * boons.chain,
    brinkFactor: boons.hunter > 0 ? 3 : SCORING.brinkFactor,
    orbitSpeed: ORBIT.speed * (1 + 0.2 * boons.thrust),
  };
}

function offerable(world, id) {
  if (id === 'mend') return world.lives < SHIP.maxLives;
  return world.boons[id] < BOONS[id].max;
}

/** Three different boons to choose from, drawn by weight from those not yet at their cap. */
export function openDraft(world) {
  const pool = BOON_IDS.filter((id) => offerable(world, id));
  const options = [];
  while (options.length < 3 && pool.length > 0) {
    const total = pool.reduce((sum, id) => sum + BOONS[id].weight, 0);
    let roll = world.rng() * total;
    let index = 0;
    for (; index < pool.length - 1; index += 1) {
      roll -= BOONS[pool[index]].weight;
      if (roll <= 0) break;
    }
    options.push(pool.splice(index, 1)[0]);
  }
  return { options, cursor: 1, time: 0, chosen: -1, hoverX: -1, hoverY: -1 };
}

/** Which card (0-2) the point (x, y) is over, or -1. */
export function cardAt(x, y) {
  return DRAFT_CARDS.findIndex((card) => x >= card.x && x <= card.x + card.width && y >= card.y && y <= card.y + card.height);
}

/** Takes boon `id`: bumps its stack, recomputes the build and applies anything immediate. */
export function takeBoon(world, id) {
  if (id === 'mend') world.lives = Math.min(SHIP.maxLives, world.lives + 1);
  else world.boons[id] += 1;
  world.taken.push(id);
  world.stats = deriveStats(world.boons);
  world.wardLeft = world.stats.wards;
}

/**
 * Steps an open draft: the 1/2/3 keys pick a card at once, A/D move the highlight and Enter or a
 * click takes it (a click takes the card under the cursor). Returns the boon taken, or null.
 */
export function stepDraft(world, controls, dt) {
  const draft = world.draft;
  draft.time += dt;
  if (draft.time < DRAFT_GUARD) return null;
  if (controls.nav) draft.cursor = (draft.cursor + controls.nav + draft.options.length) % draft.options.length;
  // Moving the mouse over a card highlights it, as A / D do.
  if (controls.aimed && (controls.aimX !== draft.hoverX || controls.aimY !== draft.hoverY)) {
    draft.hoverX = controls.aimX;
    draft.hoverY = controls.aimY;
    const under = cardAt(controls.aimX, controls.aimY);
    if (under >= 0 && under < draft.options.length) draft.cursor = under;
  }
  let choice = -1;
  if (controls.pick >= 0 && controls.pick < draft.options.length) choice = controls.pick;
  else if (controls.start) {
    const under = controls.clicked ? cardAt(controls.aimX, controls.aimY) : -1;
    choice = under >= 0 && under < draft.options.length ? under : controls.clicked ? -1 : draft.cursor;
  }
  if (choice < 0) return null;
  draft.chosen = choice;
  return draft.options[choice];
}
