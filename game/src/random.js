// Seeded random numbers (mulberry32), so a seed always plays the same waves and the screenshot
// scenes are the same frame every time.

/** A generator: rng() gives [0, 1); rng.range(a, b), rng.int(n) and rng.pick(list) build on it. */
export function createRandom(seed) {
  let state = (seed >>> 0) || 1;
  const rng = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (low, high) => low + (high - low) * rng();
  rng.int = (count) => Math.floor(rng() * count);
  rng.pick = (list) => list[Math.floor(rng() * list.length)];
  rng.sign = () => (rng() < 0.5 ? -1 : 1);
  return rng;
}
