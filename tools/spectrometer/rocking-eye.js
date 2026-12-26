// Spectrometer Tool: the eye rocking from side to side by itself, so that both hands are free for
// the part being adjusted, as at the bench (DOM: animation frames).
//
//   rockingEye({ onMove }) -> { start(from), stop(), at() }
//     start(from)  rocks from that position on, calling onMove() on every frame; no effect while rocking
//     at()         the eye's position, mm, or null when it isn't rocking
//   reducedMotion() -> whether the system asks for less movement: then it must not start by itself

const REACH = 1.6; // mm each way
const PERIOD = 2600; // ms

export const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

export function rockingEye({ onMove }) {
  let frame = 0, last = 0, phase = 0;
  function tick(now) {
    phase += Math.min(50, now - (last || now)) / PERIOD * 2 * Math.PI; // a long pause doesn't make it jump
    last = now;
    frame = requestAnimationFrame(tick);
    onMove();
  }
  return {
    start(from) {
      if (frame) return;
      phase = Math.asin(Math.max(-1, Math.min(1, from / REACH)));
      last = 0;
      frame = requestAnimationFrame(tick);
    },
    stop() { cancelAnimationFrame(frame); frame = 0; },
    at: () => (frame ? REACH * Math.sin(phase) : null),
  };
}
