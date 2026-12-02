// Scoring pays for risk. Kills keep a chain alive (every 5 kills in a chain add x1, up to x8), a kill
// inside the Brink (the space between your ring and the Heartstone) pays double, letting an enemy
// skim past you unharmed is a graze worth points and flare charge, and a wave cleared without
// losing a life pays a Flawless bonus. Extra lives come every 25,000 points. Boons can stretch the
// chain window, make Brink kills pay x3 and grazes pay double. The run ends on a letter grade.
import { FLARE, GRAZE, ORBIT, SCORING, SHIP } from './config.js';
import { ENEMY_KINDS, polar } from './enemies.js';

export function createScore() {
  return { score: 0, chain: 0, chainTimer: 0, bestChain: 0, kills: 0, grazes: 0, brinkKills: 0, nextLife: SHIP.extraLifeEvery };
}

/** The current multiplier from the chain length. */
export function multiplier(score) {
  return Math.min(SCORING.maxMultiplier, 1 + Math.floor(score.chain / SCORING.chainPerStep));
}

/** Adds `points` to the score, handing out an extra life at every threshold crossed. */
export function addPoints(world, points) {
  const score = world.scoring;
  score.score += points;
  while (score.score >= score.nextLife) {
    score.nextLife += SHIP.extraLifeEvery;
    if (world.lives < SHIP.maxLives) {
      world.lives += 1;
      world.events.push({ type: 'extraLife' });
      world.banner = { text: 'EXTRA LIFE', sub: '', time: 1.6, color: '#7dffb2' };
    }
  }
}

/** Scores the kill of `enemy`: chain, Brink double, a popup, and flare charge. */
export function awardKill(world, enemy, byFlare) {
  const score = world.scoring;
  const spec = ENEMY_KINDS[enemy.kind];
  score.chain += 1;
  score.chainTimer = world.stats.chainWindow;
  score.bestChain = Math.max(score.bestChain, score.chain);
  score.kills += 1;
  const inBrink = polar(enemy.x, enemy.y).distance < ORBIT.radius;
  if (inBrink) score.brinkKills += 1;
  const factor = multiplier(score) * (inBrink ? world.stats.brinkFactor : 1);
  const points = spec.points * factor;
  addPoints(world, points);
  if (!byFlare) world.flare.charge = Math.min(1, world.flare.charge + FLARE.perKill * world.stats.flareGain * (enemy.kind === 'spore' ? 0.3 : 1));
  world.popups.push({ x: enemy.x, y: enemy.y - enemy.radius - 6, text: `${points}`, tag: inBrink ? `BRINK x${world.stats.brinkFactor}` : '', life: 0.9, max: 0.9, color: inBrink ? '#ff7a95' : spec.color, big: points >= 1000 });
  return points;
}

/** Scores a graze: an enemy that skimmed past the warden without touching it. */
export function awardGraze(world, enemy) {
  const score = world.scoring;
  score.grazes += 1;
  const points = GRAZE.points * multiplier(score) * world.stats.grazePay;
  addPoints(world, points);
  world.flare.charge = Math.min(1, world.flare.charge + FLARE.perGraze * world.stats.flareGain);
  world.popups.push({ x: world.ship.x, y: world.ship.y - 26, text: `GRAZE +${points}`, tag: '', life: 0.7, max: 0.7, color: '#bff8ff', big: false });
  world.events.push({ type: 'graze', x: enemy.x, y: enemy.y });
}

/** Lets the chain run out once no kill comes within the chain window. */
export function tickChain(world, dt) {
  const score = world.scoring;
  if (score.chain === 0) return;
  score.chainTimer -= dt;
  if (score.chainTimer <= 0) {
    score.chain = 0;
    score.chainTimer = 0;
  }
}

/** The bonus for clearing a wave; Flawless only when no life was lost in it. */
export function awardWaveClear(world, number, flawless) {
  if (!flawless) return 0;
  const points = SCORING.flawlessPerWave * number;
  addPoints(world, points);
  return points;
}

/** The run's letter grade, from its final score: each grade's floor and the line it earns. */
export const GRADES = [
  { grade: 'S', floor: 250000, color: '#ffd25a', line: 'Warden of legend' },
  { grade: 'A', floor: 120000, color: '#7dffb2', line: 'The swarm fears you' },
  { grade: 'B', floor: 60000, color: '#3ff3ff', line: 'A steady ring' },
  { grade: 'C', floor: 25000, color: '#b67bff', line: 'Getting the feel' },
  { grade: 'D', floor: 0, color: '#ff7a95', line: 'The swarm got through' },
];

/** The grade a final score earns, and the score the next grade up needs (null at the top). */
export function gradeFor(points) {
  const index = GRADES.findIndex((entry) => points >= entry.floor);
  return { ...GRADES[index], next: index > 0 ? GRADES[index - 1].floor : null };
}
