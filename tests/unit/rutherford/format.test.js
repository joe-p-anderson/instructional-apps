import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beamClock, chargeName, counter, currentName, hourDigits, integrator } from '../../../tools/rutherford/format.js';

// The instruments' readouts: none changes width while a Measurement plays, so the rack never
// moves (spec, Instruments).

test('the integrator counts in the preset\'s own unit with four figures of the preset, zero-padded', () => {
  assert.equal(integrator(0.00504, 0.01), '05.04 / 10.00 nC');
  assert.equal(integrator(0.0503, 0.1), '0.0503 / 0.1000 µC');
  assert.equal(integrator(0, 0.001), '0.000 / 1.000 nC');
  assert.equal(integrator(10, 10), '10.00 / 10.00 µC');
});

test('the integrator keeps one width from zero to the preset, for every preset', () => {
  for (const preset of [0.001, 0.01, 0.1, 1, 10]) {
    const width = integrator(0, preset).length;
    for (let f = 0; f <= 1; f += 0.01) assert.equal(integrator(f * preset, preset).length, width, `${preset} µC at ${f.toFixed(2)}`);
  }
});

test('the counter is zero-padded to 7 digits', () => {
  assert.equal(counter(0), '0000000');
  assert.equal(counter(33187), '0033187');
});

test('the beam clock pads its hours to the final beam time, so it keeps one width all the way', () => {
  assert.equal(hourDigits(100), 1);
  assert.equal(hourDigits(36000 + 5), 2);
  assert.equal(beamClock(0, 1), '0:00:00.0');
  assert.equal(beamClock(3725.25, 1), '1:02:05.3');
  assert.equal(beamClock(59.96, 1), '0:01:00.0');
  const T = 40000;
  const width = beamClock(0, hourDigits(T)).length;
  for (let t = 0; t <= T; t += 997) assert.equal(beamClock(t, hourDigits(T)).length, width, `at ${t} s`);
  assert.equal(beamClock(T, hourDigits(T)), '11:06:40.0');
});

test('preset charges are named in nC below 0.1 µC and in µC from there', () => {
  assert.deepEqual([0.001, 0.01, 0.1, 1, 10].map(chargeName), ['1 nC', '10 nC', '0.1 µC', '1 µC', '10 µC']);
});

test('a beam current reads in pA below 1 nA and in nA from there', () => {
  assert.equal(currentName(0.001), '1 pA');
  assert.equal(currentName(0.02), '20 pA');
  assert.equal(currentName(0.5), '500 pA');
  assert.equal(currentName(1), '1 nA');
  assert.equal(currentName(100), '100 nA');
});
