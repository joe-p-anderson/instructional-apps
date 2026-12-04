import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullPattern, PX_PER_MM } from '../../../tools/aether/eyepiece.js';
import { fringeSpacing } from '../../../tools/aether/engine.js';

// The Full pattern on a fixed screen: the rings grow with λ, the box round the magnified patch
// does not, and it holds what the magnified view shows.

const R = 200; // px, a typical field radius
const at = (nm) => fullPattern(R, fringeSpacing(nm * 1e-9));

test('the box is fixed in size and place whatever λ is', () => {
  const [a, b] = [at(400), at(700)];
  assert.equal(a.boxX, b.boxX);
  assert.equal(a.half, b.half);
  assert.ok(a.boxX + a.half < R, 'the box lies inside the field');
});

test('the box holds as many fringes as the magnified view\'s field', () => {
  for (const nm of [400, 550, 632.8, 700]) {
    const g = at(nm);
    const inBox = (2 * g.half * 2 * g.boxX) / g.rho2; // width ÷ the ring spacing ρ²/(2r) at the box
    const inField = (2 * R) / PX_PER_MM / fringeSpacing(nm * 1e-9);
    assert.ok(Math.abs(inBox - inField) < 1e-9, `${nm} nm: ${inBox} vs ${inField}`);
  }
});

test('the rings grow as √λ: orders to the edge go as 1/λ', () => {
  const [a, b] = [at(400), at(700)];
  assert.ok(Math.abs(a.orders * 400 - b.orders * 700) < 1e-9);
  assert.ok(a.orders > 12 && a.orders < 18, `400 nm: ${a.orders}`);
  assert.ok(b.orders > 7 && b.orders < 10, `700 nm: ${b.orders}`);
});

test('the rings run nearly flat across the box: they bow by under 10% of a fringe at 400 nm', () => {
  const g = at(400);
  const sag = g.half ** 2 / (2 * g.boxX); // a ring's bow over the box's half-height
  const fringe = g.rho2 / (2 * g.boxX); // the ring spacing at the box
  assert.ok(sag / fringe < 0.1, `${sag / fringe}`);
});
