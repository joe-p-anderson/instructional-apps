import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RESOLUTION, bestResolution, resolution } from '../../../tools/electron-diffraction/engine.js';

// The Electron Diffraction Tool's resolution of a real lens (TEM Mode's resolution panel), through
// the engine's one entry. A lens with aperture half-angle α blurs a point by three amounts, added
// as a root-sum-square (spec "Engine: resolution"):
//   diffraction            0.61 λ / α           (smaller with a wider aperture)
//   spherical aberration   ¼ C_s α³, C_s = 1 mm (zero with the aberration corrector)
//   chromatic blur         about 5 nm × α at 200 kV
// Real 200 kV microscopes: about 0.24 nm before correction, about 0.13 nm after (Haider et al.,
// 1998). Angles in mrad, lengths in nm.

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

test('at 200 kV the best resolution is about 0.23 nm near 8 mrad uncorrected, and about 0.12 nm near 17 mrad corrected', () => {
  const plain = bestResolution(200, { corrector: false });
  close(plain.total, 0.23, 0.01, 'uncorrected best');
  close(plain.alpha, 8, 1, 'uncorrected best angle');
  const corrected = bestResolution(200, { corrector: true });
  close(corrected.total, 0.12, 0.01, 'corrected best');
  close(corrected.alpha, 17, 1.5, 'corrected best angle');
});

test('each blur follows its law: diffraction 0.61 λ/α, spherical ¼ C_s α³, chromatic 5 nm × α at 200 kV, and the total is their root-sum-square', () => {
  // 200 kV: λ = 2.508 pm. At α = 10 mrad: 0.61 × 0.002508 / 0.010 = 0.153 nm; ¼ × 10⁶ nm × 10⁻⁶ = 0.25 nm; 0.05 nm.
  const b = resolution(10, 200, { corrector: false });
  close(b.diffraction, 0.153, 0.001, 'diffraction');
  close(b.spherical, 0.25, 1e-9, 'spherical');
  close(b.chromatic, 0.05, 1e-9, 'chromatic');
  close(b.total, Math.sqrt(0.153 ** 2 + 0.25 ** 2 + 0.05 ** 2), 0.001, 'total');
  assert.equal(resolution(10, 200, { corrector: true }).spherical, 0, 'the corrector removes the spherical aberration');
  assert.equal(RESOLUTION.Cs, 1e6, 'C_s = 1 mm, in nm');
});

test('the full C_s α³, without the ¼, would give 0.32 nm, which is why the ¼ is there', () => {
  // A check on the spec's reasoning, not on the code: minimise the same sum with C_s α³.
  let best = Infinity;
  for (let a = 1; a <= 50; a += 0.01) {
    const r = resolution(a, 200, { corrector: true });
    best = Math.min(best, Math.hypot(r.diffraction, r.chromatic, 1e6 * (a / 1000) ** 3));
  }
  close(best, 0.32, 0.015, 'best with the full C_s α³');
});

test('a lower voltage means a longer wavelength and a worse best resolution; the corrector always helps', () => {
  const at = (kV, corrector) => bestResolution(kV, { corrector }).total;
  assert.ok(at(100, false) > at(200, false) && at(300, false) < at(200, false));
  assert.ok(at(1, false) > 1, `1 kV: ${at(1, false)} nm`);
  for (const kV of [1, 30, 100, 200, 300]) assert.ok(at(kV, true) < at(kV, false), `${kV} kV`);
});

test('the panel\'s range: 1–300 kV, aperture angles 1–50 mrad, and markers at graphite\'s (10) and (11) spacings', () => {
  assert.deepEqual(RESOLUTION.kV, { min: 1, max: 300 });
  assert.deepEqual(RESOLUTION.alpha, { min: 1, max: 50 });
  assert.deepEqual(RESOLUTION.markers.map((m) => [m.order, Math.round(m.d * 1000) / 1000]), [['10', 0.213], ['11', 0.123]]);
});
