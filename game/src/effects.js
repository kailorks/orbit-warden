// Juice that never changes the rules: spark bursts, shock rings, screen shake and the floating
// score popups. All of it lives in the world's `fx` and uses the world's own seeded random numbers,
// so a screenshot scene draws the same sparks every time.

export function createEffects(rng) {
  return { rng, sparks: [], rings: [], shake: 0, flash: 0, flashColor: '#ffffff' };
}

/** A burst of `count` sparks from (x, y) in `color`. */
export function burst(fx, x, y, color, count, speed) {
  for (let index = 0; index < count; index += 1) {
    const angle = fx.rng() * Math.PI * 2;
    const velocity = speed * (0.3 + fx.rng() * 0.9);
    fx.sparks.push({ x, y, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity, life: 0.35 + fx.rng() * 0.5, max: 0.85, color, size: 1.5 + fx.rng() * 2.5 });
  }
}

/** An expanding shock ring from (x, y) out to `radius`. */
export function shockRing(fx, x, y, color, radius, seconds) {
  fx.rings.push({ x, y, color, radius, life: seconds, max: seconds });
}

export function shake(fx, amount) {
  fx.shake = Math.min(18, fx.shake + amount);
}

export function flash(fx, color, amount) {
  fx.flash = Math.max(fx.flash, amount);
  fx.flashColor = color;
}

/** Ages every spark, ring and popup by `dt`, dropping the spent ones. */
export function updateEffects(fx, popups, dt) {
  for (const spark of fx.sparks) {
    spark.x += spark.vx * dt;
    spark.y += spark.vy * dt;
    spark.vx *= 1 - 2.6 * dt;
    spark.vy *= 1 - 2.6 * dt;
    spark.life -= dt;
  }
  fx.sparks = fx.sparks.filter((spark) => spark.life > 0);
  if (fx.sparks.length > 900) fx.sparks.splice(0, fx.sparks.length - 900);
  for (const ring of fx.rings) ring.life -= dt;
  fx.rings = fx.rings.filter((ring) => ring.life > 0);
  for (const popup of popups) {
    popup.life -= dt;
    popup.y -= 34 * dt;
  }
  for (let index = popups.length - 1; index >= 0; index -= 1) if (popups[index].life <= 0) popups.splice(index, 1);
  fx.shake = Math.max(0, fx.shake - 40 * dt);
  fx.flash = Math.max(0, fx.flash - 2.2 * dt);
}
