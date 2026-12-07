// Golden Boot Derby — deterministic random numbers (mulberry32).
// The whole match is a pure function of the seed: same seed, same match.
export function createRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick one item from an array using the seeded stream.
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

// A value in [min, max) from the seeded stream.
export function range(random, min, max) {
  return min + random() * (max - min);
}
