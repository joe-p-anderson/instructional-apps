// Muon Time Dilation Tool: the Readings as CSV text (pure, no DOM), for the Oscilloscope Mode's
// Download CSV and Copy CSV, and for histograms and the lifetime fit elsewhere.
//
//   readingsCsv(exposures) -> text
//     exposures: [{ id, site, layers, minutes, counter, readings: [µs or null] }], in the order
//     given; a blank Reading (null) is left out.
//     A header block of '#' lines (the Tool, the mask delay, the sweep end and the plastic's
//     iron equivalent, each as `# name,value`), then the columns
//       exposure, site, iron_layers, iron_ft, iron_g_cm2, length_min, counter_total, decay_time_us
//     and one row per Reading. An Exposure with no Readings gets one row with an empty
//     decay_time_us, so its counter total isn't lost. site is the Site id ('summit',
//     'cambridge'); iron_ft has 2 decimals, iron_g_cm2 1; a Reading is written as typed.

import { PLASTIC_GCM2, ironOf } from './engine.js';
import { MASK_US, SWEEP_US } from './exposure.js';

export const CSV_COLUMNS = Object.freeze(['exposure', 'site', 'iron_layers', 'iron_ft', 'iron_g_cm2', 'length_min', 'counter_total', 'decay_time_us']);

export function readingsCsv(exposures) {
  const header = [
    '# Muon Time Dilation (muons)',
    `# mask_delay_us,${MASK_US}`,
    `# sweep_end_us,${SWEEP_US}`,
    `# plastic_iron_equivalent_g_cm2,${PLASTIC_GCM2}`,
  ];
  const rows = exposures.flatMap((ex) => {
    const iron = ironOf(ex.layers);
    const stamp = [ex.id, ex.site, ex.layers, iron.ft.toFixed(2), iron.gcm2.toFixed(1), ex.minutes, ex.counter];
    const typed = (ex.readings ?? []).filter(Number.isFinite);
    const readings = typed.length ? typed : [''];
    return readings.map((t) => [...stamp, t].join(','));
  });
  return [...header, CSV_COLUMNS.join(','), ...rows].join('\n') + '\n';
}
