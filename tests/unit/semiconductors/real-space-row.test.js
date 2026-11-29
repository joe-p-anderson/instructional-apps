import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bulkStatistics, junctionProfile, T_ROOM } from '../../../tools/semiconductors/engine.js';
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
// The wash strip over canvas x px, and its level for one carrier.
const stripAt = (g, x) => g.wash.find((s) => s.L <= f.X(x) && s.R >= f.X(x));
const near = (v, w, tol, msg) => assert.ok(Math.abs(v - w) <= tol, `${msg}: ${v} vs ${w}`);
const mid = (g, carrier) => stripAt(g, 0.5)[carrier];

test('an undoped slab shows a neutral host lattice across the row, and an electron wash as strong as the hole wash', () => {
  const g = rowOf(SI);
  assert.ok(g.counts.hosts >= 30, `a grid of host atoms: ${g.counts.hosts}`);
  assert.deepEqual([g.counts.donors, g.counts.acceptors], [0, 0]);
  assert.ok(mid(g, 'electron') > 0);
  assert.equal(mid(g, 'electron'), mid(g, 'hole'));
  for (const s of g.sites) {
    assert.ok(s.x > f.rect.L && s.x < f.rect.R && s.y > f.rect.T && s.y < f.rect.B, 'sites inside the row');
  }
  assert.ok(Math.min(...g.sites.map((s) => s.x)) < f.X(0.1) && Math.max(...g.sites.map((s) => s.x)) > f.X(0.9),
    'the lattice spans the row');
});

test('the row draws no carrier marks: the carriers are a continuous wash covering the whole row', () => {
  const g = rowOf({ ...SI, doping: 'n', N: 1e-5 });
  assert.equal(g.electrons, undefined);
  assert.equal(g.holes, undefined);
  assert.deepEqual(Object.keys(g.counts).sort(), ['acceptors', 'donors', 'hosts']);
  assert.equal(g.wash[0].L, f.rect.L);
  assert.equal(g.wash.at(-1).R, f.rect.R);
  for (let i = 1; i < g.wash.length; i++) assert.equal(g.wash[i].L, g.wash[i - 1].R, 'no gaps');
  for (const s of g.wash) assert.ok(s.electron >= 0 && s.electron <= 1 && s.hole >= 0 && s.hole <= 1);
});

test('donors substitute for host atoms, more with more doping, and the electron wash deepens as the hole wash fades', () => {
  const plain = rowOf(SI);
  let last = { donors: 0, electron: mid(plain, 'electron'), hole: mid(plain, 'hole') };
  for (const N of [1e-9, 1e-7, 1e-5]) {
    const g = rowOf({ ...SI, doping: 'n', N });
    assert.equal(g.sites.length, plain.sites.length, 'substitutions, not extra atoms');
    assert.equal(g.counts.acceptors, 0);
    assert.ok(g.counts.donors > last.donors, `N ${N}: donors ${g.counts.donors}`);
    assert.ok(mid(g, 'electron') > last.electron, `N ${N}: electron wash ${mid(g, 'electron')}`);
    assert.ok(mid(g, 'hole') < last.hole, `N ${N}: hole wash ${mid(g, 'hole')} fades`);
    last = { donors: g.counts.donors, electron: mid(g, 'electron'), hole: mid(g, 'hole') };
  }
  assert.ok(last.hole <= mid(plain, 'hole') / 3, `heavily doped, the minority wash is faint: ${last.hole}`);
  assert.ok(last.electron > 2 * mid(plain, 'electron'),`and the majority wash is strong: ${last.electron}`);
});

test('acceptors are ⊖ substitutions, and p-type swaps the roles of the electron and hole washes', () => {
  const n = rowOf({ ...SI, doping: 'n', N: 1e-6 });
  const p = rowOf({ ...SI, doping: 'p', N: 1e-6 });
  assert.equal(p.counts.donors, 0);
  assert.equal(p.counts.acceptors, n.counts.donors);
  assert.ok(mid(p, 'hole') > mid(p, 'electron'));
  assert.equal(mid(p, 'hole'), mid(n, 'electron'));
  assert.equal(mid(p, 'electron'), mid(n, 'hole'));
});

test('the wash is per x: where the carriers are swept out, ions stand with no wash behind them', () => {
  // The Junction's sample: n | depleted | p, with the honest smooth densities all along.
  const J = junctionProfile();
  const [a, b] = J.depletion.edges;
  const g = rowGeometry(rowScene(f, J.sample, look));
  assert.ok(stripAt(g, 0.1).electron > stripAt(g, 0.1).hole, 'electrons on the n side');
  assert.ok(stripAt(g, 0.9).hole > stripAt(g, 0.9).electron, 'holes on the p side');
  // Deep in the depletion region (its middle half) there is no wash worth seeing (under ~1%
  // opacity)...
  const q = (b - a) / 4;
  for (const s of g.wash.filter((s) => s.L >= f.X(a + q) && s.R <= f.X(b - q))) {
    assert.ok(s.electron < 0.03 && s.hole < 0.03, `no wash at ${s.L}: ${s.electron} / ${s.hole}`);
  }
  // ...and the majority wash fades smoothly into it from each edge, rather than stopping there.
  const inner = g.wash.filter((s) => s.L >= f.X(a) && s.R <= f.X(J.junctions[0].at));
  for (let i = 1; i < inner.length; i++) assert.ok(inner[i].electron <= inner[i - 1].electron + 1e-9, `fades at ${inner[i].L}`);
  // The edge is where the majority is half the doping, so the wash reaches full strength a few
  // Debye lengths out from it (a soft shoulder), and is already over half strength just outside.
  near(stripAt(g, a - 0.1).electron, stripAt(g, 0.1).electron, 0.02, 'full strength a few Debye lengths outside the edge');
  assert.ok(stripAt(g, a - 0.01).electron > 0.5 * stripAt(g, 0.1).electron, 'over half strength just outside');
  assert.ok(stripAt(g, a + 0.01).electron > 0.25 * stripAt(g, 0.1).electron, 'still there just inside');
  const inside = g.sites.filter((s) => s.x > f.X(a + 0.02) && s.x < f.X(b - 0.02)).map((s) => s.kind);
  assert.ok(inside.includes('acceptor') && inside.includes('donor'), 'the depleted ions are still drawn');
});

test('more doping only adds ions: the ones already drawn keep their places', () => {
  const light = rowOf({ ...SI, doping: 'n', N: 1e-9 });
  const heavy = rowOf({ ...SI, doping: 'n', N: 1e-5 });
  const key = (m) => `${m.x.toFixed(3)},${m.y.toFixed(3)}`;
  const heavyDonors = new Set(heavy.sites.filter((s) => s.kind === 'donor').map(key));
  for (const s of light.sites.filter((d) => d.kind === 'donor')) assert.ok(heavyDonors.has(key(s)));
});
