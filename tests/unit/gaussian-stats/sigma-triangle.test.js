// The σ triangle's geometry (tools/gaussian-stats/sigma-triangle.js, triangleLayout).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { triangleLayout } from '../../../tools/gaussian-stats/sigma-triangle.js';

const box = { w: 300, h: 200, font: 13 };

test('legs 3 and 4 are drawn to one scale with a hypotenuse of 5', () => {
  const g = triangleLayout({ sigmaX: 3, sigmaY: 4, sigmaSampled: null }, box);
  assert.ok(Math.abs(g.a / g.b - 0.75) < 1e-12);
  assert.ok(Math.abs(g.c / g.a - 5 / 3) < 1e-12);
  assert.equal(g.sampled, 0);
});

test('a sampled σ longer than the hypotenuse still fits in the box, and shrinks the triangle to make room', () => {
  const plain = triangleLayout({ sigmaX: 3, sigmaY: 4, sigmaSampled: 5 }, box);
  const long = triangleLayout({ sigmaX: 3, sigmaY: 4, sigmaSampled: 10 }, box);
  assert.ok(long.k < plain.k);
  assert.ok(Math.abs(long.sampled / long.c - 2) < 1e-12);
  // The bar runs from the bottom-left corner along the hypotenuse: its reach is (3, 4)·k·10/5.
  assert.ok(long.x0 + (long.sampled * 3) / 5 <= box.w);
  assert.ok(long.y0 - (long.sampled * 4) / 5 >= 0);
});

test('no triangle without two positive σ\'s or room to draw', () => {
  assert.equal(triangleLayout({ sigmaX: 0, sigmaY: 1 }, box), null);
  assert.equal(triangleLayout({ sigmaX: 1, sigmaY: NaN }, box), null);
  assert.equal(triangleLayout({ sigmaX: 1, sigmaY: 1 }, { w: 20, h: 20, font: 13 }), null);
});
