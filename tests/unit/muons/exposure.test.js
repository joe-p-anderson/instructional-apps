import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateExposure } from '../../../tools/muons/exposure.js';

// The Exposure generator, with an injected random source (a seeded mulberry32, so every run of
// these tests sees the same numbers).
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

const summit = (minutes, random, extra = {}) => generateExposure({ site: 'summit', layers: 10, minutes, random, ...extra });

test('the same random source gives the same Exposure, and fresh randomness a different one', () => {
  const a = summit(10, seeded(7));
  const b = summit(10, seeded(7));
  assert.deepEqual(a, b);
  assert.ok(a.events.length > 0);
  assert.notDeepEqual(summit(10, seeded(8)).events, a.events);
});

test('events come in wall-clock order inside the Exposure, each with a decay time and a kind; the counter total counts them', () => {
  const ex = summit(5, seeded(1));
  assert.equal(ex.counter, ex.events.length);
  let last = 0;
  for (const e of ex.events) {
    assert.ok(e.wall >= last && e.wall <= 300, `wall ${e.wall}`);
    last = e.wall;
    assert.ok(Number.isFinite(e.t));
    assert.ok(['decay', 'false'].includes(e.kind));
  }
});

/** Many Exposures' events, pooled. */
function pooled(n, minutes, random, extra) {
  const all = [];
  let counts = 0;
  for (let i = 0; i < n; i += 1) { const ex = summit(minutes, random, extra); all.push(...ex.events); counts += ex.counter; }
  return { all, counts };
}

test('no event falls behind the mask (before 0.5 µs) or after the sweep ends (8.5 µs)', () => {
  const { all } = pooled(40, 10, seeded(2));
  assert.ok(all.length > 3000);
  for (const e of all) assert.ok(e.t >= 0.5 && e.t <= 8.5, `t = ${e.t}`);
});

test('over many Exposures the mean count matches the rate × length: 563/h of decays plus the false pulses', () => {
  // 400 ten-minute Exposures: about 38 000 counts, so the mean is good to about 0.5%.
  const { all, counts } = pooled(400, 10, seeded(3));
  const decays = all.filter((e) => e.kind === 'decay').length;
  const hours = (400 * 10) / 60;
  const close = (a, b, tol) => assert.ok(Math.abs(a - b) <= tol * b, `${a} vs ${b}`);
  close(decays / hours, 563, 0.02);
  close(counts / hours, 563 + 21 * 21 * 8e-6 * 3600, 0.02);
});

/** The maximum-likelihood lifetime of an exponential seen only between 0.5 and 8.5 µs. */
function fitLifetime(times) {
  const mean = times.reduce((s, t) => s + (t - 0.5), 0) / times.length;
  // For a window of width W = 8 µs, the truncated mean is τ − W/(e^{W/τ} − 1); solve by bisection.
  let lo = 0.5; let hi = 10;
  for (let i = 0; i < 100; i += 1) {
    const tau = (lo + hi) / 2;
    if (tau - 8 / Math.expm1(8 / tau) > mean) hi = tau; else lo = tau;
  }
  return (lo + hi) / 2;
}

test('true decays fit a lifetime of about 2.1 µs (μ⁻ capture in the plastic); with no capture, 2.197 µs', () => {
  const decayTimes = (extra) => pooled(400, 10, seeded(4), extra).all.filter((e) => e.kind === 'decay').map((e) => e.t);
  // About 37 000 decays: the fitted lifetime is good to about ±0.012 µs.
  const tau = fitLifetime(decayTimes());
  assert.ok(Math.abs(tau - 2.12) < 0.03, `τ = ${tau}`);
  const free = fitLifetime(decayTimes({ captureFraction: 0 }));
  assert.ok(Math.abs(free - 2.197) < 0.03, `τ = ${free} with no capture`);
});

test('false pulses are about 2½% of the summit counts and spread evenly over the visible window', () => {
  const { all, counts } = pooled(400, 10, seeded(5));
  const falses = all.filter((e) => e.kind === 'false');
  const share = falses.length / counts;
  assert.ok(share > 0.018 && share < 0.03, `false share ${share}`);
  // Uniform over 0.5–8.5 µs: each 2-µs quarter holds about a quarter of them (about 210 each).
  const quarters = [0, 0, 0, 0];
  for (const e of falses) quarters[Math.min(3, Math.floor((e.t - 0.5) / 2))] += 1;
  for (const q of quarters) assert.ok(Math.abs(q - falses.length / 4) < 4 * Math.sqrt(falses.length / 4), `quarters ${quarters}`);
});
