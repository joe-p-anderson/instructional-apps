// Rutherford Scattering Tool: the classical model behind the Trajectories Mode (pure, no DOM;
// safe to import from Node). Newtonian Coulomb scattering, the hyperbolas of Rutherford's 1911
// paper. It shares only the particle and element data and the touching radius R with the nature
// engine (particles.js); neither knows the other exists.
//
//   pointNucleus({ beam: { z, A }, target: { Z, A }, K }) -> model
//       A point nucleus held fixed at the origin (no recoil yet: the lab and CM frames coincide),
//       a projectile of kinetic energy K (MeV) coming in from the left along +x.
//       model.d        zZe²/K, fm: the head-on distance of closest approach
//       model.R        the touching radius, fm (particles.js touchingRadius)
//       model.bTouch   the b (fm) below which r_min < R, or 0 if no shot touches (d ≥ R)
//       model.scatter(b) -> { b, theta, rmin, touching }, analytic: θ(b) = 2·arctan(d/2b)
//           (radians, 0–π), r_min = (d/2)(1 + 1/sin(θ/2)) fm, touching = r_min < R
//       model.shot(b, { reach = 1000 d }) -> { b, theta, rmin, touching, path }: scatter(b) and
//           the path: [{ x, y, t }] in fm, integrated (RK4) from (−reach, b),
//           running back out past the reach, or ending exactly on r = R when touching. t is the
//           time in fm of travel at the starting speed, for animating the path at its own pace.
//       model.thetaCurve(bMax, n = 200) -> [{ b, theta }], n + 1 samples evenly over 0…bMax
//   nucleusRadius(A) -> 1.2 A^⅓ + 1 fm, the radius a nucleus is drawn with, so the projectile's and
//       the target's drawn disks touch at R
//
// Ticket 08 grows this: two-body motion (integrate the relative coordinate in the CM frame with
// the reduced mass, d from K_CM, and map to both bodies in lab or CM), a Thomson-atom model (only
// the acceleration changes: linear inside the sphere), and the sheet. integrate() already takes
// the acceleration as a function for that.
// Tested in tests/unit/rutherford/classical.test.js.

import { E2_MEV_FM, touchingRadius } from './particles.js';

const MAX_STEPS = 40000;

/**
 * Integrate one path in the plane (RK4), from (−reach, b) moving along +x at unit speed, under
 * the acceleration accel(x, y) -> [ax, ay] (fm per unit time², time measured in fm of travel at
 * the starting speed). It runs until it is moving away and past the reach, or, with stopR, until
 * it reaches r = stopR, where its last point is put exactly on that circle.
 */
function integrate({ accel, b, reach, stopR = 0 }) {
  let x = -reach; let y = b; let vx = 1; let vy = 0; let t = 0;
  const path = [];
  for (let n = 0; n < MAX_STEPS; n++) {
    const r = Math.hypot(x, y);
    if (stopR && r <= stopR) {
      path.push({ x: (x * stopR) / r, y: (y * stopR) / r, t });
      return path;
    }
    path.push({ x, y, t });
    if (n > 0 && x * vx + y * vy > 0 && r > reach) break;
    const dt = 0.01 * r;
    const [a1x, a1y] = accel(x, y);
    const [a2x, a2y] = accel(x + (vx * dt) / 2, y + (vy * dt) / 2);
    const [a3x, a3y] = accel(x + ((vx + (a1x * dt) / 2) * dt) / 2, y + ((vy + (a1y * dt) / 2) * dt) / 2);
    const [a4x, a4y] = accel(x + (vx + (a2x * dt) / 2) * dt, y + (vy + (a2y * dt) / 2) * dt);
    x += (dt / 6) * (vx + 2 * (vx + (a1x * dt) / 2) + 2 * (vx + (a2x * dt) / 2) + (vx + a3x * dt));
    y += (dt / 6) * (vy + 2 * (vy + (a1y * dt) / 2) + 2 * (vy + (a2y * dt) / 2) + (vy + a3y * dt));
    vx += (dt / 6) * (a1x + 2 * a2x + 2 * a3x + a4x);
    vy += (dt / 6) * (a1y + 2 * a2y + 2 * a3y + a4y);
    t += dt;
  }
  if (stopR) {
    // The analytic r_min dips under stopR between two samples: end at the closest one, on the circle.
    const r = path.map((p) => Math.hypot(p.x, p.y));
    const k = r.indexOf(Math.min(...r));
    path.length = k + 1;
    path[k] = { x: (path[k].x * stopR) / r[k], y: (path[k].y * stopR) / r[k], t: path[k].t };
  }
  return path;
}

export const nucleusRadius = (A) => 1.2 * Math.cbrt(A) + 1;

export function pointNucleus({ beam, target, K }) {
  const d = (E2_MEV_FM * beam.z * target.Z) / K;
  const R = touchingRadius(beam.A, target.A);
  const theta = (b) => 2 * Math.atan(d / (2 * Math.abs(b)));
  const rmin = (b) => (d / 2) * (1 + 1 / Math.sin(theta(b) / 2));
  const scatter = (b) => ({ b, theta: theta(b), rmin: rmin(b), touching: rmin(b) < R });
  // Unit speed, so K = ½·1² and the Coulomb push zZe²/r² becomes (d/2)/r² along r̂.
  const accel = (x, y) => {
    const r2 = x * x + y * y;
    const f = d / 2 / (r2 * Math.sqrt(r2));
    return [f * x, f * y];
  };
  return {
    d,
    R,
    bTouch: R > d ? Math.sqrt(R * (R - d)) : 0,
    scatter,
    shot(b, { reach = 1000 * d } = {}) {
      const s = scatter(b);
      return { ...s, path: integrate({ accel, b, reach, stopR: s.touching ? R : 0 }) };
    },
    thetaCurve: (bMax, n = 200) => Array.from({ length: n + 1 }, (_, i) => ({ b: (bMax * i) / n, theta: theta((bMax * i) / n) })),
  };
}
