// A small seeded random number generator: the same seed gives the same falling pattern,
// which is what makes the screenshot scenes repeatable. It is a 32-bit hash-style generator
// (a state that is stirred and then folded down to a fraction in [0, 1)).

export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
