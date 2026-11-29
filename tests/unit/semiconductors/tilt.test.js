import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, T_ROOM, TILT_MAX, TILT_MIN, tiltSlab } from '../../../tools/semiconductors/engine.js';
import { batteryPolarity } from '../../../tools/semiconductors/battery.js';

const SI = { material: 'filled', Eg: 1.1, T: T_ROOM };
const band = (s, id) => s.bands.find((b) => b.id === id);

test('no tilt: flat bands, no drift, no current, not applied', () => {
  const s = tiltSlab(bulkStatistics(SI), 0);
  assert.equal(s.applied, false);
  assert.equal(s.shift(0), 0);
  assert.equal(s.shift(1), 0);
  assert.equal(s.drift.electron, 0);
  assert.equal(s.drift.hole, 0);
  assert.equal(s.current.total, 0);
});

test('a positive field (rightward) slopes the bands up to the right about the middle', () => {
  const s = tiltSlab(bulkStatistics(SI), 0.5);
  assert.equal(s.applied, true);
  assert.ok(s.shift(1) > 0 && s.shift(0) < 0, `${s.shift(0)} .. ${s.shift(1)}`);
  assert.ok(Math.abs(s.shift(0.5)) < 1e-12, 'the middle stays put');
  assert.ok(Math.abs(s.shift(0) + s.shift(1)) < 1e-12, 'symmetric');
  const steeper = tiltSlab(bulkStatistics(SI), 1);
  assert.ok(steeper.shift(1) > s.shift(1), 'more field, steeper');
  // E_c, E_v and E_F are still quoted at mid-slab, and the statistics are unchanged.
  assert.equal(s.Ec, bulkStatistics(SI).Ec);
  assert.equal(s.n, bulkStatistics(SI).n);
});

test('a warm semiconductor: electrons roll downhill (left), holes float uphill (right), both carry current along the field', () => {
  for (const field of [0.3, -0.7]) {
    const s = tiltSlab(bulkStatistics(SI), field);
    assert.equal(Math.sign(s.drift.electron), -Math.sign(field), 'electrons against the field');
    assert.equal(Math.sign(s.drift.hole), Math.sign(field), 'holes with the field');
    assert.equal(Math.sign(s.current.electron), Math.sign(field), 'electron current along the field');
    assert.equal(Math.sign(s.current.hole), Math.sign(field), 'hole current along the field');
    assert.equal(Math.sign(s.current.total), Math.sign(field));
    assert.equal(band(s, 'conduction').drift, s.drift.electron);
    assert.equal(band(s, 'valence').drift, s.drift.hole);
  }
});

test('a completely full band and an empty band have zero drift', () => {
  const cold = tiltSlab(bulkStatistics({ ...SI, T: 0 }), TILT_MAX);
  assert.equal(cold.drift.electron, 0);
  assert.equal(cold.drift.hole, 0);
  assert.deepEqual(cold.bands.map((b) => b.drift), [0, 0]);
  assert.equal(cold.current.total, 0);
  assert.ok(cold.shift(1) > 0, 'the bands still slope');
});

test('a metal: the partly filled band drifts, the full band beneath it does not', () => {
  const s = tiltSlab(bulkStatistics({ material: 'metal', Eg: 1.1, T: 0 }), TILT_MIN);
  assert.equal(band(s, 'valence').drift, 0);
  assert.ok(band(s, 'conduction').drift > 0, 'electrons drift against a leftward field');
  assert.ok(s.current.total < 0, 'current along the field');
  assert.ok(Math.abs(s.current.total) > Math.abs(tiltSlab(bulkStatistics(SI), TILT_MIN).current.total) * 1e6,
    'far more current than the semiconductor');
});

test('the field is clamped to the tilt range and junk reads as no tilt', () => {
  const s = bulkStatistics(SI);
  assert.equal(tiltSlab(s, 5).field, TILT_MAX);
  assert.equal(tiltSlab(s, -5).field, TILT_MIN);
  assert.equal(tiltSlab(s, 'x').field, 0);
});

test('the tilt is a battery voltage V across the slab: the band rise in eV, + on the side where the bands are lower', () => {
  const s = tiltSlab(bulkStatistics(SI), 0.5);
  // A rise of 0.8 eV across the slab for an electron is 0.8 V, the left contact the higher.
  assert.ok(Math.abs(s.V - (s.shift(1) - s.shift(0))) < 1e-12);
  assert.ok(Math.abs(s.V - 0.8) < 1e-12);
  assert.equal(batteryPolarity(s.V), 'left');
  assert.ok(s.shift(0) < s.shift(1), 'bands lower at the + contact');
  const r = tiltSlab(bulkStatistics(SI), -0.5);
  assert.equal(batteryPolarity(r.V), 'right');
  assert.ok(r.shift(1) < r.shift(0));
  assert.equal(tiltSlab(bulkStatistics(SI), 0).V, 0);
});