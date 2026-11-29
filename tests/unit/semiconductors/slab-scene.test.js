import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BAND_WIDTH, bulkStatistics, EG_MAX, T_MAX, T_ROOM, tiltSlab } from '../../../tools/semiconductors/engine.js';
import { frame } from '../../../tools/semiconductors/draw.js';
import { currentIndicators, geometryOf, liquidSurface, markPositions, slabScene } from '../../../tools/semiconductors/slab-draw.js';
import { lookOf } from '../../../tools/semiconductors/water-style.js';

// A slab frame like Bulk's on a 640 × 400 canvas: the fixed energy range, so a band is ~70 px tall.
const E_HALF = EG_MAX / 2 + BAND_WIDTH + 0.3;
const f = frame({ L: 54, R: 400, T: 34, B: 366 }, [0, 1], [-E_HALF, E_HALF]);
const bandPx = f.Y(0) - f.Y(BAND_WIDTH);
const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };

const sceneOf = (setup, view = 'water') => slabScene(f, bulkStatistics(setup), lookOf(theme, view));
// The liquid in each band: depth above the band's bottom, and the missing liquid under its top (px).
function liquid(setup, view) {
  const g = geometryOf(sceneOf(setup, view));
  const by = (id) => g.bands.find((b) => b.id === id);
  const c = by('conduction'); const v = by('valence');
  return { film: c.bottom - c.surface, gap: v.surface - v.top, g };
}

const SI = { material: 'filled', Eg: 1.1, T: T_ROOM };

test('a room-temperature semiconductor shows a thin but visible electron film above E_c and a thin gap below E_v', () => {
  const { film, gap } = liquid(SI);
  assert.ok(film >= 2, `film visible: ${film} px`);
  assert.ok(film <= 0.25 * bandPx, `film thin: ${film} px of ${bandPx}`);
  assert.ok(gap >= 2, `missing liquid visible: ${gap} px`);
  assert.ok(gap <= 0.25 * bandPx, `missing liquid thin: ${gap} px`);
  assert.ok(Math.abs(film - gap) < 1e-9, 'n = p, so the film and the gap match');
  assert.ok(bulkStatistics(SI).n < 1e-8, 'while the real density stays tiny');
});

test('at T = 0 and in a room-temperature insulator there is no film and no missing liquid', () => {
  for (const setup of [{ ...SI, T: 0 }, { material: 'filled', Eg: 5, T: T_ROOM }]) {
    const { film, gap } = liquid(setup);
    assert.equal(film, 0, `${JSON.stringify(setup)}: film`);
    assert.equal(gap, 0, `${JSON.stringify(setup)}: gap`);
  }
});

test('heating deepens the film and the missing liquid; a wider gap thins them', () => {
  const warm = liquid(SI); const hot = liquid({ ...SI, T: T_MAX }); const wide = liquid({ ...SI, Eg: 1.8 });
  assert.ok(hot.film > warm.film + 2, `hot ${hot.film} > warm ${warm.film}`);
  assert.ok(hot.gap > warm.gap + 2);
  assert.ok(wide.film < warm.film && wide.film >= 0);
  assert.ok(hot.film < bandPx / 2, 'still a film, not a half-full band');
});

test('a metal\'s partly filled band is drawn at its honest level', () => {
  const s = bulkStatistics({ material: 'metal', Eg: 1.1, T: T_ROOM });
  const v = geometryOf(slabScene(f, s, lookOf(theme, 'water'))).bands.find((b) => b.id === 'conduction');
  const honest = f.Y(s.bands[1].bottom + s.bands[1].fill * BAND_WIDTH);
  assert.ok(Math.abs(v.surface - honest) < 1e-9, `${v.surface} vs ${honest}`);
});

test('the water and textbook views share the liquid geometry', () => {
  for (const setup of [SI, { ...SI, T: T_MAX }, { material: 'metal', Eg: 1.1, T: 0 }]) {
    assert.deepEqual(liquid(setup, 'textbook').g, liquid(setup, 'water').g);
  }
});

// ── The surface over time ──

const xs = [60, 97, 141, 203, 260, 333, 391];
const surfaceAt = (band, look, opts) => { const s = liquidSurface(band, look, opts); return xs.map((x) => s(x)); };
const bandOf = (scene, id) => scene.bands.find((b) => b.id === id);

test('full and empty bands are perfectly flat and still', () => {
  const look = lookOf(theme, 'water');
  const cold = sceneOf({ ...SI, T: 0 });
  for (const id of ['valence', 'conduction']) {
    const band = bandOf(cold, id);
    for (const t of [0, 0.3, 1.7]) {
      const ys = surfaceAt(band, look, { t, motion: true });
      for (const y of ys) assert.equal(y, band.base(xs[0]), `${id} at t = ${t}`);
    }
  }
});

test('at equilibrium a band with carriers and headroom shimmers faintly, standing rather than travelling', () => {
  const look = lookOf(theme, 'water');
  const band = bandOf(sceneOf({ material: 'metal', Eg: 1.1, T: T_ROOM }), 'conduction');
  const flat = band.base(xs[0]);
  let moved = 0;
  for (const t of [0.13, 0.41, 0.9, 2.2]) {
    const now = surfaceAt(band, look, { t, motion: true });
    // No net direction: a standing wave is the same run forwards or backwards in time.
    assert.deepEqual(now.map((y) => y.toFixed(9)), surfaceAt(band, look, { t: -t, motion: true }).map((y) => y.toFixed(9)));
    for (const y of now) {
      assert.ok(Math.abs(y - flat) <= 1.5, `faint: ${y - flat} px`);
      moved = Math.max(moved, Math.abs(y - flat));
    }
  }
  assert.ok(moved > 0.1, 'but it does shimmer');
});

test('a drift turns on a travelling ripple, only where a band has carriers and headroom', () => {
  const look = lookOf(theme, 'water');
  const band = bandOf(sceneOf({ material: 'metal', Eg: 1.1, T: T_ROOM }), 'conduction');
  const fwd = surfaceAt(band, look, { t: 0.37, motion: true, drift: 1 });
  const back = surfaceAt(band, look, { t: -0.37, motion: true, drift: 1 });
  assert.notDeepEqual(fwd.map((y) => y.toFixed(6)), back.map((y) => y.toFixed(6)), 'travelling: not time-symmetric');
  const full = bandOf(sceneOf({ ...SI, T: 0 }), 'valence');
  for (const y of surfaceAt(full, look, { t: 0.37, motion: true, drift: 1 })) assert.equal(y, full.base(xs[0]));
});

// ── The tilt ──

const tilted = (setup, field, view = 'water') => slabScene(f, tiltSlab(bulkStatistics(setup), field), lookOf(theme, view));
const COLD = { ...SI, T: 0 };
const METAL = { material: 'metal', Eg: 1.1, T: 0 };

test('a tilt slopes every band edge and the liquid with it, the same in both views', () => {
  const s = tilted(SI, 0.8);
  const { L, R } = f.rect;
  for (const b of s.bands) {
    assert.ok(b.yTop(R) < b.yTop(L) - 10, `${b.id} rises to the right on screen`);
    assert.ok(Math.abs((b.yTop(R) - b.yTop(L)) - (b.base(R) - b.base(L))) < 1e-9, 'the liquid slopes with its band');
  }
  assert.deepEqual(geometryOf(tilted(SI, 0.8, 'textbook')), geometryOf(s));
});

// Which way a surface's ripple travels: over a short dt from t = 0 (where the standing shimmer is
// still to first order), does the new surface match the old one moved right or moved left?
function travel(band, look) {
  const dense = Array.from({ length: 200 }, (_, i) => 80 + i * 1.5);
  const s0 = liquidSurface(band, look, { t: 0, motion: true });
  const s1 = liquidSurface(band, look, { t: 0.02, motion: true });
  const err = (k) => dense.reduce((sum, x) => sum + ((s1(x) - band.base(x)) - (s0(x - k) - band.base(x - k))) ** 2, 0);
  return Math.sign(err(-0.8) - err(0.8)); // + if moved right fits better
}

test('tilted semiconductor (Water): the electron film\'s ripples and the valence surface\'s ripples travel opposite ways', () => {
  const look = lookOf(theme, 'water');
  for (const field of [0.6, -0.6]) {
    const s = tilted(SI, field);
    assert.equal(travel(bandOf(s, 'conduction'), look), -Math.sign(field), 'electrons roll against the field');
    assert.equal(travel(bandOf(s, 'valence'), look), Math.sign(field), 'holes drift with it');
  }
  assert.equal(travel(bandOf(tilted(METAL, 1), 'conduction'), look), -1, 'a metal\'s liquid flows too');
});

test('a tilted full band and an empty band stay perfectly still', () => {
  const look = lookOf(theme, 'water');
  for (const [setup, id] of [[COLD, 'valence'], [COLD, 'conduction'], [METAL, 'valence']]) {
    const band = bandOf(tilted(setup, 1), id);
    for (const t of [0, 0.4, 1.9]) {
      const s = liquidSurface(band, look, { t, motion: true });
      for (const x of xs) assert.equal(s(x), band.base(x), `${setup.material} ${id} at t = ${t}`);
    }
  }
});

test('tilted semiconductor (Textbook): the electron dots and the hole circles drift opposite ways', () => {
  const look = lookOf(theme, 'textbook');
  const s = tilted(SI, 0.6, 'textbook');
  const mean = (ps) => ps.reduce((a, p) => a + p.x, 0) / ps.length;
  const at = (t) => {
    const m = markPositions(s, look, { t, motion: true });
    return { e: mean(m.electrons), h: mean(m.holes), m };
  };
  const a = at(0); const b = at(0.1);
  assert.ok(a.m.electrons.length > 0 && a.m.holes.length > 0);
  assert.ok(b.e < a.e, 'dots drift left (against the field)');
  assert.ok(b.h > a.h, 'circles drift right (with the field)');
  // They ride on the sloped band: each dot sits just above E_c at its own x.
  const c = bandOf(s, 'conduction');
  for (const p of b.m.electrons) assert.ok(p.y < c.yBot(p.x) && p.y > c.yBot(p.x) - 12);
  // Every mark stays in the slab.
  for (const p of [...b.m.electrons, ...b.m.holes]) assert.ok(p.x >= f.rect.L && p.x <= f.rect.R);
  // Untilted, or under reduced motion, they stay put.
  const flat = tilted(SI, 0, 'textbook');
  assert.deepEqual(markPositions(flat, look, { t: 3, motion: true }), markPositions(flat, look, { t: 0, motion: true }));
  assert.deepEqual(markPositions(s, look, { t: 3, motion: false }), markPositions(s, look, { t: 0, motion: false }));
});

test('the current indicator: electrons and holes move opposite ways but give the same current; nothing for a full band', () => {
  const si = currentIndicators(tilted(SI, 0.6));
  assert.deepEqual(si, [
    { id: 'valence', carriers: 'holes', carrier: 1, current: 1 },
    { id: 'conduction', carriers: 'electrons', carrier: -1, current: 1 },
  ]);
  assert.deepEqual(currentIndicators(tilted(METAL, -1)), [{ id: 'conduction', carriers: 'electrons', carrier: 1, current: -1 }]);
  assert.deepEqual(currentIndicators(tilted(COLD, 1)), []);
  assert.deepEqual(currentIndicators(tilted(SI, 0)), []);
});

test('under reduced motion every surface is drawn flat', () => {
  const look = lookOf(theme, 'water');
  for (const setup of [{ material: 'metal', Eg: 1.1, T: T_ROOM }, SI]) {
    for (const band of sceneOf(setup).bands) {
      const ys = surfaceAt(band, look, { t: 1.3, motion: false, drift: 1 });
      ys.forEach((y, i) => assert.equal(y, band.base(xs[i])));
    }
  }
});
