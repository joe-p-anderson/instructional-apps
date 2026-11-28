import { test } from 'node:test';
import assert from 'node:assert/strict';
import { junctionProfile } from '../../../tools/semiconductors/engine.js';
import { frame } from '../../../tools/semiconductors/draw.js';
import { JUNCTION_E_RANGE, junctionGeometry, junctionScene } from '../../../tools/semiconductors/junction-draw.js';
import { lookOf } from '../../../tools/semiconductors/water-style.js';

// The Junction band diagram on a 640 × 360 canvas: x across the device, the fixed energy range.
const J = junctionProfile();
const f = frame({ L: 54, R: 590, T: 34, B: 330 }, [0, 1], JUNCTION_E_RANGE);
const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };
const geom = (view = 'water') => junctionGeometry(junctionScene(f, J, lookOf(theme, view)));

test('the band diagram is drawn in pieces: a film on the n side, missing liquid on the p side, and a middle dry above and full below', () => {
  const g = geom();
  assert.deepEqual(g.segments.map((s) => s.kind), ['neutral', 'depleted', 'neutral']);
  const band = (s, id) => s.bands.find((b) => b.id === id);
  const [nSide, middle, pSide] = g.segments;
  assert.equal(band(nSide, 'conduction').mode, 'film', 'the n side holds an electron puddle');
  assert.ok(band(nSide, 'conduction').depth > 0);
  assert.equal(band(pSide, 'valence').mode, 'holes', 'missing liquid on the p side');
  assert.ok(band(pSide, 'valence').depth > 0);
  assert.equal(band(middle, 'conduction').mode, 'empty', 'no conduction liquid in the depletion region');
  assert.equal(band(middle, 'valence').mode, 'full', 'no missing layer in the depletion region');
  assert.deepEqual(middle.ripples, [0, 0], 'so nothing ripples there');
});

test('the pieces sit on one x-axis, cut at the depletion edges, which the guides mark', () => {
  const g = geom();
  assert.equal(g.segments[0].slab.L, f.rect.L);
  assert.equal(g.segments.at(-1).slab.R, f.rect.R);
  assert.equal(g.segments[1].slab.L, g.edges[0]);
  assert.equal(g.segments[1].slab.R, g.edges[1]);
  assert.ok(Math.abs(g.edges[0] - f.X(J.depletion.edges[0])) < 1e-9);
  assert.ok(Math.abs(g.edges[1] - f.X(J.depletion.edges[1])) < 1e-9);
  // The bands bend continuously: E_c on the p side is V_bi higher (drawn higher: smaller y).
  assert.ok(g.segments.at(-1).Ec < g.segments[0].Ec);
  assert.ok(Math.abs(g.EF - f.Y(J.EF)) < 1e-9, 'the water table is flat');
});

test('two opposing flow arrows of equal width cross the junction at equilibrium', () => {
  const { climber, roller } = geom().flows;
  assert.equal(climber.dir, 1, 'climbers go n → p');
  assert.equal(roller.dir, -1, 'rollers go p → n');
  assert.ok(climber.width > 0);
  assert.equal(climber.width, roller.width);
  const at = f.X(0.5);
  for (const a of [climber, roller]) {
    assert.ok(a.x0 < at && at < a.x1, 'each spans the junction');
    assert.ok(a.y < f.Y(J.Ec(1)), 'above the hill top, in the conduction band');
  }
  assert.notEqual(climber.y, roller.y);
});

test('Water and Textbook share the geometry', () => {
  assert.deepEqual(geom('textbook'), geom('water'));
});
