import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READING_COLUMNS, readReading, readTypedCurrent, readingsCsv } from '../../../tools/electron-diffraction/readings.js';

// The Davisson–Germer Mode's Collector readings (its Log): the current the student types, the
// entries as saved and restored, and the table as CSV for Copy CSV. The dial runs 0 to 5
// (arbitrary units).

const reading = (extra = {}) => ({ n: 1, V: 54, phi: 50.5, azimuth: 0, current: 3.8, ...extra });

test('a typed current on the dial is read, to two decimals', () => {
  assert.equal(readTypedCurrent('3.8'), 3.8);
  assert.equal(readTypedCurrent(' 0 '), 0);
  assert.equal(readTypedCurrent('5'), 5);
  assert.equal(readTypedCurrent('2.346'), 2.35);
});

test('a blank, a word, or a current off the dial is refused', () => {
  for (const typed of ['', '  ', 'abc', '-0.1', '5.01', '1e9', 'NaN', 'Infinity', null, undefined]) {
    assert.equal(readTypedCurrent(typed), null, JSON.stringify(typed));
  }
});

test('a saved Collector reading is read back whole, and one with any unreadable field is dropped', () => {
  assert.deepEqual(readReading(reading()), reading());
  assert.deepEqual(readReading(reading({ V: '65', phi: '44' })), reading({ V: 65, phi: 44 }));
  for (const bad of [null, 'x', reading({ n: 0 }), reading({ n: 1.5 }), reading({ V: 19 }), reading({ V: 111 }), reading({ phi: 10 }),
    reading({ phi: 50.25 }), reading({ azimuth: 361 }), reading({ current: 6 }), reading({ current: '' }), reading({ current: undefined })]) {
    assert.equal(readReading(bad), null, JSON.stringify(bad));
  }
});

test('the CSV is a header line, then one row per Collector reading in the order given', () => {
  const text = readingsCsv([reading(), reading({ n: 3, V: 65, phi: 44, azimuth: 60, current: 1.05 })]);
  assert.ok(text.endsWith('\n'));
  assert.deepEqual(text.trimEnd().split('\n'), [
    'reading,V (V),phi (deg),azimuth (deg),current (arb. units)',
    '1,54,50.5,0,3.80',
    '3,65,44.0,60,1.05',
  ]);
  assert.equal(READING_COLUMNS.length, 5);
});

test('with no Collector readings the CSV is the header alone', () => {
  assert.equal(readingsCsv([]), 'reading,V (V),phi (deg),azimuth (deg),current (arb. units)\n');
});

test('with the azimuth column hidden (as in the Activity), the CSV leaves it out', () => {
  const text = readingsCsv([reading(), reading({ n: 2, azimuth: 60 })], { azimuth: false });
  assert.deepEqual(text.trimEnd().split('\n'), [
    'reading,V (V),phi (deg),current (arb. units)',
    '1,54,50.5,3.80',
    '2,54,50.5,3.80',
  ]);
});
