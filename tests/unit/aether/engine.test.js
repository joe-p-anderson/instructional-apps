import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fringeIntensity, fringeSpacing, lengthFringes, mirrorFringes, timeFringes, whiteLightIntensity } from '../../../tools/aether/engine.js';
import { PX_PER_MM } from '../../../tools/aether/eyepiece.js';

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

test('a time difference Δt between the arms shifts the fringes by ΔN = cΔt/λ', () => {
  // Worked examples: c × 1 fs = 299.792458 nm of path.
  close(timeFringes(1e-15, 299.792458e-9), 1, 1e-12, '1 fs at λ = c × 1 fs');
  close(timeFringes(2e-15, 599.584916e-9), 1, 1e-12, '2 fs at 599.6 nm');
  close(timeFringes(1e-15, 632.8e-9), 0.473755465, 1e-8, '1 fs at the HeNe line');
  close(timeFringes(10e-15, 526e-9), 5.69947639, 1e-7, '10 fs at 526 nm');
  assert.equal(timeFringes(0, 550e-9), 0, 'no delay, no shift');
  close(timeFringes(-1e-15, 299.792458e-9), -1, 1e-12, 'the other arm late shifts them back');
});

/** Fringe contrast (max − min)/(max + min) over the fringe centred on x. */
function contrastNear(pattern, x) {
  let lo = Infinity; let hi = -Infinity;
  for (let i = 0; i <= 200; i += 1) {
    const I = pattern(x - 0.5 + i / 200);
    lo = Math.min(lo, I); hi = Math.max(hi, I);
  }
  return (hi - lo) / (hi + lo);
}

test('white light: the central maximum sits at zero path difference and is the brightest point', () => {
  for (const offset of [0, 0.3, -1.25]) {
    close(whiteLightIntensity(offset, offset), 1, 1e-12, `every colour in phase at offset ${offset}`);
    for (let x = offset - 6; x <= offset + 6; x += 0.01) {
      if (Math.abs(x - offset) > 0.02) assert.ok(whiteLightIntensity(x, offset) < 0.999, `x ${x} is dimmer`);
    }
  }
  // Unlike monochrome light, the neighbouring bright fringes are dimmer than the central one.
  assert.ok(whiteLightIntensity(1, 0) < 0.95, 'first-order fringe is dimmer');
  assert.equal(fringeIntensity(1, 0), 1, 'while monochrome light is just as bright there');
});

test('white light loses contrast away from zero path difference, and slides with the offset', () => {
  const at0 = (x) => whiteLightIntensity(x, 0);
  assert.ok(contrastNear(at0, 0) > 0.8, 'high contrast at the centre');
  assert.ok(contrastNear(at0, 1) < contrastNear(at0, 0), 'less one fringe out');
  assert.ok(contrastNear(at0, 3) < 0.3, 'washed out by three fringes');
  assert.ok(contrastNear(at0, 6) < 0.2, 'nearly uniform by six');
  for (const x of [-2.2, 0, 0.4, 3]) close(whiteLightIntensity(x + 0.7, 0.7), at0(x), 1e-12, `slid pattern at ${x}`);
  // Symmetric about the central maximum.
  for (const x of [0.3, 1, 2.6]) close(at0(x), at0(-x), 1e-12, `symmetric at ±${x}`);
});

test('the fringe spacing in the eyepiece is proportional to λ: a few tenths of a mm, 100 to 180 px on screen', () => {
  // Worked values at the fixed mirror tilt (0.8 mrad, spacing λ/2α): 0.25 mm at 400 nm, 0.4375 mm at 700 nm.
  close(fringeSpacing(400e-9), 0.25, 1e-12, '400 nm');
  close(fringeSpacing(700e-9), 0.4375, 1e-12, '700 nm');
  close(fringeSpacing(543.5e-9), 0.3396875, 1e-12, '543.5 nm');
  close(fringeSpacing(632.8e-9) / fringeSpacing(316.4e-9), 2, 1e-12, 'twice λ, twice the spacing');
  for (const nm of [400, 500, 600, 700]) {
    const px = fringeSpacing(nm * 1e-9) * PX_PER_MM;
    assert.ok(px >= 100 && px <= 180, `${nm} nm is ${px} px`);
  }
});

test('a micrometer length ÷ the fringe spacing gives the shift in fringes', () => {
  close(lengthFringes(0.25, 400e-9), 1, 1e-12, 'one spacing is one fringe');
  close(lengthFringes(0.1, 400e-9), 0.4, 1e-12, '0.1 mm at 400 nm');
  close(lengthFringes(-0.21875, 700e-9), -0.5, 1e-12, 'half a fringe back at 700 nm');
  assert.equal(lengthFringes(0, 600e-9), 0);
});
