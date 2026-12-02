// Seeded random numbers, so screenshot modes and the AI field are
// reproducible from a seed while normal play still varies per race.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pick an element of `items` using `rand`, the classic weighted-free draw.
export function pickRandom(rand, items) {
  return items[Math.floor(rand() * items.length)];
}

// A value in [-amount, +amount] for steering wobble and start jitter.
export function jitter(rand, amount) {
  return (rand() * 2 - 1) * amount;
}

// Clamp `value` into [min, max]; used for steering, throttle and camera.
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

// Shortest signed angle from `from` to `to`, in (-PI, PI].
export function angleDifference(from, to) {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d <= -Math.PI) d += Math.PI * 2;
  return d;
}
