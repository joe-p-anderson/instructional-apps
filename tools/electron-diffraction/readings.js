// Electron Diffraction Tool, Davisson–Germer Mode: the Collector readings, its Log (pure, no DOM;
// safe to import from Node). Tested in tests/unit/electron-diffraction/readings.test.js.
//
// A Collector reading is { n, V, phi, azimuth, current }: its number, the accelerating voltage
// (whole volts, 20–110), the collector angle φ (20–90° in 0.5° steps), the crystal azimuth (whole
// degrees, 0–360) and the current the student read from the needle and typed (0 to the dial's
// full scale, arbitrary units, two decimals). Not the Muon Tool's Reading or Rutherford's
// Measurement.
//
//   READING_INFO               { field: { label, unit } }, the Log's describe()
//   readTypedCurrent(text) -> number | null   the typed current, or null for a blank, a word or
//                              a value off the dial (Record refuses it with a hint)
//   readReading(entry) -> reading | null      a saved entry, or null if any field can't be read
//   READING_COLUMNS, readingsCsv(readings, { azimuth = true }) -> text   the CSV for Copy CSV: a
//                              header line, then one row per reading in the order given; φ to
//                              0.1°, the current to 0.01. azimuth: false leaves out the azimuth
//                              column (hidden in an Activity). The text ends in a newline.

import { readsAsNumber } from '../../framework/v1/tool.js';
import { NICKEL } from './engine.js';

const VOLTS = { min: 20, max: 110 };

export const READING_INFO = Object.freeze({
  n: { label: 'Collector reading', unit: '' },
  V: { label: 'Accelerating voltage V', unit: 'V' },
  phi: { label: 'Collector angle φ', unit: '°' },
  azimuth: { label: 'Crystal azimuth', unit: '°' },
  current: { label: 'Collector current, as read', unit: 'arb. units' },
});

export const READING_COLUMNS = Object.freeze(['reading', 'V (V)', 'phi (deg)', 'azimuth (deg)', 'current (arb. units)']);

const number = (v) => (readsAsNumber(v) ? Number(v) : NaN);
const within = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
const whole = (n) => Number.isInteger(n);

export function readTypedCurrent(text) {
  const n = number(text);
  return within(n, 0, NICKEL.meterFull) ? Math.round(n * 100) / 100 : null;
}

export function readReading(e) {
  if (!e || typeof e !== 'object') return null;
  const [n, V, phi, azimuth, current] = ['n', 'V', 'phi', 'azimuth', 'current'].map((k) => number(e[k]));
  const ok = whole(n) && n > 0
    && whole(V) && within(V, VOLTS.min, VOLTS.max)
    && whole(phi * 2) && within(phi, NICKEL.phiMin, NICKEL.phiMax)
    && whole(azimuth) && within(azimuth, 0, 360)
    && within(current, 0, NICKEL.meterFull);
  return ok ? { n, V, phi, azimuth, current: Math.round(current * 100) / 100 } : null;
}

export function readingsCsv(readings, { azimuth = true } = {}) {
  const keep = (_, i) => azimuth || i !== 3; // the azimuth column
  const rows = readings.map((r) => [r.n, r.V, r.phi.toFixed(1), r.azimuth, r.current.toFixed(2)].filter(keep).join(','));
  return [READING_COLUMNS.filter(keep).join(','), ...rows].join('\n') + '\n';
}
