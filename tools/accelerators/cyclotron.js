// Particle Accelerators Tool: the cyclotron engine (pure, no DOM). Re-exported by engine.js.
//
//   runCyclotron({ particle, B, Rext, V, detuning, relativistic, track }) -> a run, one entry per gap
//       crossing i = 0 … n − 1 (typed arrays, n long):
//         phi[i]     the phase at the crossing, in degrees, −180 … +180 (crest +90°)
//         theta[i]   the RF phase the crossing arrives at, in degrees, −180 … +180: θ = φ + 180° i
//                    (the particle crosses the one gap the other way each half turn)
//         K[i]       the kinetic energy after the crossing (eV), dK = |q|V sin φ
//         r[i]       the radius p/|q|B of the semicircle after the crossing (m)
//         y[i]       where along the gap the crossing is (m, from the dees' centre)
//         centre[i]  the centre of that semicircle along the gap (m)
//         fOrbit[i]  the orbital frequency |q|B/2πγm on that semicircle (Hz)
//         fRF[i]     the RF frequency over that semicircle (Hz)
//         crossing[i] which crossing entry i is (i itself, except on a coarse run: below)
//       and { n, turns (⌊crossings/2⌋), stride (turns between kept entries: 1, except on a coarse run), outcome, Kpeak, Kpeak_mc2, peakIndex, Kmax, fc, fRFset, gain (eV
//       per crossing on crest, |q|V), mc2, particle, yInj, track }. fRFset is the fixed f_RF,
//       f_c·(1 + detuning); with track it is f_c, the frequency of the particle at rest.
//       track (Track f_RF, the synchrocyclotron): f_RF over each half turn is that half turn's
//       f_orbit, so φ stays on crest. The detuning is then ignored.
//       outcome: 'extracted' once r reaches Rext; 'stalled' once K falls below half its peak (or to
//       0); 'limit' if neither happens within MAX_CROSSINGS (only where φ slips, at extreme settings).
//       A coarse run: while φ is locked on crest (Match f_c in the Newtonian model, or Track f_RF),
//       every crossing adds the full |q|V, so a run longer than MAX_CROSSINGS is worked out in
//       closed form: it extracts, and keeps every `stride`-th turn (both its crossings) plus the
//       last few crossings, so the replay stays bounded. Entry parity still alternates dees.
//   cyclotronFc(particle, B) -> f_c = |q|B/2πm (rest mass), Hz
//   cyclotronKmax(particle, B, Rext) -> K_max = q²B²R_ext²/2m, eV (Newtonian)
//
// The model: two thin gap crossings per turn, ΔK = |q|V sin φ each, and between them a
// semicircle at the particle's actual γ, taking half an orbital period πγm/|q|B. The RF phase
// advances by 2π f_RF over that time, and the next crossing is the other way across the gap, so
//   φ_{i+1} = φ_i + 2π f_RF,i · T_i − π.
// The particle is injected at rest on the gap, arriving at the first crossing on crest (φ₀ = 90°).
// f_RF over each half turn comes from one place (rfOver): the fixed f_c·(1 + detuning), or, with
// Track f_RF, the half turn's own f_orbit. The injection point is moved along the gap so that the outer turns (the last two
// semicircles before the peak) are centred on the dees' centre, where the extraction circle is.
//
// Geometry is drawn for a positive charge; a negative one runs the mirror image (the Display flips
// x), so the numbers here use |q| throughout.

import { E_CHARGE, kinematics } from './kinematics.js';

export const MAX_CROSSINGS = 1_000_000;

const wrapDeg = (a) => {
  const w = ((((a + 180) % 360) + 360) % 360) - 180;
  return w === -180 ? 180 : w;
};

/** f_c = |q|B/2πm, with the rest mass. */
export function cyclotronFc(particle, B) {
  const { particle: p } = kinematics(particle, false);
  return (Math.abs(p.q) * B) / (2 * Math.PI * p.m);
}

/** K_max = q²B²R_ext²/2m in eV: the Newtonian energy of an orbit of radius R_ext. */
export function cyclotronKmax(particle, B, Rext) {
  const { particle: p } = kinematics(particle, false);
  const qBR = Math.abs(p.q) * B * Rext;
  return (qBR * qBR) / (2 * p.m) / E_CHARGE;
}

export function runCyclotron({ particle, B, Rext, V, detuning = 0, relativistic = false, track = false }) {
  const kin = kinematics(particle, relativistic);
  const { q: qSigned, m, mc2 } = kin.particle;
  const q = Math.abs(qSigned);
  const fc = (q * B) / (2 * Math.PI * m);
  const fRFset = track ? fc : fc * (1 + detuning);
  const gain = (q / E_CHARGE) * V; // eV per crossing on crest
  const rfOver = track ? (fOrbit) => fOrbit : () => fRFset;

  // φ locked on crest: K after crossing i is (i + 1)|q|V. Past the budget, work it out in closed form.
  const locked = track || (!relativistic && detuning === 0);
  if (locked) {
    const N = crossingsToExtract(kin, q, B, Rext, gain);
    if (N > MAX_CROSSINGS) {
      return finish(coarseRun({ kin, q, B, fc, track, gain, N }), N, 'extracted',
        { particle, B, Rext, fc, fRFset, gain, mc2, track });
    }
  }

  let cap = 1024;
  let a = alloc(cap);
  let K = 0; let phi = Math.PI / 2; let theta = Math.PI / 2; let y = 0;
  let Kpeak = 0; let peakIndex = 0; let outcome = 'limit';
  let n = 0;
  for (let i = 0; i < MAX_CROSSINGS; i++) {
    K = Math.max(0, K + gain * Math.sin(phi));
    const s = kin.fromK(K);
    const r = s.p / (q * B);
    const fOrbit = fc / s.gamma;
    const f = rfOver(fOrbit);
    if (i === cap) { cap *= 2; a = grow(a, cap); }
    const side = i % 2 === 0 ? 1 : -1;
    a.phi[i] = wrapDeg((phi * 180) / Math.PI);
    a.theta[i] = wrapDeg((theta * 180) / Math.PI);
    a.K[i] = K; a.r[i] = r; a.y[i] = y; a.centre[i] = y - side * r;
    a.fOrbit[i] = fOrbit; a.fRF[i] = f; a.crossing[i] = i;
    n = i + 1;
    if (K > Kpeak) { Kpeak = K; peakIndex = i; }
    if (r >= Rext) { outcome = 'extracted'; break; }
    if (K <= 0 || K < Kpeak / 2) { outcome = 'stalled'; break; }
    const advance = (2 * Math.PI * f) / (2 * fOrbit); // 2π f_RF · (half an orbital period)
    theta += advance;
    phi = Math.atan2(Math.sin(phi + advance - Math.PI), Math.cos(phi + advance - Math.PI));
    y -= 2 * side * r;
  }

  return finish({ a, n, Kpeak, peakIndex, stride: 1 }, n, outcome, { particle, B, Rext, fc, fRFset, gain, mc2, track });
}

/** Centre the outer turns on the dees' centre and assemble the run. */
function finish({ a, n, Kpeak, peakIndex, stride }, crossings, outcome, { particle, B, Rext, fc, fRFset, gain, mc2, track }) {
  const k = Math.max(0, Math.min(peakIndex, n - 2));
  const off = k > 0 ? (a.centre[k] + a.centre[k - 1]) / 2 : a.centre[0];
  const out = trim(a, n);
  for (let i = 0; i < n; i++) { out.y[i] -= off; out.centre[i] -= off; }

  return {
    ...out,
    n,
    turns: Math.floor(crossings / 2),
    stride,
    outcome,
    Kpeak,
    Kpeak_mc2: Kpeak / mc2,
    peakIndex,
    Kmax: cyclotronKmax(particle, B, Rext),
    fc,
    fRFset,
    gain,
    mc2,
    particle,
    yInj: out.y[0],
    track,
  };
}

/** Crossings to extraction with every crossing on crest: the least N with r(N·gain) ≥ R_ext. */
function crossingsToExtract(kin, q, B, Rext, gain) {
  const r = (N) => kin.fromK(N * gain).p / (q * B);
  let N = Math.max(1, Math.ceil(kin.fromP(q * B * Rext).K / gain));
  while (N > 1 && r(N - 1) >= Rext) N -= 1;
  while (r(N) < Rext) N += 1;
  return N;
}

const COARSE_TURNS = 100_000; // turns kept on a coarse run
const EXACT = 4096; // crossings summed term by term before the closed-form tail

/**
 * A locked-phase run of N crossings, kept coarsely: crossing i has K = (i + 1)·gain and φ = 90°.
 * y (where along the gap crossing i is) is −2 Σ_{j<i} (−1)^j r_j: summed exactly for the first
 * EXACT crossings, then by the Euler–Boole formula for an alternating sum of a smooth r_j.
 */
function coarseRun({ kin, q, B, fc, track, gain, N }) {
  const rOf = (i) => kin.fromK((i + 1) * gain).p / (q * B);
  const head = new Float64Array(EXACT + 1);
  for (let j = 0; j < EXACT; j++) head[j + 1] = head[j] - 2 * (j % 2 === 0 ? 1 : -1) * rOf(j);
  const sgn = (j) => (j % 2 === 0 ? 1 : -1);
  const dr = (j) => (rOf(j + 1) - rOf(Math.max(0, j - 1))) / (j > 0 ? 2 : 1);
  const yOf = (i) => {
    if (i <= EXACT) return head[i];
    const a = EXACT;
    const sum = (sgn(a) * rOf(a) - sgn(i) * rOf(i)) / 2 - (sgn(a) * dr(a) - sgn(i) * dr(i)) / 4;
    return head[a] - 2 * sum;
  };

  // The kept crossings: both crossings of every stride-th turn, then the last few in a row
  // (starting on an even crossing, so entry parity keeps alternating dees).
  const stride = Math.max(1, Math.ceil(N / 2 / COARSE_TURNS));
  const tailFrom = N % 2 === 0 ? N - 4 : N - 3;
  const kept = [];
  for (let t = 0; 2 * t * stride + 1 < tailFrom; t++) kept.push(2 * t * stride, 2 * t * stride + 1);
  for (let i = Math.max(0, tailFrom); i < N; i++) kept.push(i);

  const n = kept.length;
  const a = alloc(n);
  kept.forEach((i, e) => {
    const s = kin.fromK((i + 1) * gain);
    const r = s.p / (q * B);
    const side = i % 2 === 0 ? 1 : -1;
    const fOrbit = fc / s.gamma;
    a.phi[e] = 90; a.theta[e] = side * 90;
    a.K[e] = s.K; a.r[e] = r; a.y[e] = yOf(i); a.centre[e] = a.y[e] - side * r;
    a.fOrbit[e] = fOrbit; a.fRF[e] = track ? fOrbit : fc; a.crossing[e] = i;
  });
  return { a, n, Kpeak: a.K[n - 1], peakIndex: n - 1, stride };
}

const FIELDS = ['phi', 'theta', 'K', 'r', 'y', 'centre', 'fOrbit', 'fRF', 'crossing'];
const alloc = (cap) => Object.fromEntries(FIELDS.map((f) => [f, new Float64Array(cap)]));
function grow(a, cap) {
  const b = alloc(cap);
  for (const f of FIELDS) b[f].set(a[f]);
  return b;
}
const trim = (a, n) => Object.fromEntries(FIELDS.map((f) => [f, a[f].slice(0, n)]));
