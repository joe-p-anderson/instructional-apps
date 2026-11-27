import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, T_ROOM } from '../../../tools/semiconductors/engine.js';
import { frame } from '../../../tools/semiconductors/draw.js';
import { rowGeometry, rowScene, uniformRow } from '../../../tools/semiconductors/real-space-row.js';
import { lookOf } from '../../../tools/semiconductors/water-style.js';

// A row like Bulk's under its slab: the slab's x range and width, about 80 px of lattice.
const f = frame({ L: 54, R: 520, T: 8, B: 88 }, [0, 1], [0, 1]);
const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };
const look = lookOf(theme, 'water');
const SI = { material: 'filled', Eg: 1.1, T: T_ROOM };
const rowOf = (setup) => rowGeometry(rowScene(f, uniformRow(bulkStatistics(setup)), look));

test('an undoped slab shows a neutral host lattice across the row, with as many electrons as holes', () => {
  const g = rowOf(SI);
  assert.ok(g.counts.hosts >= 30, `a grid of host atoms: ${g.counts.hosts}`);
  assert.deepEqual([g.counts.donors, g.counts.acceptors], [0, 0]);
  assert.ok(g.counts.electrons > 0);
  assert.equal(g.counts.electrons, g.counts.holes);
  for (const s of g.sites) {
    assert.ok(s.x > f.rect.L && s.x < f.rect.R && s.y > f.rect.T && s.y < f.rect.B, 'sites inside the row');
  }
  assert.ok(Math.min(...g.sites.map((s) => s.x)) < f.X(0.1) && Math.max(...g.sites.map((s) => s.x)) > f.X(0.9),
    'the lattice spans the row');
});

test('donors substitute for host atoms, more with more doping, and the electrons keep pace', () => {
  const plain = rowOf(SI);
  let last = { donors: 0, electrons: plain.counts.electrons, holes: plain.counts.holes };
  for (const N of [1e-9, 1e-7, 1e-5]) {
    const g = rowOf({ ...SI, doping: 'n', N });
    assert.equal(g.sites.length, plain.sites.length, 'substitutions, not extra atoms');
    assert.equal(g.counts.acceptors, 0);
    assert.ok(g.counts.donors > last.donors, `N ${N}: donors ${g.counts.donors}`);
    assert.ok(g.counts.electrons > last.electrons, `N ${N}: electrons ${g.counts.electrons}`);
    assert.ok(g.counts.holes < last.holes, `N ${N}: holes ${g.counts.holes} shrink`);
    last = g.counts;
  }
  assert.ok(last.holes <= plain.counts.holes / 2, `heavily doped, the minority has visibly shrunk: ${last.holes}`);
});

test('acceptors are ⊖ substitutions, and p-type swaps the roles of electrons and holes', () => {
  const n = rowOf({ ...SI, doping: 'n', N: 1e-6 });
  const p = rowOf({ ...SI, doping: 'p', N: 1e-6 });
  assert.equal(p.counts.donors, 0);
  assert.equal(p.counts.acceptors, n.counts.donors);
  assert.ok(p.counts.holes > p.counts.electrons);
  assert.equal(p.counts.holes, n.counts.electrons);
  assert.equal(p.counts.electrons, n.counts.holes);
});

test('positions are given per x, so a row can follow densities that change along a shared x-axis', () => {
  const nSide = bulkStatistics({ ...SI, doping: 'n', N: 1e-6 });
  const pSide = bulkStatistics({ ...SI, doping: 'p', N: 1e-6 });
  const at = (x) => (x < 0.5 ? pSide : nSide);
  const g = rowGeometry(rowScene(f, (x) => ({ Nd: at(x).Nd, Na: at(x).Na, n: at(x).n, p: at(x).p }), look));
  const mid = f.X(0.5);
  const kinds = (side) => g.sites.filter((s) => (side === 'left' ? s.x < mid : s.x > mid)).map((s) => s.kind);
  assert.ok(kinds('left').includes('acceptor') && !kinds('left').includes('donor'));
  assert.ok(kinds('right').includes('donor') && !kinds('right').includes('acceptor'));
  const left = (marks) => marks.filter((m) => m.x < mid).length;
  assert.ok(left(g.holes) > g.holes.length - left(g.holes), 'holes mostly on the p side');
  assert.ok(left(g.electrons) < g.electrons.length - left(g.electrons), 'electrons mostly on the n side');
});

test('more doping only adds marks: the ones already drawn keep their places', () => {
  const light = rowOf({ ...SI, doping: 'n', N: 1e-9 });
  const heavy = rowOf({ ...SI, doping: 'n', N: 1e-5 });
  const key = (m) => `${m.x.toFixed(3)},${m.y.toFixed(3)}`;
  const heavyDonors = new Set(heavy.sites.filter((s) => s.kind === 'donor').map(key));
  for (const s of light.sites.filter((d) => d.kind === 'donor')) assert.ok(heavyDonors.has(key(s)));
  const heavyE = new Set(heavy.electrons.map(key));
  for (const e of light.electrons) assert.ok(heavyE.has(key(e)));
});
