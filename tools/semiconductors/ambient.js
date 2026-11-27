// Semiconductors Tool: the one ambient animation loop a Mode runs for its ripples, droplets and
// bubbles (after the Phasors and Fourier play loops: one requestAnimationFrame chain per
// instance, cancelled on destroy).
//
//   prefersReducedMotion() -> boolean
//   ambientLoop(onFrame) -> { time(), motion(), setPaused(on), destroy() }
//     time()     the animation clock in seconds; it advances only while the loop runs
//     motion()   false under prefers-reduced-motion: the clock stays at 0 and nothing moves, so
//                surfaces are drawn as static wavy lines
//     setPaused(on)  stops or resumes the loop (the clock keeps its value, so a paused picture
//                is frozen, not reset)
//     destroy()  cancels the loop for good
//   The loop runs while not paused, not destroyed and motion is allowed, calling onFrame(time)
//   once a frame. It follows changes to the reduced-motion preference.

const QUERY = '(prefers-reduced-motion: reduce)';
export const prefersReducedMotion = () => Boolean(globalThis.matchMedia?.(QUERY).matches);

export function ambientLoop(onFrame) {
  let t = 0;
  let frame = null;
  let last = null;
  let paused = false;
  let destroyed = false;
  let reduced = prefersReducedMotion();
  const media = globalThis.matchMedia?.(QUERY);

  function tick(ts) {
    frame = requestAnimationFrame(tick);
    const dt = last == null ? 0 : Math.min((ts - last) / 1000, 0.1);
    last = ts;
    t += dt;
    onFrame(t);
  }
  function sync() {
    const run = !paused && !destroyed && !reduced;
    if (run && frame === null) { last = null; frame = requestAnimationFrame(tick); }
    if (!run && frame !== null) { cancelAnimationFrame(frame); frame = null; }
  }
  const onMedia = () => {
    reduced = media.matches;
    if (reduced) t = 0;
    sync();
    onFrame(t);
  };
  media?.addEventListener?.('change', onMedia);
  sync();

  return {
    time: () => t,
    motion: () => !reduced,
    setPaused(on) { paused = Boolean(on); sync(); },
    destroy() {
      destroyed = true;
      sync();
      media?.removeEventListener?.('change', onMedia);
    },
  };
}
