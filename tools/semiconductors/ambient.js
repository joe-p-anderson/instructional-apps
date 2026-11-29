// Semiconductors Tool: the one ambient animation loop a Mode runs for its liquid shimmer and
// ripples (after the Phasors and Fourier play loops: one requestAnimationFrame chain per
// instance, cancelled on destroy).
//
//   prefersReducedMotion() -> boolean
//   ambientLoop(onFrame) -> { time(), motion(), setPaused(on), watch(el), destroy() }
//     time()     the animation clock in seconds; it advances only while the loop runs
//     motion()   false under prefers-reduced-motion: the clock stays at 0 and nothing moves, so
//                surfaces are drawn flat and still
//     setPaused(on)  stops or resumes the loop (the clock keeps its value, so a paused picture
//                is frozen, not reset)
//     watch(el)  runs the loop only while el is laid out (not display: none, as in a hidden Mode
//                tab); a Mode passes its root once it is built
//     destroy()  cancels the loop for good
//   The loop runs while not paused, not destroyed, motion is allowed, the page is visible (not
//   in a background browser tab) and the watched element is shown, calling onFrame(time) once a
//   frame. Hiding is not pausing: the clock resumes where it stopped. It follows changes to the
//   reduced-motion preference.

const QUERY = '(prefers-reduced-motion: reduce)';
export const prefersReducedMotion = () => Boolean(globalThis.matchMedia?.(QUERY).matches);

const pageHidden = () => globalThis.document?.visibilityState === 'hidden';
const laidOut = (el) => !el || el.getClientRects().length > 0;

export function ambientLoop(onFrame) {
  let t = 0;
  let frame = null;
  let last = null;
  let paused = false;
  let destroyed = false;
  let reduced = prefersReducedMotion();
  let watched = null;
  let observer = null;
  const media = globalThis.matchMedia?.(QUERY);

  function tick(ts) {
    frame = requestAnimationFrame(tick);
    const dt = last == null ? 0 : Math.min((ts - last) / 1000, 0.1);
    last = ts;
    t += dt;
    onFrame(t);
  }
  function sync() {
    const run = !paused && !destroyed && !reduced && !pageHidden() && laidOut(watched);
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
  globalThis.document?.addEventListener?.('visibilitychange', sync);
  sync();

  return {
    time: () => t,
    motion: () => !reduced,
    setPaused(on) { paused = Boolean(on); sync(); },
    watch(el) {
      observer?.disconnect();
      watched = el ?? null;
      // A tab shown or hidden changes the element's box, so a ResizeObserver sees it.
      if (watched && typeof ResizeObserver === 'function') {
        observer = new ResizeObserver(sync);
        observer.observe(watched);
      }
      sync();
    },
    destroy() {
      destroyed = true;
      sync();
      observer?.disconnect();
      media?.removeEventListener?.('change', onMedia);
      globalThis.document?.removeEventListener?.('visibilitychange', sync);
    },
  };
}
