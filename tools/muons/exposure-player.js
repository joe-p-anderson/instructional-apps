// Muon Time Dilation Tool: plays one Exposure's event list as a sped-up animation (DOM timing
// only; drawing is the caller's).
//
//   SPEEDUP                          simulated seconds per real second (a 10-min Exposure: 25 s)
//   playExposure(exposure, { onFrame(simSeconds, shown), onDone() }) -> { stop() }
//       calls onFrame on every animation frame with the simulated clock and the number of events
//       come out so far (the counter), then onDone once the clock reaches the Exposure's length.
//       stop() ends it early without calling onDone (the caller discards a stopped Exposure).
//
// The clock is the framework's playFor (wall-clock time), so a slow or hidden page doesn't change
// the Exposure, only how smoothly it is shown.

import { playFor } from '../../framework/v1/play.js';

export const SPEEDUP = 24;

export function playExposure(exposure, { onFrame, onDone }) {
  const length = exposure.minutes * 60;
  return playFor(length / SPEEDUP, {
    onFrame(f) {
      const sim = f * length;
      let shown = 0;
      while (shown < exposure.events.length && exposure.events[shown].wall <= sim) shown += 1;
      onFrame(sim, shown);
    },
    onDone,
  });
}
