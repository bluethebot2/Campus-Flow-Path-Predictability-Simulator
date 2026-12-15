/**
 * Deterministic 32-bit PRNG utilities (FNV/Murmur-inspired string hash + Mulberry32)
 * so every Master Seed produces identical agent profiles, routes, dwell durations,
 * and activity rolls across runs.
 */

export function hashSeedToUint32(seedText: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i += 1) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  // Extra avalanche mixing for short or similar seeds
  h ^= h >>> 16;
  h = Math.imul(h, 2246822507) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 3266489909) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/**
 * Pure single-step Mulberry32 advance returning a float in [0, 1) and the next state.
 */
export function nextSeededRandom(state: number): { value: number; nextState: number } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, nextState };
}

export function nextSeededRange(
  state: number,
  min: number,
  max: number,
): { value: number; nextState: number } {
  const step = nextSeededRandom(state);
  return {
    value: min + step.value * (max - min),
    nextState: step.nextState,
  };
}

export function nextSeededInt(
  state: number,
  minInclusive: number,
  maxInclusive: number,
): { value: number; nextState: number } {
  const step = nextSeededRandom(state);
  const span = maxInclusive - minInclusive + 1;
  return {
    value: minInclusive + Math.floor(step.value * span),
    nextState: step.nextState,
  };
}

/**
 * Produces a clean next deterministic seed string from the current seed
 * when the user clicks "Cycle Seed".
 */
export function deriveNextSeedString(currentSeed: string): string {
  const num = hashSeedToUint32(`${currentSeed}:next`) % 900 + 100;
  return `CAMPUS-SEED-${num}`;
}
