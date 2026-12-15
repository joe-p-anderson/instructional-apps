// Gaussian Statistics Tool: picking the sum s on a Display by keyboard. The Display's element
// becomes one focusable slider over the sums (role="slider"), so the grid and the histogram are
// each one Tab stop: arrows step s, Home and End go to the ends. Mouse picking is the Display's.
//
// sumPicker(el, { name, min, max, get, pick, enabled, valueText })
//   get() -> s, pick(s) sets it (as the student would), enabled() -> may the student pick now
//   (false while the sum Control is locked or hidden), valueText(s) -> aria-valuetext.
// Returns { sync() }: call it after every change of s or of enabled().

export function sumPicker(el, { name, min, max, get, pick, enabled, valueText = String }) {
  el.setAttribute('role', 'slider');
  el.setAttribute('aria-label', name);
  el.setAttribute('aria-valuemin', min);
  el.setAttribute('aria-valuemax', max);
  el.addEventListener('keydown', (e) => {
    if (!enabled()) return;
    const s = get();
    const to = { ArrowRight: s + 1, ArrowUp: s + 1, ArrowLeft: s - 1, ArrowDown: s - 1, Home: min, End: max }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = Math.min(max, Math.max(min, to));
    if (next !== s) pick(next);
  });
  function sync() {
    const on = enabled();
    el.setAttribute('aria-valuenow', get());
    el.setAttribute('aria-valuetext', valueText(get()));
    if (on) { el.setAttribute('tabindex', '0'); el.removeAttribute('aria-disabled'); }
    else { el.setAttribute('tabindex', '-1'); el.setAttribute('aria-disabled', 'true'); }
  }
  sync();
  return { sync };
}
