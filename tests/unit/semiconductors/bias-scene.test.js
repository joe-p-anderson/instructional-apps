import { test } from 'node:test';
import assert from 'node:assert/strict';
import { junctionProfile, pnJunction } from '../../../tools/semiconductors/engine.js';
import { frame } from '../../../tools/semiconductors/draw.js';
import { JUNCTION_E_RANGE, junctionGeometry, junctionScene } from '../../../tools/semiconductors/junction-draw.js';
import { liquidSurface, markPositions } from '../../../tools/semiconductors/slab-draw.js';
import { lookOf, STYLE } from '../../../tools/semiconductors/water-style.js';

// The biased Junction band diagram (ticket 08) on a 640 × 360 canvas.
const f = frame({ L: 54, R: 590, T: 34, B: 330 }, [0, 1], JUNCTION_E_RANGE);
const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };
const at = (bias) => junctionProfile({ ...pnJunction(), bias });
const water = lookOf(theme, 'water');
const sceneAt = (bias, look = water) => junctionScene(f, at(bias), look);
const geomAt = (bias, view = 'water') => junctionGeometry(sceneAt(bias, lookOf(theme, view)));
const band = (scene, id) => scene.slab.bands.find((b) => b.id === id);

test('a water-level tick at each contact, qV apart; the water table runs across only at zero bias', () => {
  for (const bias of [-1.5, 0.7]) {
    const g = geomAt(bias);
    const J = at(bias);
    const [left, right] = g.contacts;
    assert.equal(left.x0, f.rect.L);
    assert.equal(right.x1, f.rect.R);
    assert.ok(Math.abs(left.y - f.Y(J.contacts[0].EF)) < 1e-9 && Math.abs(right.y - f.Y(J.contacts[1].EF)) < 1e-9);
    assert.ok(Math.abs((right.y - left.y) - (f.Y(0) - f.Y(J.qV))) < 1e-9, `qV apart at ${bias}`);
    assert.equal(g.waterTable, false, 'no level drawn inside the device under bias');
  }
  const g0 = geomAt(0);
  assert.equal(g0.waterTable, true);
  assert.equal(g0.contacts[0].y, g0.contacts[1].y);
});

test('the flow arrows: the climber swells in forward bias, the roller stays fixed, and in reverse only a thin roller remains', () => {
  const eq = geomAt(0).flows;
  assert.equal(eq.climber.width, eq.roller.width);
  let last = eq.climber.width;
  for (const bias of [0.2, 0.5, 0.9]) {
    const { climber, roller } = geomAt(bias).flows;
    assert.ok(climber.width > last, `swells at ${bias}`);
    assert.equal(roller.width, eq.roller.width, `roller fixed at ${bias}`);
    last = climber.width;
  }
  assert.ok(last >= 3 * eq.climber.width, `a big swell: ${last} vs ${eq.climber.width}`);
  assert.ok(last <= STYLE.junction.flow.max);
  for (const bias of [-0.5, -1, -2]) {
    const { climber, roller } = geomAt(bias).flows;
    assert.equal(climber.width, 0, `no climbers at ${bias}`);
    assert.equal(roller.width, eq.roller.width, `the same thin roller at ${bias}`);
  }
  assert.ok(eq.roller.width <= 6, 'thin');
});

test('recombination: in forward bias, drops and photons past each depletion edge, fading with distance; none otherwise', () => {
  for (const bias of [0, -1]) {
    const r = geomAt(bias).recombination;
    assert.deepEqual([r.drops.length, r.photons.length], [0, 0], `none at ${bias}`);
    assert.equal(r.label, null);
  }
  const g = geomAt(0.7);
  const { drops, photons, label } = g.recombination;
  const [a, b] = g.edges;
  const nSide = drops.filter((d) => d.x < a); const pSide = drops.filter((d) => d.x > b);
  assert.ok(nSide.length >= 3 && pSide.length >= 3, 'a zone on each side');
  assert.equal(drops.filter((d) => d.x >= a && d.x <= b).length, 0, 'none inside the depletion region');
  const byDistance = (list, edge) => [...list].sort((u, v) => Math.abs(u.x - edge) - Math.abs(v.x - edge));
  for (const [list, edge] of [[nSide, a], [pSide, b]]) {
    const s = byDistance(list, edge).map((d) => d.strength);
    for (let i = 1; i < s.length; i++) assert.ok(s[i] <= s[i - 1] + 1e-12, 'fading with distance');
    assert.ok(s[0] > 0.5 && s.at(-1) < s[0] / 2);
  }
  // Each drop falls from the conduction band edge into the valence band's missing layer.
  for (const d of drops) assert.ok(d.top < d.bottom, 'top above bottom');
  assert.ok(photons.length > 0 && photons.length <= drops.length);
  assert.match(label.text, /hν ≈ E/);
  // Stronger further forward.
  const strong = geomAt(0.9).recombination.drops;
  assert.ok(Math.max(...strong.map((d) => d.strength)) >= Math.max(...drops.map((d) => d.strength)));
});

test('travelling ripples: forward, the electron film runs n → p and the hole layer p → n; reverse, only the p-side minority film drains downhill', () => {
  const F = sceneAt(0.7);
  const c = band(F, 'conduction'); const v = band(F, 'valence');
  const [a, b] = F.edges;
  for (const x of [f.rect.L + 5, F.junction, b - 2]) assert.ok(c.driftAt(x) > 0, `electrons → at ${x}`);
  for (const x of [a + 2, F.junction, f.rect.R - 5]) assert.ok(v.driftAt(x) < 0, `holes ← at ${x}`);
  const R = sceneAt(-1.5);
  const rc = band(R, 'conduction'); const rv = band(R, 'valence');
  assert.ok(rc.driftAt(R.edges[1] + 20) < 0, 'p-side minority electrons drain ← downhill');
  assert.equal(rc.driftAt(f.rect.L + 5), 0, 'the n-side film is still');
  assert.equal(rv.driftAt(f.rect.R - 5), 0, 'the p-side missing layer is still');
  assert.equal(band(sceneAt(0), 'conduction').driftAt, null, 'no drift at zero bias: only the standing shimmer');
  // The forward film's surface moves rightward: a crest at x at t sits further right a moment later.
  const surf = (t) => liquidSurface(c, water, { t, motion: true });
  const x0 = f.rect.L + 60;
  const crest = (t) => {
    let best = x0; const s = surf(t);
    for (let x = x0; x < x0 + 40; x += 0.25) if (s(x) < s(best)) best = x; // y down: a crest is the smallest y
    return best;
  };
  const dx = crest(0.05) - crest(0);
  assert.ok(dx > 0 && dx < 10, `moves → : ${dx}`);
});

test('Textbook marks drift with the carriers under bias and stay put at zero bias', () => {
  const book = lookOf(theme, 'textbook');
  const F = junctionScene(f, at(0.7), book);
  const a = markPositions(F.slab, book, { t: 0 }); const b2 = markPositions(F.slab, book, { t: 0.1 });
  assert.notDeepEqual(b2.electrons, a.electrons);
  // The dots move rightward on the n side (each within its own cell, so a few wrap round).
  const moved = a.electrons.map((p, i) => b2.electrons[i].x - p.x);
  assert.ok(moved.filter((d) => d > 0).length > moved.filter((d) => d < 0).length);
  const E = junctionScene(f, at(0), book);
  assert.deepEqual(markPositions(E.slab, book, { t: 0.3 }), markPositions(E.slab, book, { t: 0 }));
  assert.deepEqual(markPositions(F.slab, book, { t: 0.3, motion: false }), a);
});

test('display exaggeration changes the drawn thickness only, never the physics', () => {
  const J = at(0.7);
  const before = [0.1, 0.5, 0.9].map((x) => [J.n(x), J.p(x), J.recombination(x)]);
  const thick = lookOf(theme, 'water'); thick.film = { ...thick.film, maxPx: 2 * thick.film.maxPx };
  const thin = junctionGeometry(junctionScene(f, J, water));
  const fat = junctionGeometry(junctionScene(f, J, thick));
  const depth = (g) => g.slab.bands.find((b) => b.id === 'conduction').profile.at(-1).depth; // the p side's injected film
  assert.ok(depth(fat) > depth(thin));
  assert.deepEqual([0.1, 0.5, 0.9].map((x) => [J.n(x), J.p(x), J.recombination(x)]), before);
});

test('Water and Textbook share the geometry under bias', () => {
  for (const bias of [-1.5, 0.7]) assert.deepEqual(geomAt(bias, 'textbook'), geomAt(bias, 'water'));
});
