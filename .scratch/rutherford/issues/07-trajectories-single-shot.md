# 07: Trajectories: single shot at a point nucleus

Spec: .scratch/rutherford/spec.md

**What to build:** On the Trajectories tab, the student picks a beam, a target nucleus and K, drags (or types) the impact parameter b, and fires one projectile. Its hyperbola is drawn around a point nucleus. θ and r_min read out live beside the b field, and a θ-against-b plot shows the whole curve with the shot as a dot. The student can zoom from about 1 Å down to a few fm, with a scale bar. A shot that would reach the nucleus stops at the touching radius and is flagged. Layout follows ticket 02's verdict.

**Blocked by:** 02, 03

**Status:** resolved

- [x] **Classical model:** a pure module with no DOM, separate from the nature engine. It shares only the particle and element data and the touching radius R. For a point nucleus:
  - θ(b) = 2·arctan(d/2b), with d = zZe²/K;
  - r_min = (d/2)(1 + 1/sin(θ/2));
  - the path as a list of points;
  - a sampled θ(b) curve;
  - the touching flag, set when r_min < R, with the path ending at R.

  In this ticket the target is fixed: no recoil, so the lab and CM frames coincide.
- [x] **Controls:** beam (p, α, ¹²C, ¹⁶O), target nucleus (Au, Ag, Cu, Al, C), K from 0.5 to 100 MeV, b (dragging the projectile on the view sets b and releasing fires; a typed b field in fm beside Fire, where typing moves the handle and Enter or Fire fires, and dragging updates the field live), and Fire. The field and Fire are the keyboard route; the handle is mouse and touch only. A typed b larger than the visible half-height zooms out just enough to show it. A toolbar above the view holds frame and shot type (and, from ticket 08, the model).
- [x] **View:**
  - a continuous zoom from about 1 Å to a few fm, by plain scroll wheel or trackpad pinch over the view and + / − buttons top-right, always centred on the target's starting position, with no panning;
  - a scale bar, bottom-centre;
  - the b range follows the zoom (the visible half-height; b clamps into it);
  - the touching-radius circle, dashed, labelled "touching distance R = … fm";
  - nuclei drawn with radius 1.2 A^⅓ + 1 fm, so a touching path ends with the projectile (a dot in flight) drawn as a solid disk touching the nucleus disk;
  - the flag banner top-centre over the view: "reaches the nucleus: Rutherford no longer applies".
- [x] **Readouts:** θ and r_min, each a Revealable layer (the b field shows b).
- [x] **θ(b) plot,** an inset bottom-right over the view, with the current shot as a dot and a collapse button (starts open; the choice persists).
- [x] **State:** Setup keys `beam`, `target`, `K`, `b`, `zoom`; published `theta`, `rmin`, `touching`.
- [x] **Node tests:**
  - θ(b) and r_min match the analytic formulas;
  - b = 0 gives θ = 180° and r_min = d;
  - integrated paths agree with the analytic θ within a small tolerance;
  - the touching flag sets exactly when the analytic r_min < R.
- [x] **Playwright:** extend the Standalone spec. Firing a shot (by Fire, by Enter in the b field, and by dragging the handle) shows the readouts, and State publishes them. A typed b beyond the view zooms out.

## Comments

Implemented on branch `rutherford-07-trajectories-single-shot`. Notes for ticket 08 and others:

- **Classical model** `tools/rutherford/classical.js` (pure; tests `tests/unit/rutherford/classical.test.js`): `pointNucleus({ beam: { z, A }, target: { Z, A }, K })` returns `{ d, R, bTouch, scatter(b), shot(b, { reach }), thetaCurve(bMax, n) }`; `nucleusRadius(A)` = 1.2 A^⅓ + 1 fm. `scatter` is analytic (θ in radians, r_min in fm, touching = r_min < R); `shot` adds the integrated `path: [{ x, y, t }]` (RK4, dt = 0.01 r, from (−reach, b) at unit speed; t is fm of travel, used to animate). The integrator `integrate({ accel, b, reach, stopR })` takes the acceleration as a function: Thomson only changes `accel` (linear inside the sphere). For two-body (08): d must come from K_CM (d = zZe²/K_CM) and the path is the relative coordinate; map it to both bodies (lab: target starts at rest at the origin) and convert θ_CM → θ_lab. Today `d = zZe²/K` with the lab K because the target is fixed; the Mode publishes `theta` in degrees.
- **Shared data:** `particles.js` gained only `touchingRadius(beamA, targetA)` (appended; existing entries untouched) and one header line. The Trajectories beams and targets come from `tools/rutherford/particles-interim.js` (`TRAJECTORY_BEAMS` p, alpha, C12, O16; `TRAJECTORY_TARGETS` Au, Ag, Cu, Al, C; just name, z/Z, A), each entry `BEAMS.x ?? stand-in`, so ticket 04's entries pass through if it uses those ids. I couldn't add them to `particles.js` because the Counting beam select lists every `BEAMS` entry and has K ranges for α only. Once 04 lands: delete `particles-interim.js` and import `BEAMS`/`ELEMENTS` in `modes/trajectories.js` (if 04 picks other ids, nothing else changes: the pickers list whatever the table has). The atomic radii Thomson needs are not there yet.
- **Setup:** `zoom` is the view's visible half-height in fm (3 fm to 10⁵ fm = 1 Å), which is also b's range: b clamps into it on zoom-in; a b beyond it (typed, restored or shared) zooms out to 1.1 × b. b ≥ 0 (the handle stops at the axis). K 0.5–100 MeV on a log slider. Defaults: α on Au, 5 MeV, b = 30 fm, zoom 100 fm.
- **Readouts and State:** State publishes `theta` (°), `rmin` (fm), `touching` for the current b at all times (analytic). The readouts show the fired shot after it lands and "—" while aiming (typing or dragging clears the shot; changing beam, target or K fires again at the same b). A touching shot reads θ "— (reaches R)" and r_min "R = … fm".
- **Revealable layers:** `thetaLayer` (θ readout and the θ(b) inset) and `rminLayer` (r_min readout), ids in `tools/rutherford/layers.js`. They are Controls on the readout rows themselves (no checkbox): `get()` is whether shown, `set(bool)` shows or hides.
- **b handle:** a DOM disk `.rf-b-handle` over the canvas, `aria-hidden`, no tabindex, pointer events only; it belongs to the `b` Control (lock/hide `b` locks/hides the handle). `zoom` is a Control on the + / − buttons.
- **Toolbar:** Frame (Lab / CM) and Shot (Single / Sheet) as segmented buttons with only Lab and Single enabled; CM and Sheet are disabled ("Coming in a later version"). 08 makes them Controls (and Setup key `frame`) and adds the model toggle.
- **View** `trajectory-view.js`: canvas, scale = (H/2)/zoom px per fm, the path's in-view part flies in 1.8 s, reach = max(1.2 × view half-diagonal, 200 d). The scale bar is ≤ W/8 so it clears the inset. The θ(b) inset `theta-plot.js` collapses to a "θ(b)" button (kept for the page's life, not saved).
