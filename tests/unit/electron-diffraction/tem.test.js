import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TEM, flakeAtoms, flakeImage, imageFlake, temBeams } from '../../../tools/electron-diffraction/engine.js';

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
