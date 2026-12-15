// Electron Diffraction Tool: the TEM image (pure, no DOM; safe to import from Node). Callers
// import it through ./engine.js.
//
// A 200 kV beam crosses the graphite film; an ideal objective lens brings every beam that leaves
// the film at one angle to one spot of its back focal plane, where the aperture admits some of
// them; the image plane adds up what passes. Angles are in mrad: a beam of spatial frequency g
// (1/nm) leaves the film at λg, so at 200 kV the (10) beams are at 11.8 mrad, (11) at 20.4 and
// (20) at 23.5. Lengths in the image are in nm, x to the right and y up, as on the pattern.
//
// The model (spec "Engine: the TEM image"):
// - Beams. One Flake's lattice has a₁ along its rotation and a₂ 60° on (graphite.js's
//   orientation, so its beams point the way its spots do). Seen from a hexagon centre, a cell's
//   two atoms are at (a₁ + a₂)/3 and 2(a₁ + a₂)/3, so the honeycomb's structure factor is
//   −1 for (10) and (20) and +2 for (11): real, with these signs. Its size, carbon's scattering
//   factor included, is graphite.js's |F|², so the beams are as strong as Transmission's spots.
// - Specimen treated as absorbing: each diffracted beam leaves with amplitude −ε F, the central
//   beam with 1, and ε (ABSORPTION) makes the (10) beams 0.10 of the central beam. The signs
//   make the atoms dark and the empty hexagon centres bright, and + (11) sharpens the pattern
//   toward the atom positions. (A perfect lens shows almost no contrast for a specimen that only
//   shifts phase, as real graphite nearly does: a deliberate simplification, noted on the page.)
// - Image. ψ(r) = Σ over admitted beams of a e^{2πi g·(r − o)}, o a hexagon centre of the Flake,
//   and I = |ψ|², Flake by Flake. An ideal lens: no aberrations, no defocus.
// - Dark-field brightness: a Flake's mean intensity, Σ|a|² over its admitted beams, the
//   intensity it sends through the aperture.
//
//   TEM                          fixed numbers: volts (200 kV), the image width (nm), the aperture's
//                                limits and its three centred presets (radii in mrad), and the two
//                                Flakes either side of the boundary in the high-magnification image
//   temBeams(rotation)           one Flake's beams: [{ order ('0', '10', '11', '20'), gx, gy (1/nm),
//                                x, y (mrad, in the back focal plane), amplitude }]
//   admits(aperture, beam)       whether an aperture { r, theta, radius } (mrad, degrees, mrad: its
//                                centre's distance and direction from the central beam, and its
//                                radius) lets the beam through
//   flakeImage(flake, aperture)  one Flake { rotation, origin: [x, y] (a hexagon centre, nm) }
//                                through the aperture: { beams (admitted), intensity(x, y), mean }
//   imageFlake(x, y)             which of TEM.flakes (0 or 1) covers a point of the image
//   flakeAtoms(flake, box)       the Flake's atom positions [[x, y], …] inside { x0, x1, y0, y1 }

import { GRAPHITE, reflection } from './graphite.js';
import { wavelength } from './wavelength.js';

const A = GRAPHITE.a;
const ABSORPTION = 0.10; // the (10) beams' amplitude, as a fraction of the central beam's
const VOLTS = 200e3;
const MRAD = wavelength(VOLTS) * 1000; // mrad per 1/nm of spatial frequency
const rad = (d) => (d * Math.PI) / 180;
const G10 = 2 / (Math.sqrt(3) * A); // 1/nm
const ORDERS = [['10', 1], ['11', Math.sqrt(3)], ['20', 2]];

/** One Flake's beams at rotation 0: g = h b₁ + k b₂, with a₁ = a(1, 0), a₂ = a(½, √3/2). */
const UNTURNED = (() => {
  const beams = [{ order: '0', gx: 0, gy: 0, amplitude: 1 }];
  for (let h = -2; h <= 2; h++) {
    for (let k = -2; k <= 2; k++) {
      const gx = h / A; const gy = (2 * k - h) / (Math.sqrt(3) * A);
      const order = ORDERS.find(([, m]) => Math.abs(Math.hypot(gx, gy) / G10 - m) < 1e-6)?.[0];
      if (!order) continue;
      const sign = (h + k) % 3 === 0 ? 1 : -1; // e^{2πi(h+k)/3} + e^{4πi(h+k)/3}: 2 or −1
      beams.push({ order, gx, gy, amplitude: -ABSORPTION * sign * Math.sqrt(reflection(order).strength) });
    }
  }
  return beams;
})();

/** Fixed numbers of the TEM Mode. */
export const TEM = Object.freeze({
  volts: VOLTS,
  imageWidth: 2.5, // nm: wide enough to show the boundary, narrow enough that + (11) shows by eye
  centre: Object.freeze({ max: 25 }), // mrad from the central beam
  radius: Object.freeze({ min: 0.5, max: 25 }), // mrad
  presets: Object.freeze([
    Object.freeze({ id: 'central', label: 'Central beam only', radius: 6.4 }),
    Object.freeze({ id: '10', label: '+ (10)', radius: 16 }),
    Object.freeze({ id: '11', label: '+ (11)', radius: 22 }),
  ]),
  // The high-magnification image: a straight boundary through its centre, at `boundary` degrees,
  // with Flake 1 to its left and Flake 2 to its right, (10) spots at 8° and 32°.
  boundary: 75,
  flakes: Object.freeze([
    Object.freeze({ rotation: 38, origin: Object.freeze([0.07, 0.03]) }),
    Object.freeze({ rotation: 2, origin: Object.freeze([-0.05, 0.08]) }),
  ]),
});

export function temBeams(rotation = 0) {
  const c = Math.cos(rad(rotation)); const s = Math.sin(rad(rotation));
  return UNTURNED.map(({ order, gx: x, gy: y, amplitude }) => {
    const gx = c * x - s * y; const gy = s * x + c * y;
    return { order, gx, gy, x: gx * MRAD, y: gy * MRAD, amplitude };
  });
}

export function admits({ r, theta, radius }, beam) {
  return Math.hypot(beam.x - r * Math.cos(rad(theta)), beam.y - r * Math.sin(rad(theta))) < radius;
}

export function flakeImage({ rotation, origin }, aperture) {
  const beams = temBeams(rotation).filter((b) => admits(aperture, b));
  const waves = beams.map((b) => ({ kx: 2 * Math.PI * b.gx, ky: 2 * Math.PI * b.gy, a: b.amplitude }));
  const [ox, oy] = origin;
  return {
    beams,
    mean: beams.reduce((t, b) => t + b.amplitude ** 2, 0),
    intensity(x, y) {
      let re = 0; let im = 0;
      for (const { kx, ky, a } of waves) {
        const phase = kx * (x - ox) + ky * (y - oy);
        re += a * Math.cos(phase); im += a * Math.sin(phase);
      }
      return re * re + im * im;
    },
  };
}

export function imageFlake(x, y) {
  const t = rad(TEM.boundary);
  return Math.cos(t) * y - Math.sin(t) * x > 0 ? 0 : 1;
}

export function flakeAtoms({ rotation, origin }, { x0, x1, y0, y1 }) {
  const a1 = [A * Math.cos(rad(rotation)), A * Math.sin(rad(rotation))];
  const a2 = [A * Math.cos(rad(rotation + 60)), A * Math.sin(rad(rotation + 60))];
  const reach = Math.ceil((Math.hypot(x1 - x0, y1 - y0) + Math.hypot(...origin, (x0 + x1) / 2, (y0 + y1) / 2)) / (A * 0.8)) + 1;
  const atoms = [];
  for (let i = -reach; i <= reach; i++) {
    for (let j = -reach; j <= reach; j++) {
      for (const f of [1 / 3, 2 / 3]) {
        const x = origin[0] + (i + f) * a1[0] + (j + f) * a2[0];
        const y = origin[1] + (i + f) * a1[1] + (j + f) * a2[1];
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) atoms.push([x, y]);
      }
    }
  }
  return atoms;
}
