# 07: One Flake's spots

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Transmission Mode, sees a single graphite Flake's spot pattern, picks a spot to see which planes make it, rotates the Flake and watches the spots sweep arcs, and raises the voltage to shrink the pattern. The layout follows ticket 01's verdict.

**Blocked by:** 01 (Mockup: Transmission Mode), 05 (The nickel lobe)

**Status:** ready-for-agent

- [ ] The detector shows (10), (11) and a faint (20), and holds all three across 2–5 kV.
- [ ] Picking a spot highlights its planes in the Flake view and names their spacing d. Spots can be picked by keyboard.
- [ ] The Flake rotates by dragging or by its Control, and its spots leave arcs that fade over 5 s. Changing the voltage clears them.
- [ ] The voltage range is one named constant, 2–5 kV, confirmed in ticket 01.
- [ ] No ruler and no values for λ, θ or ring size appear anywhere in the Mode.
- [ ] The page says the Flake is very thin, which is why it shows all its spots at once.
- [ ] Engine tests: six spots per reflection, (11) turned 30° from (10), positions from 2d sin θ = λ and R = L tan 2θ.
- [ ] Engine tests: rotating a Flake turns its spots by the same angle at the same radius, and radius falls as voltage rises.
- [ ] Spot strengths are computed from graphite's structure, and (20) is clearly weaker than (10) and (11).
- [ ] State publishes the voltage, rotation, selected reflection and which of its six spots is picked, and a share link restores them.
- [ ] The e2e test loads the Mode.
