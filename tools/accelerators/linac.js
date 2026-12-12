// Particle Accelerators Tool: the Linac engine (pure, no DOM). Re-exported by engine.js.
//
// A drift-tube (Wideröe) linac: N thin gaps, gap n at the exit of tube n, adjacent gaps of
// opposite polarity, so the RF field reverses once while the particle is inside each tube.
//
//   buildLinac({ particle, V0, f0, N, Kinj, relativistic }) -> linac
//       V0 the design gap voltage (V), f0 the design frequency (Hz), Kinj the injection energy
//       (eV). Tube n holds the design speed v_n: the injection speed for tube 1, the speed after
//       gap n − 1 on crest (each gap gives |q|V₀) for the others, under the given kinematics; it
//       is laid out as L_n = v_n/(2f₀), so L₁ → 0 as K_inj → 0.
//       -> { particle, relativistic, V0, f0, N, Kinj,
//            tubes: [{ n, K, v, beta, L, x0, x1 }]   (K and v inside tube n; it runs x0 … x1 m)
//            designK: [K after gap n on crest, n = 1 … N] (eV), totalLength (m),
//            exitLength (m: the drift after the last gap that the animation shows) }
//   runLinac(linac, { V, f, particle, relativistic }) -> run
//       The built tubes run at gap voltage V (V) and frequency f (Hz), each defaulting to the
//       design; the particle and kinematics default to the built ones (a student may run old
//       tubes with a new setting). The particle drifts at constant speed inside each tube and
//       reaches gap 1 at t = 0 on crest; φ_n is the RF phase at gap n, measured so that +90° is
//       the crest for this particle, and the kick is ΔK_n = |q|V sin φ_n. Detuned, φ slips from
//       gap to gap; a gap that leaves K ≤ 0 ends the run there (K = 0, the particle stops).
//       -> { V, f, particle, relativistic, Kinj, vInj,
//            gaps: [{ n, x (m), t (s), phi (°, −180 … 180), dK, K (eV, after the gap), v, beta,
//                     fasterThanLight }],
//            stoppedAt (the gap n, or null when it got through), Kfinal (eV),
//            totalKq (V: (K_final − K_inj)/q, the one potential difference doing the same job),
//            tEntry (s, < 0: entering tube 1), tEnd (s: out past the exit, or at the stop) }
//   linacAt(linac, run, t) -> { x (m), crossed (gaps so far), K (eV), t }   where the particle is
//       at time t, for the animation: it replays the run, so at tEnd it agrees with Run to end
//   rfPhase(run, t) -> θ (°, −180 … 180)   the RF phase now, the same for every particle (odd
//       gaps' voltage is V sin θ): gap 1 is reached at θ = 90° by a positive particle and at
//       −90° by a negative one, each on its own crest
//   gapVoltage(run, n, t) -> V   gap n's voltage now, positive when it pushes a positive charge
//       downstream: ±V sin θ, odd gaps +, even gaps −; the kick at a crossing is q·V_gap
//   wrapDegrees(deg) -> deg in (−180, 180]

import { E_CHARGE, PARTICLES, kinematics, particleOf } from './kinematics.js';

export function buildLinac({ particle, V0, f0, N, Kinj, relativistic }) {
  const kin = kinematics(particle, relativistic);
  const gain = Math.abs(particleOf(particle).q / E_CHARGE) * V0;
  const tubes = [];
  let x = 0;
  for (let n = 1; n <= N; n += 1) {
    const K = Kinj + (n - 1) * gain;
    const { v, beta } = kin.fromK(K);
    const L = v / (2 * f0);
    tubes.push({ n, K, v, beta, L, x0: x, x1: x + L });
    x += L;
  }
  const designK = tubes.map((t) => t.K + gain);
  return {
    particle, relativistic, V0, f0, N, Kinj, tubes, designK, totalLength: x,
    exitLength: Math.max(0.5 * tubes[N - 1].L, 0.04 * x),
  };
}

/** An angle in degrees wrapped into (−180°, 180°]. */
export function wrapDegrees(deg) {
  const w = deg - 360 * Math.floor((deg + 180) / 360); // [−180, 180)
  return w === -180 ? 180 : w;
}

export function runLinac(linac, { V = linac.V0, f = linac.f0, particle = linac.particle,
  relativistic = linac.relativistic } = {}) {
  const kin = kinematics(particle, relativistic);
  const gain = Math.abs(particleOf(particle).q / E_CHARGE) * V;
  const inj = kin.fromK(linac.Kinj);
  const gaps = [];
  let K = linac.Kinj;
  let v = inj.v;
  let t = 0; // the arrival at gap 1, on crest by the choice of injection time
  let phase = 90; // unwrapped, degrees
  let stoppedAt = null;
  for (const tube of linac.tubes) {
    const { n } = tube;
    if (n > 1) {
      const dt = tube.L / v;
      t += dt;
      phase += 360 * f * dt - 180; // the next gap has the opposite polarity
    }
    const phi = wrapDegrees(phase);
    const dK = gain * Math.sin((phase * Math.PI) / 180);
    K += dK;
    if (K <= 0) { K = 0; stoppedAt = n; }
    const s = kin.fromK(K);
    v = s.v;
    gaps.push({ n, x: tube.x1, t, phi, dK, K, v, beta: s.beta, fasterThanLight: s.fasterThanLight });
    if (stoppedAt) break;
  }
  const last = gaps.at(-1);
  return {
    V, f, particle, relativistic, Kinj: linac.Kinj, vInj: inj.v, gaps, stoppedAt,
    tEntry: -linac.tubes[0].L / inj.v,
    tEnd: stoppedAt ? last.t : last.t + linac.exitLength / last.v,
    Kfinal: last.K,
    totalKq: (last.K - linac.Kinj) / Math.abs(particleOf(particle).q / E_CHARGE),
  };
}

export function linacAt(linac, run, t) {
  const { gaps } = run;
  let crossed = 0;
  while (crossed < gaps.length && gaps[crossed].t <= t) crossed += 1;
  if (crossed === 0) {
    const s = Math.min(1, Math.max(0, (t - run.tEntry) / -run.tEntry));
    return { x: s * linac.tubes[0].L, crossed, K: run.Kinj, t };
  }
  const g = gaps[crossed - 1];
  const next = gaps[crossed];
  let x;
  if (next) x = g.x + ((next.x - g.x) * (t - g.t)) / (next.t - g.t);
  else if (run.stoppedAt) x = g.x;
  else x = g.x + Math.min(linac.exitLength, g.v * Math.max(0, t - g.t));
  return { x, crossed, K: g.K, t };
}

const sign = (particle) => Math.sign(PARTICLES[particle].charge);

export function rfPhase(run, t) {
  return wrapDegrees(90 + 360 * run.f * t + (sign(run.particle) < 0 ? 180 : 0));
}

export function gapVoltage(run, n, t) {
  return (n % 2 ? 1 : -1) * run.V * Math.sin((rfPhase(run, t) * Math.PI) / 180);
}
