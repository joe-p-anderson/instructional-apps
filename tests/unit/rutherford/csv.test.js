import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CSV_COLUMNS, measurementsCsv } from '../../../tools/rutherford/csv.js';

// The Measurement log as CSV text, for Download CSV and Copy CSV.

const row = (extra = {}) => ({
  n: 1, machine: 'tandem', beam: 'alpha', K: 5, foil: 'Au', thickness: 0.05, collimator: 'wide',
  angle: 45, charge: 0.1, current: 1, beamTime: 100, counts: 33187, rateHigh: false, ...extra,
});

const parts = (text) => {
  const lines = text.trimEnd().split('\n');
  return { header: lines.filter((l) => l.startsWith('#')), body: lines.filter((l) => !l.startsWith('#')) };
};

test('the CSV opens with a header block naming the Tool and saying the counts are relative', () => {
  const { header } = parts(measurementsCsv([row()]));
  assert.ok(header.length >= 2);
  assert.match(header[0], /Rutherford Scattering/);
  assert.match(header.join('\n'), /relative/i);
  assert.match(header.join('\n'), /solid angle/);
  assert.match(header.join('\n'), /areal density/);
});

test('the columns are the spec\'s, in its order', () => {
  const { body } = parts(measurementsCsv([]));
  assert.deepEqual(body, ['measurement,machine,beam,K_MeV,foil,thickness_um,collimator,angle_deg,charge_uC,current_nA,beam_time_s,counts,rate_high']);
  assert.equal(CSV_COLUMNS.length, 13);
});

test('each Measurement gives one row, in the order given, with ASCII beam names and the rate-high flag', () => {
  const text = measurementsCsv([row(), row({ n: 2, K: 5.25, angle: 150.5, charge: 10, beamTime: 10000, counts: 7, rateHigh: true })]);
  assert.ok(text.endsWith('\n'));
  const [, ...rows] = parts(text).body;
  assert.deepEqual(rows, [
    '1,tandem,alpha2+,5.00,Au,0.05,wide,45.0,0.1,1,100,33187,no',
    '2,tandem,alpha2+,5.25,Au,0.05,wide,150.5,10,1,10000,7,yes',
  ]);
});

test('beam times keep six significant figures, and charges are written in µC without float noise', () => {
  const [, r] = parts(measurementsCsv([row({ charge: 0.001, beamTime: 1234.56789 })])).body;
  const cells = r.split(',');
  assert.equal(cells[CSV_COLUMNS.indexOf('charge_uC')], '0.001');
  assert.equal(cells[CSV_COLUMNS.indexOf('beam_time_s')], '1234.57');
});
