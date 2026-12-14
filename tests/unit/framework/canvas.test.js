// framework/v1/canvas.js: the parts of the shared canvas plumbing that run without a real canvas.
// prepCanvas, the snapshots and redrawOnResize need a browser; the visual and display-fit e2e specs
// cover them through every Tool's Displays.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fontOf, label, lineHeightOf } from '../../../framework/v1/canvas.js';

const colors = (size) => ({ font: { size, family: 'Georgia, serif' } });

test('fontOf is the plot font, never below the 13 px Display text floor', () => {
  assert.equal(fontOf(colors(15)), '15px Georgia, serif');
  assert.equal(fontOf(colors(11)), '13px Georgia, serif');
});

test('lineHeightOf is 1.3 lines of that font, floor included', () => {
  assert.equal(lineHeightOf(colors(20)), 26);
  assert.equal(lineHeightOf(colors(10)), 13 * 1.3);
});

/** A 2-D context stand-in: every character is 6 px wide, and fillText calls are recorded. */
function stubContext() {
  const ctx = {
    font: '10px sans-serif', fillStyle: '#000', textAlign: 'start', textBaseline: 'alphabetic',
    drawn: [], saved: [],
    measureText: (s) => ({ width: s.length * 6 }),
    fillText(s, x, y) { ctx.drawn.push({ s, x, y, font: ctx.font, color: ctx.fillStyle, align: ctx.textAlign, baseline: ctx.textBaseline }); },
    save() { ctx.saved.push({ font: ctx.font, fillStyle: ctx.fillStyle, textAlign: ctx.textAlign, textBaseline: ctx.textBaseline }); },
    restore() { Object.assign(ctx, ctx.saved.pop()); },
  };
  return ctx;
}

test('label centres its text on x, in the given font and colour, and leaves the context as it was', () => {
  const ctx = stubContext();
  label(ctx, 'abcd', 100, 50, { color: '#123', font: '14px serif', W: 300 }); // 24 px wide
  assert.deepEqual(ctx.drawn, [{ s: 'abcd', x: 88, y: 50, font: '14px serif', color: '#123', align: 'left', baseline: 'middle' }]);
  assert.equal(ctx.font, '10px sans-serif');
  assert.equal(ctx.textAlign, 'start');
});

test('label slides text that would cross an edge back inside [pad, W − pad]', () => {
  const ctx = stubContext();
  label(ctx, 'abcd', 2, 0, { color: '#000', W: 300 }); // would start at −10
  label(ctx, 'abcd', 298, 0, { color: '#000', align: 'left', W: 300 }); // would end at 322
  label(ctx, 'abcd', 290, 0, { color: '#000', align: 'right', W: 300, pad: 20 }); // 266 to 290, past 280
  assert.deepEqual(ctx.drawn.map((d) => d.x), [4, 272, 256]);
});
