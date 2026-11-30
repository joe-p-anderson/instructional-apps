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

export function generateExposure({ site, layers, minutes, random, captureFraction = CAPTURE_FRACTION }) {
  const secs = minutes * 60;
  const tauMinus = TAU_PLUS_US * (1 - captureFraction);
  // The chance a stopped muon gives a visible decay pulse; the count rate is of those.
  const visible = PLUS_SHARE * inWindow(TAU_PLUS_US) + (1 - PLUS_SHARE) * (1 - captureFraction) * inWindow(tauMinus);
  const events = [];
  const stopped = poisson((countRate(site, layers) * secs) / 3600 / visible, random);
  for (let i = 0; i < stopped; i += 1) {
    const plus = random() < PLUS_SHARE;
    if (!plus && random() < captureFraction) continue; // captured: no electron
    const t = expo(plus ? TAU_PLUS_US : tauMinus, random);
    if (t < MASK_US || t > SWEEP_US) continue;
    events.push({ wall: random() * secs, t, kind: 'decay', depth: depth(random) });
  }
  const falses = poisson((falseRate(site) * secs) / 3600, random);
  for (let i = 0; i < falses; i += 1) {
    events.push({ wall: random() * secs, t: MASK_US + random() * (SWEEP_US - MASK_US), kind: 'false', depth: depth(random) });
  }
  events.sort((a, b) => a.wall - b.wall);
  return { site, layers, minutes, counter: events.length, events };
}
