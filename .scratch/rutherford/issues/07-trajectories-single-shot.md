# 07: Trajectories: single shot at a point nucleus

Spec: .scratch/rutherford/spec.md

**What to build:** On the Trajectories tab, the student picks a beam, a target nucleus and K, drags (or types) the impact parameter b, and fires one projectile. Its hyperbola is drawn around a point nucleus. θ and r_min read out live beside the b field, and a θ-against-b plot shows the whole curve with the shot as a dot. The student can zoom from about 1 Å down to a few fm, with a scale bar. A shot that would reach the nucleus stops at the touching radius and is flagged. Layout follows ticket 02's verdict.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] **Classical model:** a pure module with no DOM, separate from the nature engine. It shares only the particle and element data and the touching radius R. For a point nucleus:
  - θ(b) = 2·arctan(d/2b), with d = zZe²/K;
  - r_min = (d/2)(1 + 1/sin(θ/2));
  - the path as a list of points;
  - a sampled θ(b) curve;
  - the touching flag, set when r_min < R, with the path ending at R.

  In this ticket the target is fixed: no recoil, so the lab and CM frames coincide.
- [ ] **Controls:** beam (p, α, ¹²C, ¹⁶O), target nucleus (Au, Ag, Cu, Al, C), K from 0.5 to 100 MeV, b (dragging the projectile on the view sets b and releasing fires; a typed b field in fm beside Fire, where typing moves the handle and Enter or Fire fires, and dragging updates the field live), and Fire. The field and Fire are the keyboard route; the handle is mouse and touch only. A typed b larger than the visible half-height zooms out just enough to show it. A toolbar above the view holds frame and shot type (and, from ticket 08, the model).
- [ ] **View:**
  - a continuous zoom from about 1 Å to a few fm, by plain scroll wheel or trackpad pinch over the view and + / − buttons top-right, always centred on the target's starting position, with no panning;
  - a scale bar, bottom-centre;
  - the b range follows the zoom (the visible half-height; b clamps into it);
  - the touching-radius circle, dashed, labelled "touching distance R = … fm";
  - nuclei drawn with radius 1.2 A^⅓ + 1 fm, so a touching path ends with the projectile (a dot in flight) drawn as a solid disk touching the nucleus disk;
  - the flag banner top-centre over the view: "reaches the nucleus: Rutherford no longer applies".
- [ ] **Readouts:** θ and r_min, each a Revealable layer (the b field shows b).
- [ ] **θ(b) plot,** an inset bottom-right over the view, with the current shot as a dot and a collapse button (starts open; the choice persists).
- [ ] **State:** Setup keys `beam`, `target`, `K`, `b`, `zoom`; published `theta`, `rmin`, `touching`.
- [ ] **Node tests:**
  - θ(b) and r_min match the analytic formulas;
  - b = 0 gives θ = 180° and r_min = d;
  - integrated paths agree with the analytic θ within a small tolerance;
  - the touching flag sets exactly when the analytic r_min < R.
- [ ] **Playwright:** extend the Standalone spec. Firing a shot (by Fire, by Enter in the b field, and by dragging the handle) shows the readouts, and State publishes them. A typed b beyond the view zooms out.
