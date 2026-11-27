import { test } from 'node:test';
import assert from 'node:assert/strict';
import { batteryPolarity, batteryScene } from '../../../tools/semiconductors/battery.js';
import { lookOf } from '../../../tools/semiconductors/water-style.js';

const theme = { traces: ['#1f77b4', '#2ca02c', '#ff7f0e'], ink: '#000', text: '#222', axis: '#888', muted: '#ccc',
  grid: '#eee', background: '#fff' };
const look = lookOf(theme, 'water');
const at = { L: 54, R: 520, T: 8, B: 88, wireY: 110 };

test('V is the left contact\'s potential minus the right\'s: the + terminal is on the left for V > 0', () => {
  assert.equal(batteryPolarity(0.8), 'left');
  assert.equal(batteryPolarity(-0.8), 'right');
  assert.equal(batteryPolarity(0), null);
});

test('the battery is wired to contacts at the two ends, its signs on the correct sides, and flips across 0', () => {
  const pos = batteryScene(at, 1.2, look);
  assert.equal(pos.plus, 'left');
  assert.equal(pos.on, true);
  assert.deepEqual(pos.contacts.map((c) => [c.side, c.sign]), [['left', '+'], ['right', '−']]);
  assert.ok(pos.contacts[0].x1 <= at.L && pos.contacts[1].x0 >= at.R, 'contacts at the ends, outside the slab');
  // The cell's long (+) plate faces the + contact.
  const plate = (s, kind) => s.cell.plates.find((p) => p.kind === kind);
  assert.ok(plate(pos, 'long').x < plate(pos, 'short').x);
  assert.ok(pos.label.text.includes('1.20 V'), pos.label.text);

  const neg = batteryScene(at, -1.2, look);
  assert.equal(neg.plus, 'right');
  assert.deepEqual(neg.contacts.map((c) => c.sign), ['−', '+']);
  assert.ok(plate(neg, 'long').x > plate(neg, 'short').x);
});

test('at 0 V the battery is off: no signs, and the label says so', () => {
  const off = batteryScene(at, 0, look);
  assert.equal(off.on, false);
  assert.equal(off.plus, null);
  assert.deepEqual(off.contacts.map((c) => c.sign), [null, null]);
  assert.match(off.label.text, /0 V/);
  assert.doesNotThrow(() => JSON.stringify(off));
});

test('on a narrow slab the "V = …" label moves past the right contact, then to the caller\'s spare line', () => {
  const measure = () => 80; // px
  const key = { x: 8, y: 140 };
  const wide = batteryScene(at, 0.8, look, { measure, maxX: 600, key });
  assert.equal(wide.label.place, 'cell');
  assert.ok(wide.label.x > wide.cell.x && wide.label.x + 80 <= at.R);

  const narrow = { ...at, R: 178 };
  const outside = batteryScene(narrow, 0.8, look, { measure, maxX: 276, key });
  assert.equal(outside.label.place, 'outside');
  assert.ok(outside.label.x > outside.contacts[1].x1);
  assert.ok(outside.label.x + 80 <= 276);

  const key2 = batteryScene({ ...at, R: 56 }, 0.8, look, { measure, maxX: 106, key });
  assert.deepEqual([key2.label.place, key2.label.x, key2.label.y], ['key', 8, 140]);
});
