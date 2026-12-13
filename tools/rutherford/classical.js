// Rutherford Scattering Tool: the classical model behind the Trajectories Mode (pure, no DOM;
// safe to import from Node). Newtonian Coulomb scattering, the hyperbolas of Rutherford's 1911
// paper. It shares only the particle and element data and the touching radius R with the nature
// engine (particles.js); neither knows the other exists.
//
//   classicalModel({ beam: { z, A, mass? }, target: { Z, A, mass? }, K, model = 'point' }) -> model
//       Two-body Newtonian Coulomb scattering of a projectile of lab kinetic energy K (MeV), coming
//       in from the left along +x, off a target nucleus at rest at the origin. Masses are the
//       nuclear rest energies when given, else the mass numbers. model 'point' is a point nucleus;
//       'thomson' a Thomson atom: the charge Ze spread evenly through a sphere of the element's
//       atomic radius (ATOMIC_RADIUS_FM), electrons ignored: Coulomb outside, linear inside.
//       Everything is integrated in the CM frame on the relative coordinate r = projectile − target
//       with the reduced mass, at unit starting speed.
//       model.d          zZe²/K_CM, fm, K_CM = K·M/(m + M): the head-on distance of closest approach
//       model.R          the touching radius, fm (particles.js touchingRadius)
//       model.atomRadius the Thomson sphere's radius, fm (0 for a point nucleus)
//       model.bTouch     the b (fm) below which r_min < R; 0 if no shot touches (d ≥ R, or Thomson)
//       model.massRatio  m/M;  model.thetaMaxLab  the largest lab angle (maxLabAngle), rad
//       model.scatter(b) -> { b, theta, thetaCM, rmin, touching }: θ_lab and θ_CM (radians, 0–π),
//           r_min (fm, the closest the two centres come), touching = r_min < R (never for Thomson).
//           Point: analytic, θ_CM = 2·arctan(d/2|b|), r_min = (d/2)(1 + 1/sin(θ_CM/2)).
//           Thomson: integrated, θ_CM from the final direction, r_min from the path.
//       model.shot(b, { reach = 1000 d, frame = 'lab' }) -> scatter(b) and
//           path: [{ x, y, t }] the relative coordinate, fm, integrated (RK4) from (−reach, b)
//           (at least 3 atomic radii out for Thomson), running back out past the reach, or
//           ending exactly on r = R when touching; t is the time in fm of travel at the starting
//           speed, for animating at the path's own pace;
//           projectile, target: [{ x, y, t }] both bodies in the frame: 'lab' (the target starts
//           at rest at the origin) or 'cm' (moving with the centre of mass, placed so the
//           projectile still comes in at height b and the target along the axis).
//       model.sheet(bMax, n, { reach, frame }) -> n shots, b evenly spaced across −bMax…bMax
//           (the middles of n equal strips), each its own two-body path.
//       model.thetaCurve(bMax, n = 200, frame = 'lab') -> [{ b, theta }], n + 1 samples evenly
//           over 0…bMax, θ in that frame
//   toLab(thetaCM, massRatio) -> θ_lab: tan θ_lab = sin θ_CM / (cos θ_CM + m/M)
//   maxLabAngle(massRatio) -> arcsin(M/m) for m > M, 90° for m = M, else 180° (rad)
//   nucleusRadius(A) -> 1.2 A^⅓ + 1 fm, the radius a nucleus is drawn with, so the projectile's and
//       the target's drawn disks touch at R
//   ATOMIC_RADIUS_FM[Z] the Thomson sphere radii, fm, for Au, Ag, Cu, Al, C (kept here, on the
//       classical side, until particles.js carries atomic radii)
// Tested in tests/unit/rutherford/classical.test.js.

import { E2_MEV_FM, touchingRadius } from './particles.js';

const MAX_STEPS = 40000;

/**
 * Integrate one path in the plane (RK4), from (−reach, b) moving along +x at unit speed, under
 * the acceleration accel(x, y) -> [ax, ay] (fm per unit time², time measured in fm of travel at
 * the starting speed), with steps of 1 % of r but no shorter than minStep. It runs until it is
 * moving away and past the reach, or, with stopR, until it reaches r = stopR, where its last
 * point is put exactly on that circle. Returns { path: [{ x, y, t }], vx, vy } (the final velocity).
 */
function integrate({ accel, b, reach, stopR = 0, minStep = 0 }) {
  let x = -reach; let y = b; let vx = 1; let vy = 0; let t = 0;
  const path = [];
  for (let n = 0; n < MAX_STEPS; n++) {
    const r = Math.hypot(x, y);
    if (stopR && r <= stopR) {
      path.push({ x: (x * stopR) / r, y: (y * stopR) / r, t });
      return { path, vx, vy };
    }
    path.push({ x, y, t });
    if (n > 0 && x * vx + y * vy > 0 && r > reach) break;
    const dt = Math.max(0.01 * r, minStep);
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
  return { path, vx, vy };
}

/** The closest a path of straight segments comes to the origin. */
function closest(path) {
  let best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const p = path[i - 1]; const q = path[i];
    const dx = q.x - p.x; const dy = q.y - p.y;
    const f = Math.min(1, Math.max(0, -(p.x * dx + p.y * dy) / (dx * dx + dy * dy || 1)));
    best = Math.min(best, Math.hypot(p.x + f * dx, p.y + f * dy));
  }
  return best;
}

/**
 * Atomic radii, fm, by Z, for the Thomson sphere: the metallic radius (half the nearest-neighbour
 * distance in the metal; C. Kittel, Introduction to Solid State Physics, 8th ed., table 1.4)
 * for Au, Ag, Cu and Al, and for carbon half the C–C bond in diamond (1.545 Å).
 */
export const ATOMIC_RADIUS_FM = Object.freeze({ 79: 1.442e5, 47: 1.445e5, 29: 1.278e5, 13: 1.432e5, 6: 0.772e5 });

export const nucleusRadius = (A) => 1.2 * Math.cbrt(A) + 1;

/** The lab angle of a projectile scattered through θ_CM, for a projectile-to-target mass ratio m/M. */
export const toLab = (thetaCM, massRatio) => Math.atan2(Math.sin(thetaCM), Math.cos(thetaCM) + massRatio);

/** The largest lab angle a projectile can leave at: arcsin(M/m) for a heavier projectile, 90° for equal masses, else 180°. */
export const maxLabAngle = (massRatio) => (massRatio > 1 ? Math.asin(1 / massRatio) : massRatio === 1 ? Math.PI / 2 : Math.PI);

/**
 * Both bodies along a relative path r(t) = projectile − target, in the lab or CM frame; masses
 * enter as the shares fp = M/(m + M) (the projectile's) and ft = m/(m + M). Lab: the target starts
 * at rest at the origin and the centre of mass moves at ft along +x. CM: the frame moving with the
 * centre of mass, placed so the projectile still comes in at height b and the target along the
 * axis (the centre of mass stands still at (0, ft·b)).
 */
function bodies(path, b, reach, fp, ft, frame) {
  const projectile = []; const target = [];
  for (const { x, y, t } of path) {
    const cx = frame === 'cm' ? 0 : ft * (t - reach); const cy = ft * b;
    projectile.push({ x: cx + fp * x, y: cy + fp * y, t });
    target.push({ x: cx - ft * x, y: cy - ft * y, t });
  }
  return { projectile, target };
}

export function classicalModel({ beam, target, K, model = 'point' }) {
  const massRatio = (beam.mass ?? beam.A) / (target.mass ?? target.A); // nuclear masses when given, else mass numbers
  const Kcm = K / (1 + massRatio);
  const d = (E2_MEV_FM * beam.z * target.Z) / Kcm;
  const R = touchingRadius(beam.A, target.A);
  const fp = 1 / (1 + massRatio); const ft = massRatio / (1 + massRatio);
  const isThomson = model === 'thomson';
  const Ra = isThomson ? ATOMIC_RADIUS_FM[target.Z] : 0;
  // Unit speed, so K_CM = ½·1² (reduced mass 1) and the Coulomb push becomes (d/2)/r² along r̂;
  // inside a Thomson sphere it falls linearly to zero at the centre, (d/2) r/Ra³.
  const k = d / 2; const Ra3 = Ra ** 3;
  const accel = (x, y) => {
    const r2 = x * x + y * y;
    const f = isThomson && r2 < Ra * Ra ? k / Ra3 : k / (r2 * Math.sqrt(r2));
    return [f * x, f * y];
  };
  const minStep = 0.002 * Ra; // through the sphere's centre r → 0, but the force there is gentle
  const run = (b, reach, stopR = 0) => integrate({ accel, b, reach, stopR, minStep });

  const pointThetaCM = (b) => 2 * Math.atan(d / (2 * Math.abs(b)));
  const pointRmin = (b) => (d / 2) * (1 + 1 / Math.sin(pointThetaCM(b) / 2));
  function scatter(b) {
    if (!isThomson) {
      const th = pointThetaCM(b); const rmin = pointRmin(b);
      return { b, theta: toLab(th, massRatio), thetaCM: th, rmin, touching: rmin < R };
    }
    // Far enough out that the Coulomb tail beyond the reach turns it by a negligible amount.
    const { path, vx, vy } = run(Math.abs(b), 10 * Math.max(Ra, Math.abs(b)));
    const th = Math.atan2(Math.abs(vy), vx);
    return { b, theta: toLab(th, massRatio), thetaCM: th, rmin: closest(path), touching: false };
  }
  function shot(b, { reach: asked = 1000 * d, frame = 'lab' } = {}) {
    const s = scatter(b);
    const reach = Math.max(asked, 3 * Ra); // a Thomson path starts well outside the sphere
    const { path } = run(b, reach, s.touching ? R : 0);
    return { ...s, path, ...bodies(path, b, reach, fp, ft, frame) };
  }
  const inFrame = (th, frame) => (frame === 'cm' ? th : toLab(th, massRatio));
  return {
    d,
    R,
    atomRadius: Ra,
    bTouch: !isThomson && R > d ? Math.sqrt(R * (R - d)) : 0,
    massRatio,
    thetaMaxLab: maxLabAngle(massRatio),
    scatter,
    shot,
    sheet: (bMax, n, options) => Array.from({ length: n }, (_, i) => shot(-bMax + (i + 0.5) * ((2 * bMax) / n), options)),
    thetaCurve: (bMax, n = 200, frame = 'lab') => Array.from({ length: n + 1 }, (_, i) => {
      const b = (bMax * i) / n;
      return { b, theta: inFrame(isThomson ? scatter(b).thetaCM : pointThetaCM(b), frame) };
    }),
  };
}
