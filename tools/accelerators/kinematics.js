// Particle Accelerators Tool: the particles and their kinematics (pure, no DOM). Re-exported by
// engine.js, which is the interface the rest of the Tool imports.
//
//   PARTICLES[id] -> { id, symbol, name, charge (in e), mc2MeV }   CODATA 2018
//   PARTICLE_IDS  ['electron', 'proton', 'deuteron', 'alpha']
//   particleOf(id) -> { id, symbol, name, q (C), m (kg), mc2 (eV) }
//   readParticle(v) -> a particle id, or null
//   kinematics(id, relativistic) -> { particle, relativistic, fromK(K), fromV(v), fromP(p) }
//       each giving the beam's state { K (eV), K_mc2 (K/mc²), v (m/s), beta (v/c), gamma,
//       p (kg·m/s), pc (eV), fasterThanLight }.
//       Newtonian (relativistic false): K = ½mv², p = mv, γ reported as 1; any K is allowed, and
//         fasterThanLight is true when v > c, that is when K > ½mc².
//       Relativistic: γ = 1 + K/mc², K = (γ − 1)mc², p = γmv; v < c for every K, and fromV
//         refuses v ≥ c. Written in K/mc² so small energies keep their precision.

export const C = 299792458; // m/s, exact
export const E_CHARGE = 1.602176634e-19; // C, exact

export const PARTICLES = Object.freeze({
  electron: Object.freeze({ id: 'electron', symbol: 'e⁻', name: 'electron', charge: -1, mc2MeV: 0.51099895000 }),
  proton: Object.freeze({ id: 'proton', symbol: 'p', name: 'proton', charge: 1, mc2MeV: 938.27208816 }),
  deuteron: Object.freeze({ id: 'deuteron', symbol: 'd', name: 'deuteron', charge: 1, mc2MeV: 1875.61294257 }),
  alpha: Object.freeze({ id: 'alpha', symbol: 'α', name: 'alpha', charge: 2, mc2MeV: 3727.3794066 }),
});

export const PARTICLE_IDS = Object.freeze(Object.keys(PARTICLES));

/** A particle's constants in SI, with its rest energy in eV. */
export function particleOf(id) {
  const p = PARTICLES[id];
  if (!p) throw new RangeError(`accelerators: unknown particle '${id}'`);
  const mc2 = p.mc2MeV * 1e6;
  return { id: p.id, symbol: p.symbol, name: p.name, q: p.charge * E_CHARGE, m: (mc2 * E_CHARGE) / (C * C), mc2 };
}

/** The particle id `v` names, or null. */
export const readParticle = (v) => (Object.hasOwn(PARTICLES, v) ? v : null);

/** The kinematics of one particle, Newtonian or relativistic. */
export function kinematics(id, relativistic) {
  const particle = particleOf(id);
  const { mc2 } = particle;
  // Everything from x = K/mc² and β; pc follows from them.
  const state = (x, beta, gamma, K = x * mc2) => {
    const pc = gamma * beta * mc2;
    return {
      K, K_mc2: x, v: beta * C, beta, gamma, p: (pc * E_CHARGE) / C, pc, fasterThanLight: beta > 1,
    };
  };
  const pcOf = (p) => (p * C) / E_CHARGE;

  if (!relativistic) {
    return {
      particle,
      relativistic: false,
      fromK: (K) => { const x = K / mc2; return state(x, Math.sqrt(2 * x), 1, K); },
      fromV: (v) => { const beta = v / C; return state((beta * beta) / 2, beta, 1); },
      fromP: (p) => { const beta = pcOf(p) / mc2; return state((beta * beta) / 2, beta, 1); },
    };
  }
  return {
    particle,
    relativistic: true,
    fromK(K) {
      const x = K / mc2;
      return state(x, Math.sqrt(x * (x + 2)) / (x + 1), x + 1, K);
    },
    fromV(v) {
      const beta = v / C;
      if (!(beta < 1)) throw new RangeError('accelerators: a relativistic speed must be below c');
      const s = Math.sqrt(1 - beta * beta);
      return state((beta * beta) / (s * (1 + s)), beta, 1 / s); // γ − 1 without cancellation
    },
    fromP(p) {
      const y = pcOf(p) / mc2; // γβ
      const g = Math.sqrt(1 + y * y);
      return state((y * y) / (g + 1), y / g, g);
    },
  };
}
