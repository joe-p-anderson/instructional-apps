import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveTraces } from '../../../tools/muons/live.js';

// The live trace stream, with an injected random source (a seeded mulberry32).
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The stream as the Tool reads it: one short slice of wall-clock time after another. */
function stream({ site, layers, seconds, step = 0.05, random }) {
  const out = [];
  for (let from = 0; from < seconds - 1e-9; from += step) {
    out.push(...liveTraces({ site, layers, from, to: Math.min(seconds, from + step), random }));
  }
  return out;
}

const within = (x, want, tol, what) => assert.ok(Math.abs(x - want) <= tol * want, `${what}: ${x} vs ${want} (±${tol * 100}%)`);

test('each slice gives traces in wall-clock order inside it, each a through-going muon, a decay or a false pulse', () => {
  const random = seeded(3);
  let last = 10;
  const traces = liveTraces({ site: 'summit', layers: 10, from: 10, to: 20, random });
  assert.ok(traces.length > 100);
  for (const tr of traces) {
    assert.ok(tr.wall >= last && tr.wall < 20, `wall ${tr.wall}`);
    last = tr.wall;
    assert.ok(['through', 'decay', 'false'].includes(tr.kind), tr.kind);
    if (tr.kind !== 'through') {
      assert.ok(tr.t >= 0 && tr.t <= 8.5, `t ${tr.t}`);
      assert.ok(tr.depth >= 0.6 && tr.depth <= 3.0, `depth ${tr.depth}`);
    }
  }
  assert.deepEqual(liveTraces({ site: 'summit', layers: 10, from: 10, to: 20, random: seeded(3) }), traces);
});

test('traces come at the through-going rate: about 21/s at the summit and 19/s at Cambridge', () => {
  const seconds = 4000;
  within(stream({ site: 'summit', layers: 10, seconds, random: seeded(11) }).length / seconds, 21, 0.02, 'summit /s');
  within(stream({ site: 'cambridge', layers: 6, seconds, random: seeded(12) }).length / seconds, 19, 0.02, 'Cambridge /s');
});

test('a decay double pulse shows about as often as the Exposure rate implies (563/h at the summit under 10 layers)', () => {
  const seconds = 30000;
  const traces = stream({ site: 'summit', layers: 10, seconds, random: seeded(5) });
  const counted = traces.filter((tr) => tr.kind === 'decay' && tr.t >= 0.5 && tr.t <= 8.5).length;
  within(counted / seconds * 3600, 563, 0.06, 'counted decays /h');
  // and a few more show before the mask edge, which the Exposure's mask would hide
  assert.ok(traces.some((tr) => tr.kind === 'decay' && tr.t < 0.5));
  // false pulses: a second muon within the 8 µs window, 21 × 21 × 8 µs per second (12.7/h)
  const falses = traces.filter((tr) => tr.kind === 'false').length;
  within(falses / seconds * 3600, 21 * 21 * 8e-6 * 3600, 0.25, 'false pulses /h');
});
