# 10: Counting chamber: ladder inset on narrow Displays, and detector label against the beam text

Spec: .scratch/rutherford/spec.md

**Status:** ready-for-agent

**Blocked by:** none

**What to fix** (both in `tools/rutherford/chamber.js`, `picture()`):
- On a narrow Display the ladder side-view inset (top left) overlaps the chamber. The picture is laid out on a 640 × 472 grid scaled by k to fit, but labels have a 13 CSS px floor (`fs(base) = max(base, 13 / k)`). As k drops, the text-sized inset grows in grid units and runs into the chamber circle (centre (310, 278), R = 168) and its title.
- At high arm angles (about 150–170°) the end-anchored "Silicon detector / … collimator" label lands on the beam pipe text at the upper left ("Beam pipe" and the machine name sit above the pipe).

**Decisions (grilling, 2026-12-14):**
- [ ] **Ladder inset hides when it would overlap.** This is a geometric test in `picture()`, not a width threshold: using the inset box already computed from `fs` (x0 − 6, 12, boxW, height), leave the inset out when that box meets the chamber wall (the circle of radius R + 4 about (cx, cy)) or the "scattering chamber (vacuum), top view" title box. Nothing replaces it: the Foil select and the "Target ladder / Au 0.05 µm" label already name the slot in the beam. Rejected: rotating the apparatus 90° on portrait (the inset stays text-sized, the beam would stop matching the Trajectories view's left-to-right, and there would be two sets of label rules); moving the inset into the DOM.
- [ ] **All beam pipe text goes below the pipe:** "Beam pipe", the machine name, then the beam/K line, stacked from cy + 12 down. The upper half then belongs to the arm and its label (the arm sweeps 10–170° only), and the lower half to the beam and ladder labels. Check at the floor scale (a narrow Display) that the beam text block clears the "Target ladder" label at the lower left (cx − 40, cy + 50 +). If they touch, push the ladder label down or right, never back above the pipe.
- [ ] Update the `chamber.js` header comment (the inset hides when it would overlap; where the beam labels are).
- [ ] **Tests (e2e):** at a narrow viewport (the 375 px mobile preset) the chamber SVG has no "ladder, side view" text, and at desktop width it has. At angle 170° the bounding boxes of the "Silicon detector" text and the "Beam pipe" text don't intersect (`getBBox` / `getBoundingClientRect` on the SVG text nodes), at both widths.

## Comments
