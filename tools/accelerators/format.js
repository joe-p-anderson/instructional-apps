// Particle Accelerators Tool: number formats for the readouts (pure, no DOM).
//
//   formatEnergy(eV) -> '938 MeV', '1.50 keV', '7.00 TeV' (3 significant figures, SI prefix)
//   formatNumber(x)  -> 3 significant figures, in scientific notation outside 10⁻³ … 10⁴
//   SI prefixes, T (10¹²) … p (10⁻¹²), or the part of that range { max, min } (scales) given:
//   SI_PREFIXES -> [[1e12, 'T'], … [1e-12, 'p']]   (scale, prefix), largest first
//   siScale(x, range) -> [scale, prefix]   the largest prefix with |x| ≥ 0.9995·scale (so 999.96
//       reads 1.00 k, not 1000), else the smallest in range
//   prefixed(x, unit, digits = 3, range) -> [value text, prefixed unit, scale]   trailing zeros
//       dropped: prefixed(15.2e6, 'Hz') -> ['15.2', 'MHz', 1e6]
//   si(x, unit, digits = 3, range) -> '15.2 MHz'   the same as one string
//   formatSI(x, unit) -> '1.50 keV', '−2.00 µs'   3 significant figures kept, with a true minus
//   minus(s) -> s with its first '-' as a true minus '−'

export const SI_PREFIXES = Object.freeze([[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']]);

export const minus = (s) => String(s).replace('-', '−');

export function siScale(x, { max = 1e12, min = 1e-12 } = {}) {
  const table = SI_PREFIXES.filter(([scale]) => scale <= max && scale >= min);
  return table.find(([scale]) => Math.abs(x) >= scale * 0.9995) ?? table.at(-1);
}

export function prefixed(x, unit, digits = 3, range) {
  if (!Number.isFinite(x)) return ['—', unit, 1];
  if (x === 0) return ['0', unit, 1];
  const [scale, p] = siScale(x, range);
  return [String(Number((x / scale).toPrecision(digits))), p + unit, scale];
}

export const si = (x, unit, digits = 3, range) => { const [t, u] = prefixed(x, unit, digits, range); return `${t} ${u}`; };

export function formatSI(x, unit) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return `0 ${unit}`;
  const [scale, prefix] = siScale(x);
  return `${minus((x / scale).toPrecision(3))} ${prefix}${unit}`;
}

export function formatEnergy(eV) {
  if (!Number.isFinite(eV)) return '—';
  if (eV === 0) return '0 eV';
  const [scale, prefix] = siScale(eV, { max: 1e12, min: 1e-3 });
  return `${formatNumber(eV / scale)} ${prefix}eV`;
}

export function formatNumber(x) {
  if (!Number.isFinite(x)) return '—';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 1e4 || a < 1e-3) {
    const [m, e] = x.toExponential(2).split('e');
    return `${m} × 10${superscript(Number(e))}`;
  }
  return x.toPrecision(3);
}

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
const superscript = (n) => [...String(n)].map((c) => SUP[c]).join('');
