// Particle Accelerators Tool: number formats for the readouts (pure, no DOM).
//
//   formatEnergy(eV) -> '938 MeV', '1.50 keV', '7.00 TeV' (3 significant figures, SI prefix)
//   formatNumber(x)  -> 3 significant figures, in scientific notation outside 10⁻³ … 10⁴

const PREFIXES = [[1e12, 'TeV'], [1e9, 'GeV'], [1e6, 'MeV'], [1e3, 'keV'], [1, 'eV'], [1e-3, 'meV']];

export function formatEnergy(eV) {
  if (!Number.isFinite(eV)) return '—';
  if (eV === 0) return '0 eV';
  const [scale, unit] = PREFIXES.find(([s]) => Math.abs(eV) >= s * 0.9995) ?? PREFIXES.at(-1);
  return `${formatNumber(eV / scale)} ${unit}`;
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
