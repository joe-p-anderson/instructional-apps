// framework/v1/play.js: the shared play loops, run against a stubbed requestAnimationFrame and
// performance.now(), so each animation frame is one call to frames.run(timestamp).
import { test, beforeEach, afterEach, mock } from 'node:test';
import assert from 'node:assert/strict';
import { playFor, playLoop } from '../../../framework/v1/play.js';

/** A stand-in for the browser's frame queue: run(now) fires every callback pending, at `now`. */
function stubFrames() {
  let next = 1;
  let pending = new Map();
  const frames = {
    run(now) {
      const due = pending;
      pending = new Map();
      for (const cb of due.values()) cb(now);
    },
    pending: () => pending.size,
  };
  globalThis.requestAnimationFrame = (cb) => { const id = next++; pending.set(id, cb); return id; };
  globalThis.cancelAnimationFrame = (id) => { pending.delete(id); };
  return frames;
}

let frames;
beforeEach(() => { frames = stubFrames(); });
afterEach(() => {
  delete globalThis.requestAnimationFrame;
  delete globalThis.cancelAnimationFrame;
  mock.restoreAll();
});

test('playLoop ticks every frame with dt in seconds, 0 on the first frame and clamped to maxDt', () => {
  const ticks = [];
  const loop = playLoop((dt, now) => { ticks.push([dt, now]); }, { maxDt: 0.1 });
  loop.start();
  frames.run(1000);
  frames.run(1016);
  frames.run(1066);
  frames.run(2000); // a long gap: clamped
  assert.deepEqual(ticks.map(([dt, now]) => [Math.round(dt * 1000) / 1000, now]),
    [[0, 1000], [0.016, 1016], [0.05, 1066], [0.1, 2000]]);
});

test('playLoop ends when tick returns false, and running() is true until then, during tick included', () => {
  const seen = [];
  const loop = playLoop(() => { seen.push(loop.running()); return seen.length < 3; });
  assert.equal(loop.running(), false);
  loop.start();
  assert.equal(loop.running(), true);
  for (let i = 0; i < 5; i++) frames.run(i * 16);
  assert.deepEqual(seen, [true, true, true]);
  assert.equal(loop.running(), false);
  assert.equal(frames.pending(), 0);
});

test('playLoop stop() ends it with no further tick, from outside or inside tick', () => {
  let n = 0;
  const loop = playLoop(() => { n += 1; });
  loop.start();
  frames.run(0);
  loop.stop();
  assert.equal(loop.running(), false);
  frames.run(16);
  assert.equal(n, 1);

  let m = 0;
  const inner = playLoop(() => { m += 1; inner.stop(); });
  inner.start();
  frames.run(0);
  frames.run(16);
  assert.equal(m, 1);
  assert.equal(inner.running(), false);
  assert.equal(frames.pending(), 0);
});

test('a tick that throws does not end playLoop: the error surfaces and the loop runs on', () => {
  let n = 0;
  const loop = playLoop(() => { n += 1; if (n === 1) throw new Error('draw failed'); });
  loop.start();
  assert.throws(() => frames.run(0), /draw failed/);
  assert.equal(loop.running(), true);
  frames.run(16);
  assert.equal(n, 2);
});

test('playLoop start() while running restarts it cleanly: one chain, dt 0 again, no stale frame', () => {
  const dts = [];
  const loop = playLoop((dt) => { dts.push(dt); });
  loop.start();
  frames.run(0);
  frames.run(50);
  loop.start(); // the frame pending from the first start must never tick
  assert.equal(frames.pending(), 1);
  frames.run(90);
  frames.run(100);
  assert.deepEqual(dts.map((d) => Math.round(d * 1000)), [0, 50, 0, 10]);
  assert.equal(loop.running(), true);
});

test('playLoop start() from inside tick restarts it with one chain', () => {
  let n = 0;
  const loop = playLoop(() => { n += 1; if (n === 2) loop.start(); });
  loop.start();
  frames.run(0);
  frames.run(16);
  assert.equal(frames.pending(), 1);
  frames.run(32);
  assert.equal(n, 3);
  assert.equal(loop.running(), true);
});

/** performance.now() reads `clock.now`, in ms. */
function stubClock(start = 0) {
  const clock = { now: start };
  mock.method(performance, 'now', () => clock.now);
  return clock;
}

test('playFor reports the fraction of its length elapsed on wall-clock time, then onDone once at f = 1', () => {
  const clock = stubClock(5000);
  const fs = [];
  let done = 0;
  playFor(2, { onFrame: (f) => fs.push(f), onDone: () => { done += 1; } });
  for (const t of [5000, 5500, 6000]) { clock.now = t; frames.run(t); }
  assert.equal(done, 0);
  clock.now = 9000; frames.run(9000); // a slow or hidden page: f still stops at 1
  assert.deepEqual(fs, [0, 0.25, 0.5, 1]);
  assert.equal(done, 1);
  assert.equal(frames.pending(), 0);
  frames.run(9100);
  assert.equal(done, 1);
});

test('playFor times from the call, on the clock, not from the first frame stamp', () => {
  const clock = stubClock(0);
  const fs = [];
  playFor(1, { onFrame: (f) => fs.push(f), onDone: () => {} });
  clock.now = 500;
  frames.run(123456); // the frame timestamp is ignored
  assert.deepEqual(fs, [0.5]);
});

test('playFor stop() ends it early without onDone, even from inside onFrame', () => {
  const clock = stubClock(0);
  let frameCalls = 0; let done = 0;
  const p = playFor(1, { onFrame: () => { frameCalls += 1; }, onDone: () => { done += 1; } });
  clock.now = 100; frames.run(100);
  p.stop();
  clock.now = 2000; frames.run(2000);
  assert.equal(frameCalls, 1);
  assert.equal(done, 0);

  let calls = 0;
  const q = playFor(1, { onFrame: () => { calls += 1; q.stop(); }, onDone: () => { done += 1; } });
  clock.now = 3000; frames.run(3000); // f = 1, but onFrame stopped it first
  clock.now = 4000; frames.run(4000);
  assert.equal(calls, 1);
  assert.equal(done, 0);
  assert.equal(frames.pending(), 0);
});
