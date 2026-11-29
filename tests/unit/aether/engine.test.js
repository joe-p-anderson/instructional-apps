import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fringeIntensity, mirrorFringes } from '../../../tools/aether/engine.js';

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} ${a} vs ${b}`);

test('moving the mirror by Δd sends N = 2Δd/λ fringes past the fiducial', () => {
  // Worked examples, in metres: half a wavelength of travel is one fringe.
  close(mirrorFringes(316.4e-9, 632.8e-9), 1, 1e-12, 'λ/2 at the HeNe line');
  close(mirrorFringes(10e-6, 632.8e-9), 31.6055626, 1e-6, '10 µm at 632.8 nm');
  close(mirrorFringes(5.26e-6, 526e-9), 20, 1e-9, '5.26 µm at 526 nm');
  close(mirrorFringes(2.75e-6, 550e-9), 10, 1e-9, '2.75 µm at 550 nm');
  assert.equal(mirrorFringes(0, 600e-9), 0, 'no travel, no fringes');
  close(mirrorFringes(-1.5e-6, 600e-9), -5, 1e-9, 'moving back sends them back');
});

test('the fringe pattern is bright at the fiducial at offset 0, dark half a fringe away', () => {
  assert.equal(fringeIntensity(0, 0), 1);
  close(fringeIntensity(0.5, 0), 0, 1e-12, 'dark fringe at ½');
  close(fringeIntensity(0.25, 0), 0.5, 1e-12, 'half bright at ¼');
  close(fringeIntensity(-0.25, 0), 0.5, 1e-12, 'and at −¼');
});

test('the fringe pattern repeats every fringe of offset, and sliding it carries the bright fringe along', () => {
  for (const x of [-1.3, -0.4, 0, 0.17, 0.5, 2.25]) {
    for (const offset of [-2, -0.6, 0, 0.3, 1.75]) {
      for (const k of [-3, -1, 1, 2]) {
        close(fringeIntensity(x, offset + k), fringeIntensity(x, offset), 1e-12, `x ${x}, offset ${offset}, +${k}`);
      }
    }
  }
  for (const offset of [-2.4, -0.6, 0.3, 1.75]) close(fringeIntensity(offset, offset), 1, 1e-12, `bright at ${offset}`);
  // Not periodic in less than a fringe: a quarter-fringe slide changes the pattern at the fiducial.
  close(fringeIntensity(0, 0.25), 0.5, 1e-12, 'quarter-fringe slide');
});
