import { test } from 'node:test';
import assert from 'node:assert/strict';
import { junctionProfile } from '../../../tools/semiconductors/engine.js';
import { frame } from '../../../tools/semiconductors/draw.js';
import { JUNCTION_E_RANGE, junctionGeometry, junctionScene } from '../../../tools/semiconductors/junction-draw.js';
import { liquidSurface } from '../../../tools/semiconductors/slab-draw.js';
import { lookOf } from '../../../tools/semiconductors/water-style.js';

// The Junction band diagram on a 640 × 360 canvas: x across the device, the fixed energy range.
const J = junctionProfile();
const f = frame({ L: 54, R: 590, T: 34, B: 330 }, [0, 1], JUNCTION_E_RANGE);
const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };
const geom = (view = 'water') => junctionGeometry(junctionScene(f, J, lookOf(theme, view)));

const bandOf = (g, id) => g.slab.bands.find((b) => b.id === id);
// A band's drawn film (or missing layer) depth across the device, in canvas px.
const depths = (g, id) => bandOf(g, id).profile;

test('one connected film: the electron film thins up the hill and carries on over the p side as the minority film', () => {
  const g = geom();
  const c = bandOf(g, 'conduction');
  assert.equal(c.mode, 'film');
  const film = depths(g, 'conduction');
  assert.equal(film[0].x, f.rect.L);
  assert.equal(film.at(-1).x, f.rect.R);
  for (let i = 1; i < film.length; i++) {
    assert.ok(film[i].depth <= film[i - 1].depth + 1e-9, `falls monotonically up the hill at ${film[i].x}`);
    assert.ok(film[i - 1].depth - film[i].depth < 1.5, `no step at ${film[i].x}: ${film[i - 1].depth} → ${film[i].depth}`);
  }
  const at = (x) => film.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).depth;
  assert.ok(at(g.junction) > 0, 'still a film in the middle of the depletion region');
  assert.ok(at(f.rect.R) > 0, 'and a thin minority film on the p side');
  assert.ok(at(f.rect.L) > 3 * at(f.rect.R), 'the majority film is much deeper');
  // Across each depletion edge the film carries on without a seam.
  for (const e of g.edges) assert.ok(Math.abs(at(e - 3) - at(e + 3)) < 1, `continuous at ${e}`);
});

test('the missing layer (holes) mirrors it: thinning down the hill onto the n side as the minority layer', () => {
  const g = geom();
  assert.equal(bandOf(g, 'valence').mode, 'holes');
  const layer = depths(g, 'valence');
  for (let i = 1; i < layer.length; i++) {
    assert.ok(layer[i].depth >= layer[i - 1].depth - 1e-9, `grows toward the p side at ${layer[i].x}`);
    assert.ok(layer[i].depth - layer[i - 1].depth < 1.5, `no step at ${layer[i].x}`);
  }
  assert.ok(layer[0].depth > 0, 'a minority missing layer on the n side');
  // Symmetric doping: the hole layer at R matches the electron film at L.
  assert.ok(Math.abs(layer.at(-1).depth - depths(g, 'conduction')[0].depth) < 1e-9);
});

test('the shimmer stays standing and its amplitude follows the local film depth', () => {
  const look = lookOf(theme, 'water');
  const scene = junctionScene(f, J, look);
  const band = scene.slab.bands.find((b) => b.id === 'conduction');
  const film = depths(junctionGeometry(scene), 'conduction');
  let moved = 0;
  for (const t of [0.13, 0.41, 0.9]) {
    const now = liquidSurface(band, look, { t, motion: true });
    const back = liquidSurface(band, look, { t: -t, motion: true });
    for (const { x, depth } of film) {
      assert.equal(now(x).toFixed(9), back(x).toFixed(9), 'no net direction');
      const dy = Math.abs(now(x) - band.base(x));
      assert.ok(dy <= look.ripple.filmShare * depth + 1e-9, `within its local film at ${x}`);
      moved = Math.max(moved, dy);
    }
  }
  assert.ok(moved > 0.1, 'it does shimmer');
});

test('the pieces sit on one x-axis with the depletion edges where the ion charge puts them', () => {
  const g = geom();
  assert.equal(g.slab.slab.L, f.rect.L);
  assert.equal(g.slab.slab.R, f.rect.R);
  assert.ok(Math.abs(g.edges[0] - f.X(J.depletion.edges[0])) < 1e-9);
  assert.ok(Math.abs(g.edges[1] - f.X(J.depletion.edges[1])) < 1e-9);
  // The bands bend continuously: E_c on the p side is V_bi higher (drawn higher: smaller y).
  const c = bandOf(g, 'conduction');
  assert.ok(c.bottomRight < c.bottom);
  assert.ok(Math.abs(g.EF - f.Y(J.EF)) < 1e-9, 'the water table is flat');
});

test('Textbook marks follow the same smooth densities: the dots thin out up the hill rather than stop at the edge', () => {
  const g = geom('textbook');
  const dots = bandOf(g, 'conduction').electronX;
  const circles = bandOf(g, 'valence').holeX;
  const count = (xs, a, b) => xs.filter((x) => x >= a && x < b).length;
  const [a, b] = g.edges;
  const density = (xs, from, to) => count(xs, from, to) / (to - from);
  // Per px, densest on the n side, thinner over the hill, thinnest on the p side.
  const nSide = density(dots, f.rect.L, a); const hill = density(dots, a, b); const pSide = density(dots, b, f.rect.R);
  assert.ok(count(dots, a, g.junction) > 0, 'dots continue past the edge, up the hill');
  assert.ok(nSide > hill && hill > pSide && pSide > 0, `thinning: ${nSide} > ${hill} > ${pSide}`);
  assert.ok(count(circles, g.junction, b) > 0, 'circles continue past the p-side edge');
  assert.ok(count(circles, f.rect.L, a) / (a - f.rect.L) < count(circles, b, f.rect.R) / (f.rect.R - b));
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
