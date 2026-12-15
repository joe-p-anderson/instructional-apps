import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEM, admits, flakeAtoms, flakeImage, imageFlake, isCentred, mosaic, mosaicFlake, temBeams } from '../../../tools/electron-diffraction/engine.js';

// The Electron Diffraction Tool's TEM image (TEM Mode), through the engine's one entry.
// A 200 kV beam crosses a graphite Flake; an ideal objective lens brings every beam leaving the
// film at one angle to one spot of its back focal plane, where an aperture admits some of them.
// The image is |Σ amplitudes of the admitted beams|², Flake by Flake. Angles in mrad: a beam
// with spatial frequency g leaves the film at λg, so at 200 kV (λ = 2.51 pm) the (10) beams are
// at 11.8 mrad, (11) at 20.4 and (20) at 23.5 (spec "TEM Mode"). Lengths in nm.
//
// Graphite's honeycomb has a = 0.246 nm. Seen from a hexagon centre, each cell's two atoms sit
// at (a₁ + a₂)/3 and 2(a₁ + a₂)/3, 0.142 nm from it; a₁ is along the Flake's rotation and a₂
// 60° from a₁. The film is treated as absorbing, so the atoms are dark and the empty hexagon
// centres bright.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const A = 0.246;
const rad = (d) => (d * Math.PI) / 180;
const centred = (id) => { const p = TEM.presets.find((q) => q.id === id); return { r: 0, theta: 0, radius: p.radius }; };

/** The Flake's lattice: its hexagon centres at origin + i a₁ + j a₂, and its two atoms per cell. */
function lattice({ rotation, origin }) {
  const a1 = [A * Math.cos(rad(rotation)), A * Math.sin(rad(rotation))];
  const a2 = [A * Math.cos(rad(rotation + 60)), A * Math.sin(rad(rotation + 60))];
  const at = (i, j) => [origin[0] + i * a1[0] + j * a2[0], origin[1] + i * a1[1] + j * a2[1]];
  return { a1, a2, at, atoms: [at(1 / 3, 1 / 3), at(2 / 3, 2 / 3)] };
}

const FLAKE = { rotation: 23, origin: [0.05, -0.02] };
const grid = (n = 25) => Array.from({ length: n * n }, (_, i) => [(i % n) / n - 0.5, Math.floor(i / n) / n - 0.5]);

test('at 200 kV the (10), (11) and (20) beams leave the film at 11.8, 20.4 and 23.5 mrad, six of each', () => {
  assert.equal(TEM.volts, 200e3);
  const beams = temBeams(0);
  const expected = { 10: 11.8, 11: 20.4, 20: 23.5 };
  assert.equal(beams.filter((b) => b.order === '0').length, 1, 'one central beam');
  for (const [order, mrad] of Object.entries(expected)) {
    const six = beams.filter((b) => b.order === order);
    assert.equal(six.length, 6, `(${order})`);
    for (const b of six) close(Math.hypot(b.x, b.y), mrad, 0.05, `(${order}) angle, mrad`);
  }
});

test('the beams point the way the Flake\'s spots do: (10) at 30° + 60°k, turned with the Flake', () => {
  for (const rotation of [0, 23]) {
    const angles = temBeams(rotation).filter((b) => b.order === '10')
      .map((b) => ((Math.atan2(b.y, b.x) * 180) / Math.PI - rotation + 720) % 60);
    for (const a of angles) close(a, 30, 1e-9, `(10) direction at rotation ${rotation}`);
  }
});

test('the three preset apertures are centred and admit the central beam, then + (10), then + (11)', () => {
  assert.deepEqual(TEM.presets.map((p) => p.id), ['central', '10', '11']);
  const admitted = (id) => [...new Set(temBeams(0).filter((b) => Math.hypot(b.x, b.y) < centred(id).radius).map((b) => b.order))];
  assert.deepEqual(admitted('central'), ['0']);
  assert.deepEqual(admitted('10').sort(), ['0', '10']);
  assert.deepEqual(admitted('11').sort(), ['0', '10', '11']);
});

test('with the central beam only, the image is uniform: no lattice at all', () => {
  const image = flakeImage(FLAKE, centred('central'));
  const values = grid().map(([x, y]) => image.intensity(x, y));
  close(Math.max(...values) - Math.min(...values), 0, 1e-12, 'spread of intensity');
});

test('+ (10) gives a hexagonal lattice with graphite\'s 0.246 nm period', () => {
  const image = flakeImage(FLAKE, centred('10'));
  const { a1, a2 } = lattice(FLAKE);
  const values = grid().map(([x, y]) => image.intensity(x, y));
  assert.ok(Math.max(...values) - Math.min(...values) > 0.5, 'a pattern, not a blank');
  for (const [x, y] of grid(9)) {
    const I = image.intensity(x, y);
    close(image.intensity(x + a1[0], y + a1[1]), I, 1e-9, 'repeats after a₁');
    close(image.intensity(x + a2[0], y + a2[1]), I, 1e-9, 'repeats after a₂, 60° away');
  }
  // Along a₁ from a bright dot, the next bright dot is 0.246 nm on, and none comes sooner.
  const u = [a1[0] / A, a1[1] / A];
  const profile = (s) => image.intensity(FLAKE.origin[0] + s * u[0], FLAKE.origin[1] + s * u[1]);
  let next = null;
  for (let s = 0.005; s < 0.4 && next === null; s += 0.0005) if (profile(s) >= profile(s - 0.0005) && profile(s) >= profile(s + 0.0005)) next = s;
  close(next, 0.246, 0.001, 'distance to the next bright dot, nm');
});

test('+ (10): the bright dots are the empty hexagon centres, and the atoms are dark', () => {
  const image = flakeImage(FLAKE, centred('10'));
  const { at, atoms } = lattice(FLAKE);
  const hexagon = image.intensity(...at(0, 0));
  for (const atom of atoms) assert.ok(image.intensity(...atom) < 0.5 * hexagon, 'an atom is much darker than a hexagon centre');
  for (const [x, y] of grid(9)) assert.ok(image.intensity(x, y) <= hexagon + 1e-9, 'the hexagon centre is the brightest place');
});

test('+ (11) adds finer detail with the same period: the two atoms of each bond, 0.142 nm apart, become separate dark dots', () => {
  const [with10, with11] = ['10', '11'].map((id) => flakeImage(FLAKE, centred(id)));
  const { a1, a2, atoms: [p, q] } = lattice(FLAKE);
  close(Math.hypot(q[0] - p[0], q[1] - p[1]), 0.142, 0.0005, 'bond length, nm');
  const bond = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  // With + (10) the bond between two atoms is nearly as dark as they are: a dark network.
  assert.ok(with10.intensity(...bond) < 1.5 * with10.intensity(...p), '+ (10): bond about as dark as its atoms');
  // With + (11) each atom is a dark dot of its own, with light between them.
  assert.ok(with11.intensity(...bond) > 10 * with11.intensity(...p), '+ (11): bond much lighter than its atoms');
  assert.ok(with11.intensity(...p) < 0.2 * with10.intensity(...p), '+ (11): the atoms darker still');
  for (const [x, y] of grid(9)) {
    const I = with11.intensity(x, y);
    close(with11.intensity(x + a1[0], y + a1[1]), I, 1e-9, 'still repeats after a₁');
    close(with11.intensity(x + a2[0], y + a2[1]), I, 1e-9, 'still repeats after a₂');
  }
});

test('the image spans the boundary between two Flakes with different rotations', () => {
  assert.equal(TEM.flakes.length, 2);
  assert.notEqual(((TEM.flakes[0].rotation - TEM.flakes[1].rotation) % 60 + 60) % 60, 0, 'their lattices differ');
  const half = TEM.imageWidth / 2;
  assert.equal(imageFlake(-half / 2, 0), 0, 'Flake 1 on the left');
  assert.equal(imageFlake(half / 2, 0), 1, 'Flake 2 on the right');
  close(TEM.imageWidth, 2.5, 0, 'image width, nm');
});

test('the atoms Show atoms rings are the Flake\'s own: dark places of the + (10) image, a bond apart', () => {
  const box = { x0: -0.5, x1: 0.5, y0: -0.4, y1: 0.4 };
  const atoms = flakeAtoms(FLAKE, box);
  // A honeycomb has 2 atoms per cell of area (√3/2) a², about 38 atoms per nm².
  close(atoms.length / 0.8, 2 / ((Math.sqrt(3) / 2) * A * A), 6, 'atoms per nm²');
  const image = flakeImage(FLAKE, centred('10'));
  for (const [x, y] of atoms) {
    assert.ok(x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1, 'inside the box');
    close(image.intensity(x, y), 0.49, 0.01, 'an atom sits on the darkest place');
    const nearest = Math.min(...atoms.filter((b) => b[0] !== x || b[1] !== y).map((b) => Math.hypot(b[0] - x, b[1] - y)));
    if (Math.abs(x) < 0.3 && Math.abs(y) < 0.2) close(nearest, 0.142, 0.0005, 'nearest neighbour, nm');
  }
});

// Standalone only: the two off-centre presets. Central beam plus one (10) spot: two waves, so
// the image is cos² fringes, straight lines across the (10) beam's direction, 1/g₁₀ = (√3/2) a
// = 0.213 nm apart. One (10) spot alone: dark field, a single plane wave, so each Flake is a
// flat brightness, bright only if its spot passes.
const offCentre = (id) => { const p = TEM.offCentre.find((q) => q.id === id); return { r: p.r, theta: p.theta, radius: p.radius }; };

test('central beam plus one (10) spot gives straight line fringes 0.213 nm apart in the Flake whose spot passes', () => {
  assert.deepEqual(TEM.offCentre.map((p) => p.id), ['central-one', 'one']);
  const [flake1, flake2] = TEM.flakes.map((f) => flakeImage(f, offCentre('central-one')));
  assert.deepEqual(flake1.beams.map((b) => b.order).sort(), ['0', '10'], 'Flake 1: the central beam and one (10) beam');
  assert.deepEqual(flake2.beams.map((b) => b.order), ['0'], 'Flake 2: the central beam only');
  const g = flake1.beams.find((b) => b.order === '10');
  const gl = Math.hypot(g.gx, g.gy); const u = [g.gx / gl, g.gy / gl]; const v = [-u[1], u[0]];
  const [ox, oy] = TEM.flakes[0].origin;
  const across = (s, t = 0) => flake1.intensity(ox + s * u[0] + t * v[0], oy + s * u[1] + t * v[1]);
  // Along the fringes nothing changes; across them the pattern repeats every 0.213 nm, with
  // one bright and one dark line per period.
  for (const s of [0, 0.03, 0.1]) for (const t of [0.05, 0.3, 0.7]) close(across(s, t), across(s), 1e-9, 'constant along a fringe');
  const values = Array.from({ length: 400 }, (_, i) => across(i * 0.0025));
  assert.ok(Math.max(...values) - Math.min(...values) > 0.3, 'fringes, not a blank');
  const peaks = values.flatMap((y, i) => (i > 0 && i < values.length - 1 && y > values[i - 1] && y >= values[i + 1] ? [i * 0.0025] : []));
  for (let i = 1; i < peaks.length; i++) close(peaks[i] - peaks[i - 1], 0.213, 0.003, 'fringe spacing, nm');
  close(1 / gl, (Math.sqrt(3) / 2) * A, 1e-9, 'period = (√3/2) a');
});

test('one (10) spot alone is dark field: a flat brightness in the Flake whose spot passes, black in the other', () => {
  const [flake1, flake2] = TEM.flakes.map((f) => flakeImage(f, offCentre('one')));
  assert.deepEqual(flake1.beams.map((b) => b.order), ['10']);
  assert.deepEqual(flake2.beams, []);
  close(flake1.intensity(0.3, -0.1), flake1.intensity(-0.2, 0.4), 1e-12, 'one plane wave: uniform');
  close(flake1.intensity(0, 0), 0.01, 1e-3, 'as bright as the (10) beam, 0.10² of the central beam');
  assert.equal(flake1.mean, flake1.intensity(0, 0));
  assert.equal(flake2.mean, 0);
});

// Standalone only: low magnification, a field TEM.lowWidth (120 nm) wide holding a mosaic of
// Flakes at random rotations and slightly different thicknesses. A Flake's brightness there is
// its mean intensity, what it sends through the aperture. With the central beam admitted
// (bright field) that is about 1 for every Flake; without it (dark field) only the Flakes with
// a spot in the aperture send anything.
const brightness = (flakes, aperture) => flakes.map((f) => flakeImage(f, aperture).mean);

test('low magnification shows a mosaic of many Flakes, the two of the high-magnification image at its centre, the same every time', () => {
  const flakes = mosaic();
  assert.deepEqual(mosaic(), flakes, 'seeded: the same mosaic every time');
  assert.ok(flakes.length > 100, `${flakes.length} Flakes`);
  close(TEM.lowWidth, 120, 0, 'field width, nm');
  const rotations = new Set(flakes.map((f) => Math.round(f.rotation % 60)));
  assert.ok(rotations.size > 30, 'Flakes at many rotations');
  // The centre of the field is on the boundary, Flake 1 to its left and Flake 2 to its right.
  assert.equal(flakes[mosaicFlake(flakes, -3, 0)].rotation, TEM.flakes[0].rotation);
  assert.equal(flakes[mosaicFlake(flakes, 3, 0)].rotation, TEM.flakes[1].rotation);
  const counts = new Map();
  for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) {
    const k = mosaicFlake(flakes, (i / 40 - 0.5) * TEM.lowWidth, (j / 40 - 0.5) * TEM.lowWidth);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  assert.ok(counts.size > 60, `the field shows many Flakes (${counts.size})`);
});

test('in bright field the Flakes of the mosaic look nearly alike', () => {
  const flakes = mosaic();
  for (const aperture of [centred('central'), centred('10'), centred('11'), offCentre('central-one')]) {
    const b = brightness(flakes, aperture);
    assert.ok(Math.min(...b) > 0.8, 'every Flake bright');
    assert.ok(Math.max(...b) / Math.min(...b) < 1.15, `within 15% of each other (${Math.min(...b)}–${Math.max(...b)})`);
  }
});

test('in dark field only the Flakes diffracting into the aperture light up', () => {
  const flakes = mosaic();
  const aperture = offCentre('one');
  const b = brightness(flakes, aperture);
  flakes.forEach((f, i) => {
    const diffracts = temBeams(f.rotation).some((beam) => admits(aperture, beam));
    if (diffracts) assert.ok(b[i] > 0.005, `Flake ${i}, with a spot in the aperture, lights up`);
    else assert.equal(b[i], 0, `Flake ${i}, with no spot in the aperture, is dark`);
  });
  const lit = b.filter((x) => x > 0).length;
  assert.ok(lit >= 2 && lit < flakes.length / 3, `only some Flakes light up (${lit} of ${flakes.length})`);
  assert.ok(b[mosaicFlake(flakes, -3, 0)] > 0, 'Flake 1, whose spot the preset is on, lights up');
  assert.equal(b[mosaicFlake(flakes, 3, 0)], 0, 'Flake 2 does not');
});

test('an aperture counts as centred within a quarter mrad of the central beam, and the off-centre presets do not', () => {
  assert.equal(isCentred({ r: 0, theta: 0, radius: 16 }), true);
  assert.equal(isCentred({ r: 0.2, theta: 90, radius: 16 }), true);
  assert.equal(isCentred({ r: 0.5, theta: 0, radius: 16 }), false);
  for (const p of TEM.offCentre) assert.equal(isCentred(p), false, p.id);
});
