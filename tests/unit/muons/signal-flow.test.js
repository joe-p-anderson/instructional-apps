import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flowAt, makeRoom, pointAlong, schedule } from '../../../tools/muons/signal-flow.js';

// The schematic's signal flow (after the paper's Fig. 2), as plain data: which legs each pulse
// runs and when, and what the schematic shows at a given moment.

const legsOf = (segs, pulse) => segs.filter((s) => s.pulse === pulse).map((s) => s.leg);

test('a decay sends the start pulse to the trigger and the vertical input, and only the decay pulse to the register', () => {
  const segs = schedule('decay', 0);
  assert.deepEqual(new Set(legsOf(segs, 'start')), new Set(['muon', 'pm', 'trigger', 'delay']));
  assert.deepEqual(new Set(legsOf(segs, 'decay')), new Set(['pm', 'trigger', 'delay', 'count']));
});

test('a false pulse is a second muon: it runs both branches and reaches the register', () => {
  const segs = schedule('false', 0);
  assert.deepEqual(new Set(legsOf(segs, 'false')), new Set(['muon', 'pm', 'trigger', 'delay', 'count']));
});

test('a through-going muon (most live traces) sends only its start pulse down both branches, never to the register', () => {
  const segs = schedule('through', 0);
  assert.deepEqual(new Set(segs.map((s) => s.pulse)), new Set(['start']));
  assert.deepEqual(new Set(legsOf(segs, 'start')), new Set(['muon', 'pm', 'trigger', 'delay']));
});

test('each leg starts where the one feeding it ends', () => {
  const segs = schedule('decay', 1000);
  const end = (pulse, leg) => { const s = segs.find((x) => x.pulse === pulse && x.leg === leg); return s.t0 + s.dur; };
  const start = (pulse, leg) => segs.find((x) => x.pulse === pulse && x.leg === leg).t0;
  assert.equal(start('start', 'muon'), 1000);
  assert.equal(start('start', 'pm'), end('start', 'muon'));
  assert.equal(start('start', 'trigger'), end('start', 'pm'));
  assert.equal(start('start', 'delay'), end('start', 'pm'));
  assert.equal(start('decay', 'count'), end('decay', 'delay'));
  assert.ok(start('decay', 'pm') > start('start', 'pm'), 'the decay electron comes after the muon stops');
});

test('the scintillator flashes when the muon reaches it, and the schematic is still once every pulse is through', () => {
  const segs = schedule('decay', 0);
  const muon = segs.find((s) => s.leg === 'muon');
  assert.equal(flowAt(segs, 0).flash, false);
  assert.equal(flowAt(segs, muon.dur + 1).flash, true);
  const mid = flowAt(segs, muon.dur / 2);
  assert.deepEqual(mid.dots.map((d) => [d.leg, d.f]), [['muon', 0.5]]);
  const last = Math.max(...segs.map((s) => s.t0 + s.dur));
  const after = flowAt(segs, last + 1000);
  assert.deepEqual(after, { dots: [], flash: false, trigger: false, count: false, busy: false });
});

test('the counting PM lights only while a pulse runs up to the register', () => {
  const segs = schedule('decay', 0);
  const count = segs.find((s) => s.leg === 'count');
  const trig = segs.find((s) => s.leg === 'trigger');
  assert.equal(flowAt(segs, trig.t0 + trig.dur + 1).trigger, true);
  assert.equal(flowAt(segs, count.t0 - 1).count, false);
  assert.equal(flowAt(segs, count.t0 + 1).count, true);
});

test('pointAlong walks a polyline by length', () => {
  const poly = [[0, 0], [10, 0], [10, 30]];
  assert.deepEqual(pointAlong(poly, 0), [0, 0]);
  assert.deepEqual(pointAlong(poly, 0.25), [10, 0]);
  assert.deepEqual(pointAlong(poly, 0.5), [10, 10]);
  assert.deepEqual(pointAlong(poly, 1), [10, 30]);
  assert.deepEqual(pointAlong(poly, 2), [10, 30]);
});

test('with the wires full, a decay or false pulse always shows: the oldest pulse of any kind makes room', () => {
  const full = Array.from({ length: 4 }, (_, i) => ({ kind: i % 2 ? 'false' : 'decay', n: i }));
  assert.deepEqual(makeRoom(full, 'decay', 4).map((f) => f.n), [1, 2, 3]);
  assert.deepEqual(makeRoom(full, 'false', 4).map((f) => f.n), [1, 2, 3]);
  // A through-going muon is left off instead (null: don't show it).
  assert.equal(makeRoom(full, 'through', 4), null);
  // Room to spare: nothing goes.
  assert.deepEqual(makeRoom(full.slice(0, 2), 'through', 4).map((f) => f.n), [0, 1]);
});
