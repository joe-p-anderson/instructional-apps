// Phasors Tool: readout text for complex numbers and phasors, in EE notation (j, and a true
// minus sign). Pure, no DOM. Plain numbers and SI prefixes come from framework/v1/format.js.
//
//   SI_RANGE                { max: 1e6, min: 1e-9 }: the Tool's SI prefixes, M … n, for
//                           framework siScale and si
//   rectText(z, unit)       'a + jb unit', e.g. '3.00 − j2.00 V'
//   polarText(p, unit)      'A∠φ° unit', e.g. '3.61∠33.7° V'
//   timeUnit(T)             the unit to show times in for a period T (s): { unit, scale }, t × scale
//                           in 's', 'ms' or 'µs' (framework siScale, capped to those three)
//   siRectText(z, unit)     rectText with an SI prefix for |z|, e.g. '1.20 − j4.50 kΩ'
//   siPolarText(p, unit)    polarText with an SI prefix for A, e.g. '10.85∠77.5° mA'

import { fixed, siScale } from '../../framework/v1/format.js';

export const SI_RANGE = Object.freeze({ max: 1e6, min: 1e-9 });

// U+202F before the unit, as framework si writes it.
const withUnit = (s, unit) => (unit ? `${s}\u202F${unit}` : s);

export function rectText(z, unit = '') {
  const im = fixed(z.im, 2);
  const sign = im.startsWith('−') ? '−' : '+';
  return withUnit(`${fixed(z.re, 2)} ${sign} j${im.replace('−', '')}`, unit);
}

export const polarText = (p, unit = '') => withUnit(`${fixed(p.A, 2)}∠${fixed(p.phi, 1)}°`, unit);

/** The time unit to show a period T (s) in: { unit, scale } with t × scale in that unit. */
export function timeUnit(T) {
  const { scale, prefix } = siScale(T, 3, { max: 1, min: 1e-6 });
  return { unit: `${prefix}s`, scale: 1 / scale };
}

export function siRectText(z, unit = '') {
  const { prefix: p, scale } = siScale(Math.hypot(z.re, z.im), 3, SI_RANGE);
  return rectText({ re: z.re / scale, im: z.im / scale }, p + unit);
}

export function siPolarText(ph, unit = '') {
  const { prefix: p, scale } = siScale(ph.A, 3, SI_RANGE);
  return polarText({ A: ph.A / scale, phi: ph.phi }, p + unit);
}
