// Muon Time Dilation Tool: the live view's trace stream (pure, no DOM; safe to import from Node).
// Tested in tests/unit/muons/live.test.js. The rates and decay times are the engine's and the
// Exposure generator's, so a decay double pulse shows about as often as an Exposure counts one.
//
//   liveTraces({ site, layers, from, to, random, captureFraction? })
//       -> [{ wall, kind, t?, depth? }]
//       the traces whose sweeps start in [from, to) (seconds of wall clock), in order. Each is one
//       muon crossing the scintillator at the through-going rate (21/s at the summit, 19/s at
//       Cambridge). kind 'through': a single start pulse (Fig. 4a). kind 'decay': the muon stopped
//       in the plastic and its decay electron came within the sweep (Fig. 4b), at t µs (0–8.5,
//       including the ones the mask would hide) and depth divisions deep. kind 'false': a second
//       muon crossed during the sweep, at t (0.5–8.5 µs, as in an Exposure). Slices are
//       independent, so the Tool can read the stream a frame at a time and the Site or iron can
//       change between slices. `random` returns numbers in [0, 1); the Tool passes Math.random.

import { CAPTURE_FRACTION, THROUGH_RATE } from './engine.js';
import { FALSE_WINDOW_US, MASK_US, SWEEP_US, decayTime, poisson, pulseDepth, stoppedRate } from './exposure.js';

const stoppedShares = new Map(); // `${site}:${layers}:${captureFraction}` → share of traces that stop

function stoppedShare(site, layers, captureFraction) {
  const key = `${site}:${layers}:${captureFraction}`;
  if (!stoppedShares.has(key)) stoppedShares.set(key, stoppedRate(site, layers, captureFraction) / 3600 / THROUGH_RATE[site]);
  return stoppedShares.get(key);
}

export function liveTraces({ site, layers, from, to, random, captureFraction = CAPTURE_FRACTION }) {
  const rate = THROUGH_RATE[site];
  const span = Math.max(0, to - from);
  const n = poisson(rate * span, random);
  const walls = Array.from({ length: n }, () => from + random() * span).sort((a, b) => a - b);
  const stop = stoppedShare(site, layers, captureFraction);
  const second = rate * FALSE_WINDOW_US * 1e-6; // the chance another muon lands in the sweep
  return walls.map((wall) => {
    if (random() < stop) {
      const t = decayTime(random, captureFraction);
      return t !== null && t <= SWEEP_US ? { wall, kind: 'decay', t, depth: pulseDepth(random) } : { wall, kind: 'through' };
    }
    if (random() < second) return { wall, kind: 'false', t: MASK_US + random() * (SWEEP_US - MASK_US), depth: pulseDepth(random) };
    return { wall, kind: 'through' };
  });
}
