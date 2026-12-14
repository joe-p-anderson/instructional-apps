# 08: Trajectories: sheet, Thomson atom and recoil

Spec: .scratch/rutherford/spec.md

**What to build:** The student can:
- fire a uniform sheet of parallel projectiles, showing how few come near the nucleus and the Coulomb shadow behind it;
- switch the target to a Thomson atom and find that nothing turns back;
- watch the target nucleus recoil, and switch between the Lab and CM frames, to see why a heavy beam can't backscatter off a light nucleus.

**Blocked by:** 07

**Status:** resolved

- [x] **Sheet:** the model gives N parallel trajectories evenly spaced in b across the visible range. The view plays them as an animated wavefront of particles leaving faint trails (ticket 02 Sheet C). With recoil, one target is drawn fixed at the origin; each path is its own two-body path in the chosen frame, and a note says "each path is a separate nucleus; recoil shown in Single shot".
- [x] **Thomson atom:** target model Point nucleus (default) or Thomson atom, switched by a toggle in the toolbar above the view; switching animates the sphere collapsing to a point and back.
  - The atom is a uniform sphere of charge Ze at the element's atomic radius, with the electrons ignored.
  - The force is Coulomb outside the sphere and linear inside it; paths are integrated numerically.
  - No touching circle in Thomson mode.
- [x] **Recoil:**
  - two-body motion integrated in the CM frame, with both bodies drawn;
  - a Lab/CM toggle, Lab by default;
  - lab θ includes the maximum lab angle for a heavier projectile.

  Readouts show θ in the current frame.
- [x] **θ(b) plot:** follows the target model and the frame.
- [x] **State:** Setup keys gain `model` (`point` | `thomson`) and `frame` (`lab` | `cm`); `thetaCM` is published.
- [x] **Node tests:**
  - a sheet gives N evenly spaced b values;
  - for a Thomson atom with α on Au at a few MeV, the largest deflection over all b is a tiny fraction of a degree;
  - momentum is conserved along a two-body path;
  - lab θ never exceeds the maximum lab angle for a heavy beam;
  - lab and CM θ agree as the target mass → ∞.

## Comments

Implemented on branch `rutherford-08-sheet-thomson-recoil` (merged with `rutherford` at a9721bd, ticket 04 in).

- **Classical model** `tools/rutherford/classical.js`: `pointNucleus` is replaced by `classicalModel({ beam, target, K, model = 'point' | 'thomson' })`. Everything is two-body: d = zZe²/K_CM with K_CM = K·M/(m + M) (masses are particles.js's nuclear `mass` when given, else A), so ticket 07's d values moved by M/(m + M) and its tests were updated to match. `scatter(b)` gives `theta` (lab) and `thetaCM`; `shot(b, { reach, frame })` adds `projectile` and `target` paths in the frame; `sheet(bMax, n, …)` gives n shots at the middles of n equal strips across −bMax…bMax (both signs: the whole visible height); `thetaCurve(bMax, n, frame)`. Also `toLab`, `maxLabAngle`, `thetaMaxLab`, `atomRadius`.
- **CM frame placement:** the CM frame moves with the centre of mass but is placed so the projectile still comes in at height b and the target along the axis (the CM stands still at (0, m/(m+M)·b)). That keeps the b bracket, handle and sheet heights the same in both frames; the alternative (CM at the view centre) would put the incoming line at M/(m+M)·b, off the handle.
- **Thomson atom:** linear force inside the sphere, Coulomb outside, RK4 with a step floor of 0.002 Ra so a path through the centre doesn't stall; a Thomson path starts at least 3 Ra out whatever reach is asked; θ from the final velocity, r_min the closest point of the path (segment-wise). Largest deflection for α on Au is about d/Ra (0.019° at 5 MeV, 0.047° at 2 MeV). **Atomic radii** live on the classical side, `ATOMIC_RADIUS_FM` in classical.js keyed by Z: metallic radii (half the nearest-neighbour distance, Kittel table 1.4) Au 1.442, Ag 1.445, Cu 1.278, Al 1.432 Å, and C 0.772 Å (half the diamond bond). Reconcile into particles.js if it ever carries radii.
- **State:** `theta` is always the lab angle and `thetaCM` the CM angle, whatever the frame (so an Activity can check either without depending on the view); the θ readout shows the current frame first with the other in brackets ("48.6° lab (CM 139.2°)"). Setup keys gain `model` and `frame`; `shot` (Single / Sheet) is a Control but not a Setup key.
- **Toolbar:** three segmented Controls `model` ("Target model"), `frame`, `shot`. Switching model animates the sphere radius between Ra and the drawn nucleus radius geometrically (smoothstep in log r over 1.1 s) so the collapse shows at any zoom, and fires again. Switching frame redraws the same shot. Switching to Sheet fires a sheet at once; Single goes back to aiming. In Sheet the b bracket and handle hide, the readouts show "—", and zooming clears the sheet (it spans the old view).
- **View:** the touching circle is drawn about the target's current position and only for the point nucleus (not during the collapse). A finished single shot leaves the target where it was when the projectile left the view. For light targets (O on C) the recoiling target leaves the view too; its dashed trail shows where it went. The sheet is 41 paths flown as a wavefront over 4.2 s with faint trails, one fixed target at the origin, the note top-centre, and "Coulomb shadow →" for the point nucleus. The θ(b) inset labels its axis θ (lab) / θ (CM), draws the maximum lab angle dashed for a heavier-or-equal beam in the lab, and in Thomson mode notes "largest θ in view ≈ …".
- **Tests:** unit tests in tests/unit/rutherford/classical.test.js (sheet spacing, Thomson tiny deflection and point-charge outside, momentum and energy along a lab two-body path, exit angles in each frame, the O-on-C 48.59° maximum, equal masses ≤ 90°, lab → CM as M → ∞). E2E in tests/e2e/rutherford-standalone.spec.js: Thomson toggle, O on C lab/CM, sheet note, model/frame through a share link; ticket 07's readout assertions now expect the "lab (CM …)" form.
