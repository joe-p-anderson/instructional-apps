import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, carrierMarks, displayLevel, EG_INSULATOR, EG_MAX, EG_MIN, gapClass, rippleLevel, T_MAX, T_ROOM } from '../../../tools/semiconductors/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('in a partly filled band (metal), E_F lies inside that band, at any temperature', () => {
  for (const T of [0, 100, T_ROOM, T_MAX]) {
    const s = bulkStatistics({ material: 'metal', Eg: 1.1, T });
    const band = s.bands.find((b) => b.id === 'conduction');
    assert.ok(band.bottom < s.EF && s.EF < band.top, `T = ${T}: E_F ${s.EF} in [${band.bottom}, ${band.top}]`);
    assert.ok(band.fill > 0.4 && band.fill < 0.6, `about half full, ${band.fill}`);
  }
});

test('in an undoped filled band, E_F sits mid-gap and there are as many electrons as holes', () => {
  for (const Eg of [0.5, 1.1, 3, 5]) {
    for (const T of [0, 150, T_ROOM, T_MAX]) {
      const s = bulkStatistics({ material: 'filled', Eg, T });
      close(s.EF, (s.Ec + s.Ev) / 2, 1e-9, `Eg ${Eg}, T ${T}: mid-gap`);
      close(s.Ec - s.Ev, Eg, 1e-12, 'the gap is E_g');
      if (s.n > 0) close(s.n / s.p, 1, 1e-6, 'n = p');
      close(s.ni, Math.sqrt(s.n * s.p), 1e-30);
    }
  }
});

test('at T = 0 a filled band is completely full and the band above completely empty', () => {
  const s = bulkStatistics({ material: 'filled', Eg: 1.1, T: 0 });
  assert.equal(s.n, 0);
  assert.equal(s.p, 0);
  assert.deepEqual(s.bands.map((b) => b.fill), [1, 0]);
});

test('raising T raises the intrinsic carrier density', () => {
  const Ts = [50, 100, 200, T_ROOM, 500, T_MAX];
  const ni = Ts.map((T) => bulkStatistics({ material: 'filled', Eg: 1.1, T }).ni);
  for (let i = 1; i < ni.length; i++) assert.ok(ni[i] > ni[i - 1], `T ${Ts[i]}: ${ni[i]} > ${ni[i - 1]}`);
  assert.ok(ni[0] > 0);
});

test('a wider gap at fixed T gives fewer carriers', () => {
  const gaps = [EG_MIN, 0.5, 1.1, 2, 3, 4];
  const ni = gaps.map((Eg) => bulkStatistics({ material: 'filled', Eg, T: T_ROOM }).ni);
  for (let i = 1; i < ni.length; i++) assert.ok(ni[i] < ni[i - 1], `Eg ${gaps[i]}`);
  assert.ok(bulkStatistics({ material: 'filled', Eg: EG_MAX, T: T_ROOM }).ni < ni.at(-1));
});

test('the intrinsic density follows the Boltzmann law n_i ∝ e^(−E_g/2kT)', () => {
  const a = bulkStatistics({ material: 'filled', Eg: 1, T: T_ROOM });
  const b = bulkStatistics({ material: 'filled', Eg: 1.5, T: T_ROOM });
  close(Math.log(a.ni / b.ni), 0.5 / (2 * a.kT), 1e-3, 'ln ratio');
});

test('f(E) is ½ at E_F, a step at T = 0, and smears with temperature', () => {
  const cold = bulkStatistics({ material: 'metal', Eg: 1.1, T: 0 });
  assert.equal(cold.f(cold.EF), 0.5);
  assert.equal(cold.f(cold.EF - 0.01), 1);
  assert.equal(cold.f(cold.EF + 0.01), 0);
  const warm = bulkStatistics({ material: 'metal', Eg: 1.1, T: T_ROOM });
  const hot = bulkStatistics({ material: 'metal', Eg: 1.1, T: T_MAX });
  close(warm.f(warm.EF), 0.5, 1e-12);
  const at = (s, dE) => s.f(s.EF + dE);
  assert.ok(at(warm, 0.05) > 0 && at(warm, 0.05) < 0.5);
  assert.ok(at(hot, 0.05) > at(warm, 0.05), 'hotter is smeared wider above E_F');
  assert.ok(at(hot, -0.05) < at(warm, -0.05), 'and below');
});

test('a full band and an empty band never ripple; a band with carriers and headroom does', () => {
  assert.equal(rippleLevel({ fill: 1, empty: 0 }), 0, 'full');
  assert.equal(rippleLevel({ fill: 0, empty: 1 }), 0, 'empty');
  const cold = bulkStatistics({ material: 'filled', Eg: 1.1, T: 0 });
  assert.deepEqual(cold.bands.map((b) => rippleLevel(b)), [0, 0], 'a cold filled band: neither band ripples');
  const metal = bulkStatistics({ material: 'metal', Eg: 1.1, T: 0 });
  assert.equal(rippleLevel(metal.bands[1]), 1, 'the half-full metal band ripples fully');
  assert.equal(rippleLevel(metal.bands[0]), 0, 'and its full lower band does not');
  const warm = bulkStatistics({ material: 'filled', Eg: 1.1, T: T_ROOM });
  for (const b of warm.bands) assert.ok(rippleLevel(b) > 0, `a warm semiconductor's ${b.id} band ripples`);
  const insulator = bulkStatistics({ material: 'filled', Eg: 5, T: T_ROOM });
  assert.deepEqual(insulator.bands.map((b) => rippleLevel(b)), [0, 0], 'a room-temperature insulator: none');
});

test('carrier marks: none for no carriers, more for more, capped at the maximum, and the physics unchanged', () => {
  assert.equal(carrierMarks(0, 20), 0);
  assert.equal(carrierMarks(1e-40, 20), 0);
  assert.equal(carrierMarks(0.5, 20), 20);
  const si = bulkStatistics({ material: 'filled', Eg: 1.1, T: T_ROOM });
  const marks = carrierMarks(si.n, 20);
  assert.ok(marks > 0 && marks < 20, `silicon at room temperature shows a few textbook marks: ${marks}`);
  assert.ok(si.n < 1e-8, 'while its real density stays tiny');
  assert.equal(carrierMarks(si.p, 20), marks, 'each electron leaves a hole');
  const xs = [1e-18, 1e-12, 1e-6, 1e-3];
  const levels = xs.map(displayLevel);
  for (let i = 1; i < levels.length; i++) assert.ok(levels[i] > levels[i - 1]);
});

test('the gap is classed semiconductor below the insulator boundary and insulator above it', () => {
  assert.equal(gapClass(1.1), 'semiconductor');
  assert.equal(gapClass(EG_INSULATOR - 0.01), 'semiconductor');
  assert.equal(gapClass(EG_INSULATOR + 0.01), 'insulator');
  assert.equal(gapClass(5.5), 'insulator');
  // Judged against kT: at the boundary a room-temperature slab has no carriers worth drawing.
  assert.equal(carrierMarks(bulkStatistics({ material: 'filled', Eg: EG_INSULATOR + 0.2, T: T_ROOM }).n, 20), 0);
});

test('E_F sits in the gap for a warm filled band, where it marks 50% occupancy with no states there', () => {
  const s = bulkStatistics({ material: 'filled', Eg: 1.1, T: T_ROOM });
  assert.ok(s.Ev < s.EF && s.EF < s.Ec);
  close(s.f(s.EF), 0.5, 1e-12);
});
