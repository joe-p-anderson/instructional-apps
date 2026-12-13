// Rutherford Scattering Tool: number formats for the Counting Mode's instruments, Controls and
// log (pure, no DOM; safe to import from Node). Tested in tests/unit/rutherford/format.test.js.
// The instrument readouts keep one width all through a Measurement, so the rack never moves.
//
//   integrator(q, preset) -> '05.04 / 10.00 nC'    charge so far over the preset (both µC), in the
//       preset's unit (nC below 0.1 µC, else µC) with four significant figures of the preset,
//       the charge zero-padded to the preset's width; q is clamped to [0, preset]
//   counter(n) -> '0033187'                          zero-padded to 7 digits
//   hourDigits(T) -> digits in the hours of T s      fix it from the final beam time
//   beamClock(s, hours = 1) -> 'h:mm:ss.s'           hours zero-padded to `hours` digits
//   chargeName(q) -> '10 nC', '0.1 µC'               a preset charge (µC) as the page names it
//   currentName(i) -> '20 pA', '1 nA'                a beam current (nA): pA below 1 nA
//   beamTimeName(s) -> '1.00 s', '1:40', '2:46:40'   a beam time for the log table

const UNIT = (preset) => (preset >= 0.1 ? ['µC', 1] : ['nC', 1000]);

export function integrator(q, preset) {
  const [unit, k] = UNIT(preset);
  const P = preset * k;
  const decimals = Math.max(0, 3 - Math.floor(Math.log10(P) + 1e-9));
  const shown = P.toFixed(decimals);
  const now = Math.min(preset, Math.max(0, q)) * k;
  return `${now.toFixed(decimals).padStart(shown.length, '0')} / ${shown} ${unit}`;
}

export const counter = (n) => String(n).padStart(7, '0');

export const hourDigits = (T) => String(Math.floor(T / 3600)).length;

export function beamClock(s, hours = 1) {
  const tenths = Math.round(s * 10);
  const h = Math.floor(tenths / 36000);
  const m = Math.floor((tenths % 36000) / 600);
  const sec = (tenths % 600) / 10;
  return `${String(h).padStart(hours, '0')}:${String(m).padStart(2, '0')}:${sec.toFixed(1).padStart(4, '0')}`;
}

export function chargeName(q) {
  const [unit, k] = UNIT(q);
  return `${Number((q * k).toPrecision(3))} ${unit}`;
}

export const currentName = (i) => (i < 1 ? `${Number((i * 1000).toPrecision(3))} pA` : `${Number(i.toPrecision(3))} nA`);

export function beamTimeName(s) {
  if (s < 60) return `${s.toFixed(2)} s`;
  const whole = Math.round(s);
  const h = Math.floor(whole / 3600);
  const m = Math.floor((whole % 3600) / 60);
  const sec = String(whole % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}
