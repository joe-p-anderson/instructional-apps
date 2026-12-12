// Particle Accelerators Tool: the Quadrupole Mode's optics (pure, no DOM). Re-exported by
// engine.js. Thin lenses and drifts, in x and y; SI units (m, rad, T, T/m, kg·m/s, C).
//
//   quadFocalLength(p, q, g, ℓ) -> f = p/(|q g| ℓ)
//   quadField(g, x, y) -> { Bx, By } = g(y, x);  quadForce(q, v, g, x, y) -> { Fx, Fy } = qvg(−x, y)
//   quadrupole({ particle, relativistic, K (eV), g (T/m, quad 1's, signed), l, pair, d }) -> model:
//     beam (kinematics state), p, f, l, d (null for one quad),
//     quads [{ n, z, g, kx (1/f in x), type }]: quad 1 at QUAD_Z1, a pair's quad 2 d further on
//       with −g. type is beam-relative: F (focus x) when qg > 0, else D.
//     lattice 'F', 'D', 'FD' or 'DF' (beam-relative); polarity, the sign of quad 1's g (the magnet)
//     transfer(z) -> { x, y } 2×2 matrices from z = 0 (quads at or before z included)
//     sigma(z, { sigma, sigmaP } = QUAD_BEAM) -> { x, y } rms sizes of an uncorrelated entering beam
//     foci { x, y }: where a parallel ray crosses the axis past the last quad (m past it), or null
//     fTotal, focalPoint: f²/d (1/f_total = d/f²) and the overall focal point, f²/d past quad 2;
//       null for one quad. focusesBoth: a pair with d < f (true) or d ≥ f (false); null for one quad
//     zEnd: the side view's end, QUAD_VIEW.scale × the farthest focus past the last quad, kept
//       within QUAD_VIEW.min … max past it
//     stops [{ name, z, strong? }]: Entrance, Quad 1, Quad 2, then the x focus, the Strong focus
//       (f²/d, strong: true, only while d < f) and the y focus in z order, each only within the
//       view; one quad: Entrance, Quad 1, its focus, Exit (zEnd)
//   quadCloud({ n, seed, sigma, sigmaP }) -> [{ x, xp, y, yp }]   seeded Gaussian, uncorrelated
//   quadTransport(cloud, { x, y }) -> the cloud through those matrices
//   quadMoments(cloud) -> { x, y } second moments [[<x²>, <xx′>], [<xx′>, <x′²>]]
//   quadTimeline(model) -> { duration, zAt(t), tAt(z), inQuad(z) }   the cloud's playback

import { kinematics } from './kinematics.js';

export const QUAD_Z1 = 0.5; // m, where quad 1 sits
export const QUAD_VIEW = Object.freeze({ min: 1.5, max: 12, scale: 1.2 }); // m past the last quad
export const QUAD_BEAM = Object.freeze({ sigma: 0.004, sigmaP: 0.00025 }); // rms size (m) and angle (rad) in x and y

/** f = p/(|q| |g| ℓ), in m, for a beam of momentum p (kg·m/s) and charge q (C). */
export const quadFocalLength = (p, q, g, l) => p / Math.abs(q * g * l);

/** The field of a quad of gradient g (T/m) at (x, y) (m): B = g(y, x). */
export const quadField = (g, x, y) => ({ Bx: g * y, By: g * x });

/** The force on a charge q moving at v along +z: F = qv ẑ × B = qvg(−x, y). */
export const quadForce = (q, v, g, x, y) => ({ Fx: -q * v * g * x, Fy: q * v * g * y });

const mul = (a, b) => [
  [a[0][0] * b[0][0] + a[0][1] * b[1][0], a[0][0] * b[0][1] + a[0][1] * b[1][1]],
  [a[1][0] * b[0][0] + a[1][1] * b[1][0], a[1][0] * b[0][1] + a[1][1] * b[1][1]],
];
const drift = (L) => [[1, L], [0, 1]];
const lens = (inverseF) => [[1, 0], [-inverseF, 1]];

export function quadrupole({ particle, relativistic, K, g, l, pair, d }) {
  const kin = kinematics(particle, relativistic);
  const beam = kin.fromK(K);
  const { q } = kin.particle;
  const f = quadFocalLength(beam.p, q, g, l);
  // 1/f in x is qgℓ/p: positive (F) focuses x, and y always sees the opposite.
  const quads = (pair ? [g, -g] : [g]).map((gi, i) => {
    const kx = (q * gi * l) / beam.p;
    return { n: i + 1, z: QUAD_Z1 + i * d, g: gi, kx, type: kx > 0 ? 'F' : 'D' };
  });

  /** The transfer matrices from z = 0 to z (quads at or before z included). */
  function transfer(z) {
    let x = [[1, 0], [0, 1]];
    let y = x;
    let at = 0;
    for (const quad of quads) {
      if (quad.z > z) break;
      x = mul(lens(quad.kx), mul(drift(quad.z - at), x));
      y = mul(lens(-quad.kx), mul(drift(quad.z - at), y));
      at = quad.z;
    }
    return { x: mul(drift(z - at), x), y: mul(drift(z - at), y) };
  }

  /** rms sizes (m) at z of a beam that enters uncorrelated with rms size sigma and angle sigmaP. */
  function sigma(z, { sigma: s0, sigmaP: sp } = QUAD_BEAM) {
    const T = transfer(z);
    const rms = (M) => Math.hypot(M[0][0] * s0, M[0][1] * sp);
    return { x: rms(T.x), y: rms(T.y) };
  }

  // Where a parallel ray crosses the axis past the last quad, in each plane (null if it doesn't).
  const last = quads.at(-1);
  const focusPast = (M) => (M[0][0] > 0 && M[1][0] < 0 ? M[0][0] / -M[1][0] : null);
  const T = transfer(last.z);
  const foci = { x: focusPast(T.x), y: focusPast(T.y) };
  const fTotal = pair ? (f * f) / d : null;

  const focusesBoth = pair ? foci.x !== null && foci.y !== null : null;

  // The side view: 1.2× the farthest focus past the last quad, 1.5 m to 12 m past it.
  const farthest = Math.max(foci.x ?? 0, foci.y ?? 0);
  const zEnd = last.z + Math.min(QUAD_VIEW.max, Math.max(QUAD_VIEW.min, QUAD_VIEW.scale * farthest));

  // The stops the cloud steps through, in order along z; a focus past the view has none.
  const stops = [{ name: 'Entrance', z: 0 }, ...quads.map((quad) => ({ name: `Quad ${quad.n}`, z: quad.z }))];
  const after = [
    { name: 'x focus', at: foci.x },
    { name: 'y focus', at: foci.y },
    { name: 'Strong focus (f²/d)', at: focusesBoth ? fTotal : null, strong: true },
  ].filter((s) => s.at !== null && last.z + s.at <= zEnd)
    .map(({ name, at, strong }) => ({ name, z: last.z + at, ...(strong ? { strong } : {}) }))
    .sort((a, b) => a.z - b.z);
  stops.push(...after);
  if (!pair) stops.push({ name: 'Exit', z: zEnd });

  return {
    beam, p: beam.p, f, l, d: pair ? d : null, quads, transfer, sigma, foci, fTotal, focalPoint: fTotal, zEnd, stops,
    lattice: quads.map((quad) => quad.type).join(''),
    polarity: Math.sign(g),
    focusesBoth, // a pair focuses both planes past quad 2 only while d < f; null for one quad
  };
}

/** A seeded Gaussian cloud of n particles { x, xp, y, yp } (m, rad), uncorrelated. */
export function quadCloud({ n = 400, seed = 7, sigma = QUAD_BEAM.sigma, sigmaP = QUAD_BEAM.sigmaP } = {}) {
  let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; // Park–Miller, never 0
  const uniform = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
  return Array.from({ length: n }, () => ({ x: normal() * sigma, xp: normal() * sigmaP, y: normal() * sigma, yp: normal() * sigmaP }));
}

/** The cloud moved through transfer matrices { x, y } (as model.transfer(z) gives them). */
export const quadTransport = (cloud, { x: X, y: Y }) => cloud.map((p) => ({
  x: X[0][0] * p.x + X[0][1] * p.xp, xp: X[1][0] * p.x + X[1][1] * p.xp,
  y: Y[0][0] * p.y + Y[0][1] * p.yp, yp: Y[1][0] * p.y + Y[1][1] * p.yp,
}));

/** The cloud's second moments about the axis in each plane: [[<x²>, <xx′>], [<xx′>, <x′²>]]. */
export function quadMoments(cloud) {
  const n = cloud.length;
  const plane = (a, b) => {
    let aa = 0; let ab = 0; let bb = 0;
    for (const p of cloud) { aa += p[a] * p[a]; ab += p[a] * p[b]; bb += p[b] * p[b]; }
    return [[aa / n, ab / n], [ab / n, bb / n]];
  };
  return { x: plane('x', 'xp'), y: plane('y', 'yp') };
}

export const QUAD_TIMELINE = Object.freeze({ duration: 5, slow: 0.15 }); // s across the view at 1×; speed inside a quad

/**
 * The cloud's playback along z, the same for every particle and energy: it crosses the whole
 * view in `duration` s at 1×, moving at `slow` of its drift speed inside each quad (ℓ wide, or
 * at least 2.4 % of the view so a short quad still reads). quadTimeline(model) ->
 * { duration, zAt(t), tAt(z), inQuad(z) -> the quad the cloud is in at z, or null }.
 */
export function quadTimeline(model, { duration, slow } = QUAD_TIMELINE) {
  const { zEnd, quads } = model;
  const half = Math.max(model.l / 2, zEnd * 0.012);
  // Slow zones, clipped to the view and merged where they overlap.
  const zones = [];
  for (const quad of quads) {
    const a = Math.max(0, quad.z - half); const b = Math.min(zEnd, quad.z + half);
    if (zones.length && a <= zones.at(-1)[1]) zones.at(-1)[1] = Math.max(zones.at(-1)[1], b);
    else zones.push([a, b]);
  }
  const segments = []; // [z0, z1, relative speed]
  let at = 0;
  for (const [a, b] of zones) {
    if (a > at) segments.push([at, a, 1]);
    segments.push([a, b, slow]);
    at = b;
  }
  if (at < zEnd) segments.push([at, zEnd, 1]);
  const u = segments.reduce((sum, [a, b, k]) => sum + (b - a) / k, 0) / duration; // drift speed, m/s
  const clampZ = (z) => Math.min(zEnd, Math.max(0, z));

  function tAt(z) {
    const zc = clampZ(z);
    let t = 0;
    for (const [a, b, k] of segments) {
      if (zc <= a) break;
      t += (Math.min(zc, b) - a) / (k * u);
    }
    return t;
  }
  function zAt(t) {
    if (!(t > 0)) return 0;
    let left = t;
    for (const [a, b, k] of segments) {
      const span = (b - a) / (k * u);
      if (left <= span) return a + left * k * u;
      left -= span;
    }
    return zEnd;
  }
  const inQuad = (z) => quads.find((quad) => Math.abs(z - quad.z) <= half) ?? null;
  return { duration, zAt, tAt, inQuad };
}
