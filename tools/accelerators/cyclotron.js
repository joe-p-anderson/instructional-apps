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
//       and { n, turns (⌊n/2⌋), outcome, Kpeak, Kpeak_mc2, peakIndex, Kmax, fc, fRFset, gain (eV
//       per crossing on crest, |q|V), mc2, particle, yInj, track }. fRFset is the fixed f_RF,
//       f_c·(1 + detuning); with track it is f_c, the frequency of the particle at rest.
//       track (Track f_RF, the synchrocyclotron): f_RF over each half turn is that half turn's
//       f_orbit, so φ stays on crest. The detuning is then ignored.
//       outcome: 'extracted' once r reaches Rext; 'stalled' once K falls below half its peak (or to
//       0); 'limit' if neither happens within MAX_CROSSINGS (only at extreme settings).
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
    a.fOrbit[i] = fOrbit; a.fRF[i] = f;
    n = i + 1;
    if (K > Kpeak) { Kpeak = K; peakIndex = i; }
    if (r >= Rext) { outcome = 'extracted'; break; }
    if (K <= 0 || K < Kpeak / 2) { outcome = 'stalled'; break; }
    const advance = (2 * Math.PI * f) / (2 * fOrbit); // 2π f_RF · (half an orbital period)
    theta += advance;
    phi = Math.atan2(Math.sin(phi + advance - Math.PI), Math.cos(phi + advance - Math.PI));
    y -= 2 * side * r;
  }

  // Centre the outer turns on the dees' centre.
  const k = Math.max(0, Math.min(peakIndex, n - 2));
  const off = k > 0 ? (a.centre[k] + a.centre[k - 1]) / 2 : a.centre[0];
  const out = trim(a, n);
  for (let i = 0; i < n; i++) { out.y[i] -= off; out.centre[i] -= off; }

  return {
    ...out,
    n,
    turns: Math.floor(n / 2),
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

const FIELDS = ['phi', 'theta', 'K', 'r', 'y', 'centre', 'fOrbit', 'fRF'];
const alloc = (cap) => Object.fromEntries(FIELDS.map((f) => [f, new Float64Array(cap)]));
function grow(a, cap) {
  const b = alloc(cap);
  for (const f of FIELDS) b[f].set(a[f]);
  return b;
}
const trim = (a, n) => Object.fromEntries(FIELDS.map((f) => [f, a[f].slice(0, n)]));
