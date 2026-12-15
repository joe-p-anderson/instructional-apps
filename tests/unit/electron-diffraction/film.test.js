import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FILM, GRAPHITE, filmSpots, flakeRotations, reflection, wavelength } from '../../../tools/electron-diffraction/engine.js';

// The Electron Diffraction Tool's film of many Flakes (Transmission Mode), through the engine's
// one entry. The film holds 1, 3, 10, 100 or 1000 Flakes. The first is the selected Flake, at the
// student's rotation; the others lie at random rotations drawn from a fixed seed, so the same
// number of Flakes always gives the same pattern (and a share link restores it). Every Flake
// sends its spots at the same 2θ, so with many Flakes each reflection's spots crowd onto one
// circle: a Debye ring of radius R = L tan 2θ, where 2d sin θ = λ. Angles in degrees; R in units
// of L; voltages in V.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const ringRadius = (V, id) => Math.tan(2 * Math.asin(wavelength(V) / (2 * reflection(id).d)));

test('the number of Flakes steps through 1, 3, 10, 100 and 1000', () => {
  assert.deepEqual(FILM.counts, [1, 3, 10, 100, 1000]);
});

test('the first Flake is the selected one, at the given rotation; the others come from a fixed seed', () => {
  for (const n of FILM.counts) {
    const turns = flakeRotations(n, 40);
    assert.equal(turns.length, n, `${n} Flakes`);
    assert.equal(turns[0], 40);
    for (const t of turns) assert.ok(t >= 0 && t < 360, `rotation ${t} in [0, 360)`);
  }
  // The same every time, and adding Flakes keeps the ones already there.
  assert.deepEqual(flakeRotations(1000, 0), flakeRotations(1000, 0));
  assert.deepEqual(flakeRotations(10, 0), flakeRotations(1000, 0).slice(0, 10));
  // Turning the selected Flake leaves the others alone.
  assert.deepEqual(flakeRotations(100, 0).slice(1), flakeRotations(100, 123).slice(1));
});

test('the other Flakes\' rotations are spread round the sixth of a turn that matters', () => {
  // Spots repeat every 60°, so 1000 Flakes should fill each 6° bin of 0–60° with about 100.
  const bins = new Array(10).fill(0);
  for (const t of flakeRotations(1000, 0).slice(1)) bins[Math.floor((t % 60) / 6)] += 1;
  for (const [i, count] of bins.entries()) assert.ok(count > 60 && count < 140, `bin ${i}: ${count}`);
});

test('a film of n Flakes sends 18 spots per Flake, each Flake\'s turned by its rotation', () => {
  const turns = flakeRotations(10, 25);
  const spots = filmSpots(3000, 10, 25);
  assert.equal(spots.length, 10 * 18);
  for (const s of spots) {
    const first = { 10: 30, 11: 0, 20: 30 }[s.reflection];
    close(s.angle, first + 60 * s.k + turns[s.flake], 1e-9, `Flake ${s.flake} (${s.reflection}) spot ${s.k}`);
  }
});

test('with many Flakes, every spot of a reflection lies at its ring\'s radius', () => {
  for (const V of [2000, 3500, 5000]) {
    const spots = filmSpots(V, 1000, 17);
    for (const id of GRAPHITE.reflections) {
      const ring = spots.filter((s) => s.reflection === id);
      assert.equal(ring.length, 6000, `(${id}) spots at ${V} V`);
      for (const s of ring) close(s.R, ringRadius(V, id), 1e-12, `(${id}) at ${V} V, Flake ${s.flake}`);
    }
  }
});
