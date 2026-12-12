# 07: Trajectories: single shot at a point nucleus

Spec: .scratch/rutherford/spec.md

**What to build:** On the Trajectories tab, the student picks a beam, a target nucleus and K, drags the impact parameter b, and fires one projectile. Its hyperbola is drawn around a point nucleus. b, θ and r_min read out live, and a θ-against-b plot shows the whole curve with the shot as a dot. The student can zoom from about 1 Å down to a few fm, with a scale bar. A shot that would reach the nucleus stops at the touching radius and is flagged. Layout follows ticket 02's verdict.

**Blocked by:** 02, 03

**Status:** ready-for-agent

- [ ] **Classical model:** a pure module with no DOM, separate from the nature engine. It shares only the particle and element data and the touching radius R. For a point nucleus:
  - θ(b) = 2·arctan(d/2b), with d = zZe²/K;
  - r_min = (d/2)(1 + 1/sin(θ/2));
  - the path as a list of points;
  - a sampled θ(b) curve;
  - the touching flag, set when r_min < R, with the path ending at R.

  In this ticket the target is fixed: no recoil, so the lab and CM frames coincide.
- [ ] **Controls:** beam (p, α, ¹²C, ¹⁶O), target nucleus (Au, Ag, Cu, Al, C), K from 0.5 to 100 MeV, b (draggable in the view and as a Control), and Fire.
- [ ] **View:**
  - a continuous zoom from about 1 Å to a few fm;
  - a scale bar;
  - the b range follows the zoom;
  - the touching-radius circle;
  - the flag "reaches the nucleus: Rutherford no longer applies".
- [ ] **Readouts:** b, θ and r_min, each a Revealable layer.
- [ ] **θ(b) plot,** with the current shot as a dot.
- [ ] **State:** Setup keys `beam`, `target`, `K`, `b`, `zoom`; published `theta`, `rmin`, `touching`.
- [ ] **Node tests:**
  - θ(b) and r_min match the analytic formulas;
  - b = 0 gives θ = 180° and r_min = d;
  - integrated paths agree with the analytic θ within a small tolerance;
  - the touching flag sets exactly when the analytic r_min < R.
- [ ] **Playwright:** extend the Standalone spec. Firing a shot shows the readouts, and State publishes them.
