# 07: One Flake's spots

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Transmission Mode, sees a single graphite Flake's spot pattern, picks a spot to see which planes make it, rotates the Flake and watches the spots sweep arcs, and raises the voltage to shrink the pattern. The layout follows ticket 01's verdict.

**Blocked by:** 01 (Mockup: Transmission Mode), 05 (The nickel lobe)

**Status:** resolved

- [x] The detector shows (10), (11) and a faint (20), and holds all three across 2–5 kV.
- [x] Picking a spot highlights its planes in the Flake view and names their spacing d. Spots can be picked by keyboard.
- [x] The Flake rotates by dragging or by its Control, and its spots leave arcs that fade over 5 s. Changing the voltage clears them.
- [x] The voltage range is one named constant, 2–5 kV, confirmed in ticket 01.
- [x] No ruler and no values for λ, θ or ring size appear anywhere in the Mode.
- [x] The page says the Flake is very thin, which is why it shows all its spots at once.
- [x] Engine tests: six spots per reflection, (11) turned 30° from (10), positions from 2d sin θ = λ and R = L tan 2θ.
- [x] Engine tests: rotating a Flake turns its spots by the same angle at the same radius, and radius falls as voltage rises.
- [x] Spot strengths are computed from graphite's structure, and (20) is clearly weaker than (10) and (11).
- [x] State publishes the voltage, rotation, selected reflection and which of its six spots is picked, and a share link restores them.
- [x] The e2e test loads the Mode.

## Comments

- Built on branch `ed-07-one-flakes-spots`. Engine: `tools/electron-diffraction/graphite.js` behind `engine.js` (`GRAPHITE`, `reflection(id)`, `flakeSpots(V, rotation)`, V in volts); tests in `tests/unit/electron-diffraction/graphite.test.js`. Mode: `modes/transmission.js`, drawings in `flake.js` and `detector.js`.
- Spot strengths: kinematic |F|² of one honeycomb layer (1 : 4 : 1 for (10), (11), (20)) times carbon's electron scattering factor squared (Peng et al. 1996), giving 1 : 0.89 : 0.14. No Debye–Waller factor.
- The detector's half-angle is 15.5° of 2θ (holds (20) at 2 kV, 14.8°), fixed for every V.
- State V is in kV (2–5, steps of 0.05); the engine takes volts. `flakes` is not yet State: ticket 08 adds it with the number of Flakes, the mosaic and the side view.
- For ticket 08: a film of N Flakes is `flakeSpots(V, rotation_i)` per Flake; `drawDetector` stamps whatever spots it is given into one light buffer, and the trails already work per rotation bin.
