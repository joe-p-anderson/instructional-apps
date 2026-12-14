// Muon Time Dilation Tool: the Exposure generator (pure, no DOM; safe to import from Node). Tested
// in tests/unit/muons/exposure.test.js. The rates and the decay constants are the engine's.
//
//   MASK_US, SWEEP_US          the mask hides decays before 0.5 µs; the sweep ends at 8.5 µs
//   FALSE_WINDOW_US            the 8.0 µs a second through-going muon has to land in the sweep
//   EXPOSURE_MINUTES           the lengths a student can choose: 1, 2, 5, 10
//   DEPTH_DIVS                 a pulse's depth below the baseline, [min, max] in divisions
//   falseRate(site) -> /h      false pulses: (through-going rate)² × 8.0 µs
//   generateExposure({ site, layers, minutes, random, captureFraction? })
//       -> { site, layers, minutes, counter, events: [{ wall, t, kind, depth }] }
//       events in wall-clock order: wall (s into the Exposure), t (decay time, µs), kind
//       ('decay' or 'false') and depth (divisions, for the photo). Only visible events are kept,
//       so the counter total is events.length. `random` returns numbers in [0, 1); the Tool
//       passes Math.random, tests a seeded source. captureFraction (default the engine's) is for
//       tests: 0 makes every muon decay with the free lifetime.
//   stoppedRate(site, layers, captureFraction?) -> /h   muons stopping in the plastic (the count
//       rate over the chance one gives a visible decay pulse)
//   decayTime(random, captureFraction?) -> µs | null   one stopped muon's decay (null: captured)
//   poisson(mean, random), pulseDepth(random)           shared with the live view (live.js)
//   seededRandom(seed) -> () => [0, 1)   a repeatable random source (mulberry32) from a 32-bit
//       seed: the Oscilloscope Mode generates each Exposure from its own seed, so the photo can be
//       made again from the seed after a reload
//   randomSeed() -> a fresh 32-bit unsigned seed (Math.random)

import { CAPTURE_FRACTION, PLUS_TO_MINUS, TAU_PLUS_US, THROUGH_RATE, countRate } from './engine.js';

export const MASK_US = 0.5;
export const SWEEP_US = 8.5;
export const FALSE_WINDOW_US = 8.0;
export const EXPOSURE_MINUTES = Object.freeze([1, 2, 5, 10]);
export const DEPTH_DIVS = Object.freeze([0.6, 3.0]); // 3 minor to 3 major divisions

export const falseRate = (site) => THROUGH_RATE[site] ** 2 * FALSE_WINDOW_US * 1e-6 * 3600;

const PLUS_SHARE = PLUS_TO_MINUS / (1 + PLUS_TO_MINUS);

/** Poisson-distributed count with mean `mean`, in chunks so exp(−mean) never underflows. */
function poisson(mean, random) {
  let n = 0;
  for (let left = mean; left > 0; left -= 50) {
    const L = Math.exp(-Math.min(50, left));
    let p = random();
    while (p > L) { n += 1; p *= random(); }
  }
  return n;
}

const inWindow = (tau) => Math.exp(-MASK_US / tau) - Math.exp(-SWEEP_US / tau);
const expo = (tau, random) => -tau * Math.log(1 - random());
const depth = (random) => DEPTH_DIVS[0] + random() * (DEPTH_DIVS[1] - DEPTH_DIVS[0]);

/** Muons/h stopping in the plastic: the count rate over the chance one gives a visible decay pulse. */
export function stoppedRate(site, layers, captureFraction = CAPTURE_FRACTION) {
  const tauMinus = TAU_PLUS_US * (1 - captureFraction);
  const visible = PLUS_SHARE * inWindow(TAU_PLUS_US) + (1 - PLUS_SHARE) * (1 - captureFraction) * inWindow(tauMinus);
  return countRate(site, layers) / visible;
}

/** One stopped muon's decay time (µs), or null when a μ⁻ is captured and gives no electron. */
export function decayTime(random, captureFraction = CAPTURE_FRACTION) {
  const plus = random() < PLUS_SHARE;
  if (!plus && random() < captureFraction) return null;
  return expo(plus ? TAU_PLUS_US : TAU_PLUS_US * (1 - captureFraction), random);
}

export { poisson, depth as pulseDepth };

export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 32);

export function generateExposure({ site, layers, minutes, random, captureFraction = CAPTURE_FRACTION }) {
  const secs = minutes * 60;
  const events = [];
  const stopped = poisson((stoppedRate(site, layers, captureFraction) * secs) / 3600, random);
  for (let i = 0; i < stopped; i += 1) {
    const t = decayTime(random, captureFraction);
    if (t === null || t < MASK_US || t > SWEEP_US) continue;
    events.push({ wall: random() * secs, t, kind: 'decay', depth: depth(random) });
  }
  const falses = poisson((falseRate(site) * secs) / 3600, random);
  for (let i = 0; i < falses; i += 1) {
    events.push({ wall: random() * secs, t: MASK_US + random() * (SWEEP_US - MASK_US), kind: 'false', depth: depth(random) });
  }
  events.sort((a, b) => a.wall - b.wall);
  return { site, layers, minutes, counter: events.length, events };
}
