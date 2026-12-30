// Spectrometer Tool: the eye rocking from side to side by itself, so that both hands are free for
// the part being adjusted, as at the bench (DOM: animation frames).
//
//   rockingEye({ onMove }) -> { start(from), stop(), at() }
//     start(from)  rocks from that position on, calling onMove() on every frame; no effect while rocking
//     at()         the eye's position, mm, or null when it isn't rocking

import { playLoop } from '../../framework/v1/play.js';

const REACH = 1.6; // mm each way
const PERIOD = 2.6; // s

export function rockingEye({ onMove }) {
  let phase = 0;
  const loop = playLoop((dt) => {
    phase += dt / PERIOD * 2 * Math.PI;
    onMove();
  }, { maxDt: 0.05 }); // a long pause doesn't make it jump
  return {
    start(from) {
      if (loop.running()) return;
      phase = Math.asin(Math.max(-1, Math.min(1, from / REACH)));
      loop.start();
    },
    stop: loop.stop,
    at: () => (loop.running() ? REACH * Math.sin(phase) : null),
  };
}
