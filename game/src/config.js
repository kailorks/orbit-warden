// Every tuning number of Orbit Warden in one place: the field, the Heartstone at its centre, the
// warden's orbit, the bolts, the flare, scoring and the look. Change a number here, not in the code.

/** The logical play field; the canvas is scaled to fit the window with this aspect. */
export const FIELD = { width: 1280, height: 720 };

/**
 * The arena: the part of the field the swarm flies in, between the two side panels of the HUD.
 * Enemies enter from just past its edges and bolts fade out at them.
 */
export const ARENA = { left: 240, right: 1040, top: 0, bottom: 720 };

/** Fixed simulation step (seconds): the world always advances in these steps. */
export const STEP = 1 / 60;

/** The Heartstone the warden guards: an enemy that touches it costs a life. */
export const CORE = { x: 640, y: 392, radius: 34 };

/** The warden's ring around the Heartstone. Inside it lies the Brink, where kills pay double. */
export const ORBIT = { radius: 176, speed: 3.4, accel: 26, friction: 12 };

export const SHIP = { radius: 12, invulnerable: 2.2, startLives: 3, maxLives: 6, extraLifeEvery: 25000 };

export const BOLT = { speed: 960, life: 0.44, radius: 4, cooldown: 0.1, damage: 1, spread: 0.035 };

/** The flare: a nova around the warden, charged by kills and grazes. */
export const FLARE = { radius: 250, perKill: 0.045, perGraze: 0.05, bossDamage: 18, duration: 0.45 };

/** How close an enemy may pass the warden, unharmed, to count as a graze. */
export const GRAZE = { distance: 40, points: 25 };

export const SCORING = {
  chainWindow: 1.6, // seconds a chain survives between kills
  chainPerStep: 5, // kills per +1 multiplier
  maxMultiplier: 8,
  brinkFactor: 2, // kills inside the orbit pay this much more
  flawlessPerWave: 600, // wave-clear bonus per wave number when no life was lost in it
};

/** Spawn circle: enemies enter from just past the screen's edge. */
export const SPAWN = { distance: 690 };

export const WAVE = { introSeconds: 2.4, breakSeconds: 1.2, bossEvery: 5 };

export const COLORS = {
  bgInner: '#1d1036',
  bgOuter: '#05040b',
  grid: 'rgba(120, 110, 220, 0.10)',
  brink: 'rgba(255, 70, 110, 0.10)',
  orbit: '#3ff3ff',
  ship: '#3ff3ff',
  shipCore: '#e9ffff',
  bolt: '#b9fbff',
  core: '#ffc93c',
  coreGlow: 'rgba(255, 190, 60, 0.55)',
  hud: '#f4f1ff',
  hudDim: 'rgba(230, 225, 255, 0.62)',
  accent: '#ff4fa3',
  gold: '#ffd25a',
  danger: '#ff3b4f',
  flare: '#fff27a',
};

export const FONT = '"Segoe UI", "Trebuchet MS", "Helvetica Neue", Arial, sans-serif';
export const MONO = '"Consolas", "Menlo", "DejaVu Sans Mono", monospace';
