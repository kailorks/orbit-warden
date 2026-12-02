// Run goals: every run draws four goals from the pool below (chain so many kills, sever Wyrm coils,
// clear waves flawless, ...). Each shows its progress in the right-hand panel, and finishing one pays
// a bonus and raises it to its next, harder tier, so there is always a next thing to reach for.

/** Every kind of goal: its line for a target, its three tiers, and the run counter it watches. */
export const GOAL_KINDS = {
  chain: { text: (n) => `Chain ${n} kills`, tiers: [25, 45, 70], value: (w) => w.scoring.bestChain },
  brink: { text: (n) => `${n} Brink kills`, tiers: [25, 60, 110], value: (w) => w.scoring.brinkKills },
  graze: { text: (n) => `Graze ${n} foes`, tiers: [12, 30, 55], value: (w) => w.scoring.grazes },
  flawless: { text: (n) => `${n} flawless waves`, tiers: [3, 6, 10], value: (w) => w.flawlessWaves },
  coils: { text: (n) => `Sever ${n} Wyrm coils`, tiers: [8, 16, 30], value: (w) => w.coilsSevered },
  bosses: { text: (n) => (n === 1 ? 'Fell a boss' : `Fell ${n} bosses`), tiers: [1, 2, 4], value: (w) => w.bossesFelled },
  wave: { text: (n) => `Reach wave ${n}`, tiers: [8, 13, 18], value: (w) => w.wave.number },
  flare: { text: (n) => `Flare ${n} foes at once`, tiers: [7, 11, 16], value: (w) => w.bestFlare },
  kills: { text: (n) => `Destroy ${n} foes`, tiers: [150, 400, 800], value: (w) => w.scoring.kills },
};

const GOAL_BONUS = [4000, 10000, 25000];

/** Four different goals for a new run, each at its first tier. */
export function drawGoals(rng) {
  const pool = Object.keys(GOAL_KINDS);
  const goals = [];
  while (goals.length < 4) goals.push({ kind: pool.splice(rng.int(pool.length), 1)[0], tier: 0, done: 0, flash: 0 });
  return goals;
}

/** The target, the progress toward it and the line to show for one goal. */
export function goalStatus(world, goal) {
  const spec = GOAL_KINDS[goal.kind];
  const target = spec.tiers[Math.min(goal.tier, spec.tiers.length - 1)];
  // A goal past its last tier keeps showing that tier, finished.
  const value = Math.min(target, spec.value(world));
  return { text: spec.text(target), value, target, maxed: goal.tier >= spec.tiers.length };
}

/**
 * Checks every goal; a finished one pays its tier's bonus through `award(points)`, announces itself
 * and moves on to its next tier. Returns how many finished this step.
 */
export function updateGoals(world, award, dt) {
  let finished = 0;
  for (const goal of world.goals) {
    goal.flash = Math.max(0, goal.flash - dt);
    const spec = GOAL_KINDS[goal.kind];
    if (goal.tier >= spec.tiers.length) continue;
    if (spec.value(world) < spec.tiers[goal.tier]) continue;
    const bonus = GOAL_BONUS[goal.tier];
    award(bonus);
    world.popups.push({ x: 640, y: 628, text: `GOAL: ${spec.text(spec.tiers[goal.tier])}  +${bonus.toLocaleString('en-US')}`, tag: '', life: 2, max: 2, color: '#7dffb2', big: false });
    world.events.push({ type: 'goal', kind: goal.kind });
    goal.tier += 1;
    goal.done += 1;
    goal.flash = 1.5;
    finished += 1;
  }
  return finished;
}

/** How many goal tiers the run has finished in all. */
export function goalsDone(world) {
  return world.goals.reduce((sum, goal) => sum + goal.done, 0);
}
