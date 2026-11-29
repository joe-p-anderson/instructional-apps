import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAND_WIDTH, bulkStatistics, DOPANT_DEPTH, EG_MAX, N_MAX, N_MIN, T_ROOM } from '../../../tools/semiconductors/engine.js';
import { frame } from '../../../tools/semiconductors/draw.js';
import { geometryOf, slabScene } from '../../../tools/semiconductors/slab-draw.js';
import { lookOf } from '../../../tools/semiconductors/water-style.js';

const SI = { material: 'filled', Eg: 1.1, T: T_ROOM };
const intrinsic = bulkStatistics(SI);
const LEVELS = [N_MIN, 1e-9, 1e-8, 1e-7, 1e-6, 1e-5, N_MAX];
const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), Math.abs(b));

test('n-type doping moves E_F up toward E_c, monotonically with concentration', () => {
  let last = intrinsic.EF;
  for (const N of LEVELS) {
    const s = bulkStatistics({ ...SI, doping: 'n', N });
    assert.ok(s.EF > last, `N ${N}: E_F ${s.EF} above ${last}`);
    assert.ok(s.EF < s.Ec, 'still in the gap');
    last = s.EF;
  }
});

test('p-type doping moves E_F down toward E_v, monotonically with concentration', () => {
  let last = intrinsic.EF;
  for (const N of LEVELS) {
    const s = bulkStatistics({ ...SI, doping: 'p', N });
    assert.ok(s.EF < last, `N ${N}: E_F ${s.EF} below ${last}`);
    assert.ok(s.EF > s.Ev, 'still in the gap');
    last = s.EF;
  }
});

test('np = n_i² across doping levels, so the minority carriers shrink as the majority grows', () => {
  const ni2 = intrinsic.n * intrinsic.p;
  for (const doping of ['n', 'p']) {
    let minority = intrinsic.n;
    for (const N of LEVELS) {
      const s = bulkStatistics({ ...SI, doping, N });
      // np = n_i² is the non-degenerate (Boltzmann) law; heavy doping strays from it by under 1%.
      assert.ok(rel(s.n * s.p, ni2) < 1e-2, `${doping} ${N}: np ${s.n * s.p} vs n_i² ${ni2}`);
      assert.ok(rel(s.ni, intrinsic.ni) < 1e-6, 'n_i does not depend on doping');
      const [maj, min] = doping === 'n' ? [s.n, s.p] : [s.p, s.n];
      assert.ok(maj > intrinsic.n && min < minority, `${doping} ${N}: majority ${maj}, minority ${min}`);
      minority = min;
    }
  }
  // Heavily doped, the majority density is the doping and the minority is n_i² / N.
  const heavy = bulkStatistics({ ...SI, doping: 'n', N: 1e-5 });
  assert.ok(rel(heavy.n, 1e-5) < 1e-6);
  assert.ok(rel(heavy.p, ni2 / 1e-5) < 1e-2);
});

test('every dopant is ionized: the ionized dopant density equals the doping', () => {
  for (const N of LEVELS) {
    const n = bulkStatistics({ ...SI, doping: 'n', N });
    assert.equal(n.Nd, N);
    assert.equal(n.Na, 0);
    const p = bulkStatistics({ ...SI, doping: 'p', N });
    assert.equal(p.Na, N);
    assert.equal(p.Nd, 0);
  }
  assert.deepEqual([intrinsic.Nd, intrinsic.Na], [0, 0]);
});

test('the net charge is 0 for every doping', () => {
  for (const doping of ['none', 'n', 'p']) {
    for (const N of LEVELS) {
      const s = bulkStatistics({ ...SI, doping, N });
      const scale = Math.max(s.n, s.p, s.Nd, s.Na);
      assert.ok(Math.abs(s.p + s.Nd - s.n - s.Na) <= 1e-9 * scale, `${doping} ${N}: charge balance`);
      assert.equal(s.netCharge, 0, `${doping} ${N}: the published net charge`);
    }
  }
});

test('dopant levels sit in the gap, donors just below E_c and acceptors just above E_v', () => {
  const n = bulkStatistics({ ...SI, doping: 'n', N: 1e-7 });
  assert.equal(n.dopantLevel, n.Ec - DOPANT_DEPTH);
  const p = bulkStatistics({ ...SI, doping: 'p', N: 1e-7 });
  assert.equal(p.dopantLevel, p.Ev + DOPANT_DEPTH);
  assert.ok(DOPANT_DEPTH > 0 && DOPANT_DEPTH < 0.1 * (n.Ec - n.Ev));
  assert.equal(intrinsic.dopantLevel, null);
});

test('doping is modelled at room temperature only, and only in a filled band', () => {
  const cold = bulkStatistics({ ...SI, T: 0, doping: 'n', N: 1e-6 });
  assert.equal(cold.T, T_ROOM);
  assert.ok(rel(cold.n, 1e-6) < 1e-6);
  const metal = bulkStatistics({ material: 'metal', Eg: 1.1, T: T_ROOM, doping: 'n', N: 1e-6 });
  assert.equal(metal.doping, 'none');
  assert.deepEqual([metal.Nd, metal.Na, metal.dopantLevel, metal.netCharge], [0, 0, null, 0]);
  // Out-of-range concentrations are clamped; an unknown type is no doping.
  assert.equal(bulkStatistics({ ...SI, doping: 'n', N: 1 }).Nd, N_MAX);
  assert.equal(bulkStatistics({ ...SI, doping: 'n', N: 0 }).Nd, N_MIN);
  assert.equal(bulkStatistics({ ...SI, doping: 'x', N: 1e-6 }).doping, 'none');
});

// ── Drawn (slab-draw.js) ──

const E_HALF = EG_MAX / 2 + BAND_WIDTH + 0.3;
const slab = frame({ L: 54, R: 400, T: 34, B: 366 }, [0, 1], [-E_HALF, E_HALF]); // a band is ~70 px
const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };
function liquid(setup) {
  const g = geometryOf(slabScene(slab, bulkStatistics(setup), lookOf(theme, 'water')));
  const c = g.bands.find((b) => b.id === 'conduction'); const v = g.bands.find((b) => b.id === 'valence');
  return { film: c.bottom - c.surface, missing: v.surface - v.top };
}

test('doped, the majority liquid reads clearly fuller than intrinsic and the minority visibly thins', () => {
  const plain = liquid(SI);
  const light = liquid({ ...SI, doping: 'n', N: 1e-8 });
  const heavy = liquid({ ...SI, doping: 'n', N: N_MAX });
  assert.ok(light.film > plain.film + 2 && light.missing < plain.missing - 2, `light ${JSON.stringify(light)}`);
  assert.ok(heavy.film >= 1.5 * plain.film, `heavy film ${heavy.film} vs intrinsic ${plain.film}`);
  assert.ok(heavy.missing <= plain.missing / 3 && heavy.missing > 0, `heavy minority ${heavy.missing}`);
  const p = liquid({ ...SI, doping: 'p', N: N_MAX });
  assert.ok(Math.abs(p.missing - heavy.film) < 1e-9 && Math.abs(p.film - heavy.missing) < 1e-9, 'p mirrors n');
});
