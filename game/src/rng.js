// The run's only source of chance: a seeded generator (mulberry32). Map generation, the beasts
// a room holds, intent skips, card offers and shuffles all draw from RNGs derived from the run's
// seed, so one seed always plays the same run.

/** A hash a textual seed is folded into (FNV-1a) so any string may seed a run. */
export function hashSeed(seed) {
  let h = 2166136261;
  const text = String(seed);
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A deterministic RNG of one 32-bit state. */
export function createRng(state) {
  const rand = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    rand,
    int: (n) => (n > 0 ? Math.floor(rand() * n) : 0),
    stateOf: () => state >>> 0,
  };
}

/** A child RNG of an independent, deterministic stream, keyed by a tag. */
export function forkRng(parent, tag) {
  let child = parent.stateOf();
  child = (Math.imul(child ^ (child >>> 16), 0x7feb352d) ^ (Math.imul(tag, 0x9e3779b9) | 0)) | 0;
  return createRng(child >>> 0);
}

/** `n` distinct indices in [0, size), shuffled by rng; every index when n >= size. */
export function sampleIndices(rng, size, n) {
  const picks = [];
  const rest = [];
  for (let j = 0; j < size; j += 1) rest.push(j);
  for (let j = 0; j < Math.min(n, size); j += 1) {
    const k = j + rng.int(size - j);
    const swap = rest[j];
    rest[j] = rest[k];
    rest[k] = swap;
    picks.push(rest[j]);
  }
  return picks;
}