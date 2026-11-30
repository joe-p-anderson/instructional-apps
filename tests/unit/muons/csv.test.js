import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readingsCsv } from '../../../tools/muons/csv.js';

// The CSV text the Oscilloscope Mode's Download CSV and Copy CSV give: a header block, then one
// row per Reading of every Exposure (an Exposure with no Readings keeps one row for its count).

const summit = { id: 1, site: 'summit', layers: 10, minutes: 10, counter: 94, events: [], gratY: 4.4, readings: [2.4, 0.8] };
const cambridge = { id: 2, site: 'cambridge', layers: 6, minutes: 5, counter: 31, events: [], gratY: 4.4, readings: [] };

const COLUMNS = 'exposure,site,iron_layers,iron_ft,iron_g_cm2,length_min,counter_total,decay_time_us';

const split = (text) => {
  const lines = text.trimEnd().split('\n');
  const header = lines.filter((l) => l.startsWith('#'));
  const rest = lines.filter((l) => !l.startsWith('#'));
  return { lines, header, columns: rest[0], rows: rest.slice(1) };
};

test('the header block names the Tool, the mask delay, the sweep end and the plastic iron-equivalent, ahead of the columns', () => {
  const { lines, header } = split(readingsCsv([summit]));
  assert.deepEqual(header, [
    '# Muon Time Dilation (muons)',
    '# mask_delay_us,0.5',
    '# sweep_end_us,8.5',
    '# plastic_iron_equivalent_g_cm2,30',
  ]);
  assert.deepEqual(lines.slice(0, 4), header, 'the header block comes first');
});

test('one row per Reading, under the stated columns, stamped with its Exposure', () => {
  const { columns, rows } = split(readingsCsv([summit]));
  assert.equal(columns, COLUMNS);
  assert.deepEqual(rows, [
    '1,summit,10,2.50,600.0,10,94,2.4',
    '1,summit,10,2.50,600.0,10,94,0.8',
  ]);
});

test('an Exposure with no Readings still gets one row, with an empty decay time, so its count is kept', () => {
  const { rows } = split(readingsCsv([summit, cambridge]));
  assert.deepEqual(rows, [
    '1,summit,10,2.50,600.0,10,94,2.4',
    '1,summit,10,2.50,600.0,10,94,0.8',
    '2,cambridge,6,1.50,360.0,5,31,',
  ]);
});

test('no Exposures gives the header block and the columns only', () => {
  const { columns, rows } = split(readingsCsv([]));
  assert.equal(columns, COLUMNS);
  assert.deepEqual(rows, []);
});

test('a blank Reading row (null) is left out, and a blank-only Exposure keeps its one empty row', () => {
  const blanks = { ...summit, readings: [null, 3.1, null] };
  const allBlank = { ...cambridge, readings: [null] };
  const { rows } = split(readingsCsv([blanks, allBlank]));
  assert.deepEqual(rows, [
    '1,summit,10,2.50,600.0,10,94,3.1',
    '2,cambridge,6,1.50,360.0,5,31,',
  ]);
});
