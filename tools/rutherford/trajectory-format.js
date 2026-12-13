// Rutherford Scattering Tool: the Trajectories Mode's text for lengths and angles, and its scale
// bar (pure, no DOM; safe to import from Node). The view zooms from about 1 Å to a few fm, so a
// length picks its unit.
//
//   lengthText(fm) -> '10.9 fm' | '2.50 pm' | '1.00 Å'   three figures; fm below 1 pm (1000 fm),
//       pm below 1 Å (10⁵ fm), Å above
//   angleText(deg) -> '53.1°' | '2.35°'                   0.1° from 10°, three figures below
//   scaleBarLength(room) -> fm                             the longest 1, 2 or 5 × 10ⁿ fm ≤ room
// Tested in tests/unit/rutherford/trajectory-format.test.js.

const figures3 = (x) => (Math.abs(x) >= 100 ? x.toFixed(0) : Math.abs(x) >= 10 ? x.toFixed(1) : x.toFixed(2));

export function lengthText(fm) {
  const a = Math.abs(fm);
  if (a < 1000) return `${figures3(fm)} fm`;
  if (a < 1e5) return `${figures3(fm / 1000)} pm`;
  return `${figures3(fm / 1e5)} Å`;
}

export const angleText = (deg) => `${deg >= 10 ? deg.toFixed(1) : deg.toPrecision(3)}°`;

export function scaleBarLength(room) {
  const p10 = 10 ** Math.floor(Math.log10(room) + 1e-9);
  const mult = [5, 2, 1].find((m) => m * p10 <= room * (1 + 1e-9));
  return Number((mult * p10).toPrecision(1));
}
