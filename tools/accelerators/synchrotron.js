// Particle Accelerators Tool: the synchrotron (pure, no DOM). Re-exported by engine.js.
//
// The ring: N_ARCS bending arcs of bending radius ρ joined by field-free straights of
// STRAIGHT_PER_RHO·ρ each, so the design circumference is C = 2πρ + 5.6ρ; one RF cavity in a
// straight gives ΔK = qV sin φ per turn (harmonic number 1, crest at φ = +90°).
//
//   circumference(rho, r = rho) -> the path length of one turn when the arcs have radius r (m)
//   runSynchrotron({ particle, rho, Kinj, V, rampB, rampF, Bmax, relativistic, coarse })
//       rho (m), Kinj (eV), V (cavity volts), Bmax (T, where the ramp ends), coarse: 'auto'
//       (default), true or false (see below).
//     -> { samples, outcome: { id, n, K }, turns, tEnd (s), Ktarget (eV, where B needed = Bmax),
//          B0 and f0 (at injection), gainMax (eV per turn on crest), circumference (m), rho,
//          wall (m), coarse (whether coarse steps were used) }
//     Each sample is one turn n (a sample of the turns when there are many, always ending on the
//     last): { n, t (s, at the start of turn n), K (eV), K_mc2, beta, gamma, fasterThanLight,
//       B and Bneeded (T; needed = p/qρ), fRF, fNeeded (= v/C) and fOrbit (Hz), r (orbit radius
//       in the arcs, m), x (beam position r − ρ from the pipe's centreline, m), phi (RF phase at
//       the cavity, ° in −180…+180), gain (eV this turn), Knoloss (K_inj + n·qV, every turn on
//       crest with no losses) }.
//     Ramp B on: B = p/qρ, so r = ρ. Off: B stays at its injection value, so r = p/qB grows.
//     Ramp f on: f_RF follows the beam's revolution frequency f_orbit = v / circumference(ρ, r),
//       which is the needed v/C while B ramps too (r = ρ); with B frozen it keeps the beam on
//       crest as its orbit drifts out, so that failure is the wall alone. Off: f_RF stays at its
//       injection value. Either way the phase moves by 2π(f_RF/f_orbit − 1) a turn.
//     Outcomes, checked at the start of each turn in this order: 'injectedAboveTarget' (B_max is
//       below the injection field), 'hitWall' (|x| reached the pipe's half-width), 'reachedTarget'
//       (K reached Ktarget: B needed reached B_max), 'lostPhase' (sin φ ≤ 0, so the cavity no
//       longer accelerates), 'stopped' (the step limit, a safeguard).
//     Coarse step: with COARSE_FROM turns or more (estimated from injection to target, or reached
//       while running), many turns are taken per step, each step evaluating K, φ and 1/f_orbit at
//       the middle of its turns, so k = 1 is exactly one turn. Steps are sized so K, φ and x
//       change smoothly between them. coarse: true forces it from the start; false never uses it.
//
// Room for radiation (ticket 09): the per-turn energy change is gain − loss, with loss 0 here.

import { E_CHARGE, kinematics } from './kinematics.js';

export const N_ARCS = 8;
export const STRAIGHT_PER_RHO = 0.7;
export const PIPE_HALF_WIDTH = 0.03; // m
export const COARSE_FROM = 1e6; // turns
const MAX_SAMPLES = 4000; // samples kept are between MAX_SAMPLES and 2·MAX_SAMPLES
const MAX_STEPS = 200000;
const PHASE_STEP = 0.01; // rad of slip per coarse step, at most
const X_STEP = PIPE_HALF_WIDTH / 15; // m of orbit drift per coarse step, at most

export const circumference = (rho, r = rho) => 2 * Math.PI * r + N_ARCS * STRAIGHT_PER_RHO * rho;

const wrapDeg = (rad) => {
  let d = ((rad * 180) / Math.PI) % 360;
  if (d > 180) d -= 360;
  if (d <= -180) d += 360;
  return d;
};

export function runSynchrotron({ particle, rho, Kinj, V, rampB = true, rampF = true, Bmax, relativistic = false, coarse = 'auto' }) {
  const kin = kinematics(particle, relativistic);
  const qAbs = Math.abs(kin.particle.q);
  const gainMax = (qAbs / E_CHARGE) * V; // eV per turn on crest
  const C0 = circumference(rho);
  const BneededOf = (s) => s.p / (qAbs * rho);
  const inj = kin.fromK(Kinj);
  const B0 = BneededOf(inj);
  const f0 = inj.v / C0;
  const Ktarget = kin.fromP(Bmax * qAbs * rho).K;
  const lossOf = () => 0; // radiation: ticket 09

  /** The ring's state for a beam of energy K at phase phi (rad). */
  const at = (K, phi) => {
    const s = kin.fromK(K);
    const Bneeded = BneededOf(s);
    const B = rampB ? Bneeded : B0;
    const r = rampB ? rho : (rho * Bneeded) / B0;
    const fOrbit = s.v / circumference(rho, r);
    const fNeeded = s.v / C0;
    const fRF = rampF ? fOrbit : f0; // the ramp follows the beam round its actual orbit
    return { s, B, Bneeded, r, x: r - rho, fOrbit, fNeeded, fRF, slip: 2 * Math.PI * (fRF / fOrbit - 1), gain: gainMax * Math.sin(phi) };
  };

  const outcomeOf = (n, K, phi, st) => {
    if (n === 0 && Kinj >= Ktarget) return 'injectedAboveTarget';
    if (Math.abs(st.x) >= PIPE_HALF_WIDTH) return 'hitWall';
    if (K >= Ktarget) return 'reachedTarget';
    if (!(Math.sin(phi) > 0) || !(K > 0)) return 'lostPhase';
    return null;
  };

  const record = (n, t, K, phi, st) => ({
    n, t, K, K_mc2: st.s.K_mc2, beta: st.s.beta, gamma: st.s.gamma, fasterThanLight: st.s.fasterThanLight,
    B: st.B, Bneeded: st.Bneeded, fRF: st.fRF, fNeeded: st.fNeeded, fOrbit: st.fOrbit, r: st.r, x: st.x,
    phi: wrapDeg(phi), gain: st.gain, Knoloss: Kinj + n * gainMax,
  });

  const estimate = gainMax > 0 ? (Ktarget - Kinj) / gainMax : Infinity;
  let useCoarse = coarse === true || (coarse === 'auto' && estimate >= COARSE_FROM);
  let usedCoarse = useCoarse;
  let samples = [];
  let stride = 1; // turn by turn: keep turns that are multiples of stride
  let K = Kinj; let phi = Math.PI / 2; let t = 0; let n = 0; let steps = 0;
  let outcome;

  for (;;) {
    const st = at(K, phi);
    outcome = outcomeOf(n, K, phi, st) ?? (steps >= MAX_STEPS ? 'stopped' : null);
    if (outcome || useCoarse || n % stride === 0) samples.push(record(n, t, K, phi, st));
    if (outcome) break;
    if (samples.length > 2 * MAX_SAMPLES) {
      samples = samples.filter((_, i) => i % 2 === 0);
      stride *= 2;
    }
    if (!useCoarse && coarse === 'auto' && n >= COARSE_FROM) { useCoarse = true; usedCoarse = true; }

    const k = useCoarse ? coarseTurns(K, phi, st) : 1;
    const half = (k - 1) / 2; // the middle of the step's turns, counted from this one
    const mid = k === 1 ? st : at(K + half * (st.gain - lossOf(K)), phi + half * st.slip);
    K += k * (mid.gain - lossOf(K));
    phi += k * mid.slip;
    t += k / mid.fOrbit;
    n += k;
    steps += useCoarse ? 1 : 0;
  }

  /** How many turns the next coarse step takes. */
  function coarseTurns(K0, phi0, st) {
    const net = Math.max(st.gain - lossOf(K0), gainMax * 1e-3);
    let k = Math.max(1, Math.floor((Ktarget - Kinj) / (net * MAX_SAMPLES)));
    const left = Math.ceil((Ktarget - K0) / net);
    if (left > 0) k = Math.min(k, left);
    const ahead = (kk) => at(K0 + kk * net, phi0);
    while (k > 1) {
      const a = ahead(k);
      const slip = Math.max(Math.abs(st.slip), Math.abs(a.slip));
      if (k * slip <= PHASE_STEP && Math.abs(a.x - st.x) <= X_STEP) break;
      k = Math.floor(k / 2);
    }
    // Land on the wall and on the edge of the accelerating phase rather than past them.
    const dx = Math.abs(ahead(k).x) - Math.abs(st.x);
    if (dx > 0) k = Math.min(k, Math.max(1, Math.ceil((k * (PIPE_HALF_WIDTH - Math.abs(st.x))) / dx)));
    const toEdge = st.slip < 0 ? phi0 - Math.floor(phi0 / Math.PI) * Math.PI : st.slip > 0 ? Math.PI - (phi0 - Math.floor(phi0 / Math.PI) * Math.PI) : Infinity;
    if (st.slip !== 0) k = Math.min(k, Math.max(1, Math.ceil(toEdge / Math.abs(st.slip))));
    return k;
  }

  return {
    samples,
    outcome: { id: outcome, n, K },
    turns: n,
    tEnd: t,
    Ktarget, B0, f0, gainMax, circumference: C0, rho, wall: PIPE_HALF_WIDTH, coarse: usedCoarse,
  };
}

/** The run at time t (s), interpolated between its samples (φ is the nearer sample's). */
export function synchrotronAt(run, t) {
  const s = run.samples;
  if (t <= s[0].t) return { ...s[0] };
  if (t >= s.at(-1).t) return { ...s.at(-1) };
  let lo = 0; let hi = s.length - 1;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (s[mid].t <= t) lo = mid; else hi = mid; }
  const a = s[lo]; const b = s[hi];
  const f = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0;
  const out = {};
  for (const key of Object.keys(a)) out[key] = typeof a[key] === 'number' ? a[key] + (b[key] - a[key]) * f : a[key];
  out.phi = f < 0.5 ? a.phi : b.phi;
  out.fasterThanLight = f < 0.5 ? a.fasterThanLight : b.fasterThanLight;
  return out;
}
