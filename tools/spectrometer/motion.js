// Spectrometer Tool: whether the system asks for less movement (prefers-reduced-motion; DOM). Then
// nothing on the page moves by itself.
//
//   reducedMotion() -> boolean, now
//   onMotionChange(fn) -> stop()   calls fn() when the system's setting changes

const query = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

export const reducedMotion = () => query()?.matches ?? false;

export function onMotionChange(fn) {
  const asked = query();
  asked?.addEventListener('change', fn);
  return () => asked?.removeEventListener('change', fn);
}
