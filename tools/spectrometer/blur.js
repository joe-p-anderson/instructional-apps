// Spectrometer Tool, engine: the look of a line blurred by a round disc of light (pure). Import it
// from ./engine.js.

/** The fraction of a blur disc of unit radius lying to the left of t. */
const discTo = (t) => (t <= -1 ? 0 : t >= 1 ? 1 : 0.5 + (t * Math.sqrt(1 - t * t) + Math.asin(t)) / Math.PI);

/** Darkness, 0 to 1, at distance s from the middle of a line `width` wide blurred by a disc `blur` across. */
export function blurredLine(s, width, blur) {
  if (blur < 1e-6) return Number(Math.abs(s) <= width / 2);
  return discTo((s + width / 2) / (blur / 2)) - discTo((s - width / 2) / (blur / 2));
}
