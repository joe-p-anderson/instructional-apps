// Rutherford Scattering Tool: the Measurement log as CSV text (pure, no DOM; safe to import
// from Node), for the Counting Mode's Download CSV and Copy CSV. Tested in
// tests/unit/rutherford/csv.test.js.
//
//   CSV_COLUMNS        the spec's 13 columns, in order
//   measurementsCsv(measurements) -> text
//     measurements: [{ n, machine, beam, K, foil, thickness, collimator, angle, charge, current,
//     beamTime, counts, rateHigh }] (the Counting Mode's log entries), one row each in the order
//     given (the log's: newest last). A header block of '# ' lines names the Tool and says the
//     counts are relative, then the column line. machine is its id ('tandem'), beam its ASCII
//     name ('alpha2+'), collimator its id ('wide'); K has the machine's decimals, thickness 2,
//     angle 1; charge is in µC, current in nA, beam time in s to 6 significant figures;
//     rate_high is yes or no. The text ends in a newline.

import { BEAMS } from './particles.js';
import { MACHINES } from './apparatus.js';

export const CSV_COLUMNS = Object.freeze(['measurement', 'machine', 'beam', 'K_MeV', 'foil', 'thickness_um', 'collimator',
  'angle_deg', 'charge_uC', 'current_nA', 'beam_time_s', 'counts', 'rate_high']);

const HEADER = Object.freeze([
  '# Rutherford Scattering (rutherford), Counting Mode: Measurement log',
  '# Counts are relative: no solid angle or areal density is given.',
]);

const sig6 = (x) => String(Number(x.toPrecision(6))); // 6 significant figures, no trailing zeros

export function measurementsCsv(measurements) {
  const rows = measurements.map((m) => [
    m.n, MACHINES[m.machine].csv, BEAMS[m.beam].csv, m.K.toFixed(MACHINES[m.machine].kDecimals), m.foil,
    m.thickness.toFixed(2), m.collimator, m.angle.toFixed(1), sig6(m.charge), sig6(m.current), sig6(m.beamTime),
    m.counts, m.rateHigh ? 'yes' : 'no',
  ].join(','));
  return [...HEADER, CSV_COLUMNS.join(','), ...rows].join('\n') + '\n';
}
