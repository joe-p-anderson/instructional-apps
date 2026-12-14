// Framework v1: readout text that looks typeset (as LaTeX/siunitx would set it), in plain Unicode
// so it works in canvas text, the DOM and aria text alike. No DOM. Display only: CSV downloads
// and Report values keep plain ASCII numbers, so never build them with these.
//
// Every text helper gives '—' for anything that is not a finite number (NaN, ±Infinity, null,
// undefined), writes negatives with a true minus (U+2212), never shows "−0" and never throws (a
// magnitude past 10²¹, or needing more than 20 decimals, goes to scientific notation). Digits
// shown are the precision, so trailing zeros stay unless { trim: true } drops them (and a bare '.').
//
//   fixed(v, d, { trim })   d decimals: fixed(2.5, 2) -> '2.50', fixed(-0.001, 2) -> '0.00'
//   sig(v, n, { trim, min = 1e-3, max = 1e4 })   n significant figures, sig(0.5, 3) -> '0.500';
//       sci(v, n) instead when |v| (rounded) is outside [min, max); zero is '0'
//   sci(v, n, { trim })     n significant figures as m × 10ⁿ: sci(0.0015, 3) -> '1.50 × 10⁻³'
//       (U+00D7, superscript exponent digits and minus)
//   SI_PREFIXES             frozen [[1e12, 'T'], … [1, ''], … [1e-12, 'p']] (scale, prefix),
//       largest first; micro is 'µ' (U+00B5)
//   siScale(x, digits = 3, { max = 1e12, min = 1e-12 }) -> { scale, prefix }   the largest prefix
//       in range in which x, rounded to digits significant figures, is at least 1 (so 999.96
//       reads 1.00 k at 3 figures, and 995 reads 1.0 k at 2), else the smallest in range;
//       zero, or a value that is not a finite number, gets { scale: 1, prefix: '' }
//   prefixed(x, unit, digits = 3, range, { trim }) -> [value text, prefixed unit, scale]
//       for a table header over bare values: prefixed(15.2e6, 'Hz') -> ['15.2', 'MHz', 1e6]
//   si(x, unit, digits = 3, range, { trim })   the same as one string, with a narrow no-break
//       space (U+202F) before the unit: si(15.2e6, 'Hz') -> '15.2 MHz'
//
// A Tool's own formats (complex numbers, instrument readouts, equations) stay in the Tool and
// build on these.

const DASH = '—';
const MINUS = '−';
const UNIT_SPACE = ' '; // narrow no-break space: typeset look, never wraps from its number

const finite = (v) => typeof v === 'number' && Number.isFinite(v);

/** A plain decimal string from toFixed/toPrecision, tidied: no "−0", a true minus, maybe trimmed. */
function tidy(s, trim) {
  let t = s;
  if (trim && t.includes('.')) t = t.replace(/\.?0+$/, '');
  if (Number(t) === 0) t = t.replace('-', '');
  return t.replace('-', MINUS);
}

export function fixed(v, d, { trim = false } = {}) {
  if (!finite(v)) return DASH;
  if (Math.abs(v) >= PLAIN_MAX) return sci(v, 3, { trim });
  return tidy(v.toFixed(Math.min(100, Math.max(0, d))), trim);
}

export const SI_PREFIXES = Object.freeze([[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''],
  [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]);

export function siScale(x, digits = 3, { max = 1e12, min = 1e-12 } = {}) {
  if (!finite(x) || x === 0) return { scale: 1, prefix: '' };
  const r = Math.abs(Number(x.toPrecision(digits)));
  const table = SI_PREFIXES.filter(([scale]) => scale <= max && scale >= min);
  const [scale, prefix] = table.find(([s]) => r >= s) ?? table.at(-1);
  return { scale, prefix };
}

export function prefixed(x, unit, digits = 3, range, { trim = false } = {}) {
  if (!finite(x)) return [DASH, unit, 1];
  if (x === 0) return ['0', unit, 1];
  const { scale, prefix } = siScale(x, digits, range);
  return [plainSig(Number(x.toPrecision(digits)) / scale, digits, trim), prefix + unit, scale];
}

export function si(x, unit, digits = 3, range, opts) {
  if (!finite(x)) return DASH;
  const [text, u] = prefixed(x, unit, digits, range, opts);
  return `${text}${UNIT_SPACE}${u}`;
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const superscript = (n) => [...String(n)].map((c) => SUP[c]).join('');

/** The power of ten of a nonzero number as written in scientific notation (after rounding). */
const exponent = (v) => Number(v.toExponential().split('e')[1]);

// Past these a plain decimal would leak e-notation (toFixed from 1e21) or run very long: such a
// value is written in scientific notation instead, so no helper throws or shows "1e+21".
const PLAIN_MAX = 1e21;
const PLAIN_DECIMALS = 20;

/** v rounded to n significant figures, written out in full (sci where that can't be done). */
function plainSig(v, n, trim) {
  const r = Number(v.toPrecision(n));
  const decimals = Math.max(0, n - 1 - exponent(r));
  if (Math.abs(r) >= PLAIN_MAX || decimals > PLAIN_DECIMALS) return sci(v, n, { trim });
  return tidy(r.toFixed(decimals), trim);
}

export function sig(v, n, { trim = false, min = 1e-3, max = 1e4 } = {}) {
  if (!finite(v)) return DASH;
  if (v === 0) return '0';
  const a = Math.abs(Number(v.toPrecision(n)));
  return a < min || a >= max ? sci(v, n, { trim }) : plainSig(v, n, trim);
}

export function sci(v, n, { trim = false } = {}) {
  if (!finite(v)) return DASH;
  if (v === 0) return '0';
  const [m, e] = v.toExponential(n - 1).split('e');
  return `${tidy(m, trim)} × 10${superscript(Number(e))}`;
}
