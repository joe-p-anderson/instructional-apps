# 10: Counting chamber: ladder inset on narrow Displays, and detector label against the beam text

Spec: .scratch/rutherford/spec.md

**Status:** resolved

**Blocked by:** none

**What to fix** (both in `tools/rutherford/chamber.js`, `picture()`):
- On a narrow Display the ladder side-view inset (top left) overlaps the chamber. The picture is laid out on a 640 × 472 grid scaled by k to fit, but labels have a 13 CSS px floor (`fs(base) = max(base, 13 / k)`). As k drops, the text-sized inset grows in grid units and runs into the chamber circle (centre (310, 278), R = 168) and its title.
- At high arm angles (about 150–170°) the end-anchored "Silicon detector / … collimator" label lands on the beam pipe text at the upper left ("Beam pipe" and the machine name sit above the pipe).

**Decisions (grilling, 2026-12-14):**
- [x] **Ladder inset hides when it would overlap.** This is a geometric test in `picture()`, not a width threshold: using the inset box already computed from `fs` (x0 − 6, 12, boxW, height), leave the inset out when that box meets the chamber wall (the circle of radius R + 4 about (cx, cy)) or the "scattering chamber (vacuum), top view" title box. Nothing replaces it: the Foil select and the "Target ladder / Au 0.05 µm" label already name the slot in the beam. Rejected: rotating the apparatus 90° on portrait (the inset stays text-sized, the beam would stop matching the Trajectories view's left-to-right, and there would be two sets of label rules); moving the inset into the DOM.
- [x] **All beam pipe text goes below the pipe:** "Beam pipe", the machine name, then the beam/K line, stacked from cy + 12 down. The upper half then belongs to the arm and its label (the arm sweeps 10–170° only), and the lower half to the beam and ladder labels. Check at the floor scale (a narrow Display) that the beam text block clears the "Target ladder" label at the lower left (cx − 40, cy + 50 +). If they touch, push the ladder label down or right, never back above the pipe.
- [x] Update the `chamber.js` header comment (the inset hides when it would overlap; where the beam labels are).
- [x] **Tests (e2e):** at a narrow viewport (the 375 px mobile preset) the chamber SVG has no "ladder, side view" text, and at desktop width it has. At angle 170° the bounding boxes of the "Silicon detector" text and the "Beam pipe" text don't intersect (`getBBox` / `getBoundingClientRect` on the SVG text nodes), at both widths.

## Comments

Implemented on branch `rutherford-09-11-view-and-panel-fixes`.

- **Inset:** `picture()` computes the inset's box (as before, from `fs`) and returns without drawing it when the box's nearest point to the centre is within R + 4 or it meets the title's box. Text boxes are estimated at 0.55 em a character (`textBox`), the same estimate the detector label already used. At 1366 × 768 the inset shows; at 700 × 700 it is left out.
- **Beam labels:** "Beam pipe", the machine and the beam/K line now stack below the pipe from cy + 12. If the "Target ladder" label's box meets theirs, it moves down below them, with the leader line following.
- **Detector label:** past 100° its first line is also capped at cy − 14 − one line, so the second line ("… collimator") stays above the pipe.
- **Tests (e2e):** "the chamber at 1366 / 700 px …" set the arm to 170° and compare the SVG text nodes' client boxes: the inset title is present or absent; the detector and ladder labels don't meet "Beam pipe" or the machine name; and "Beam pipe" is below "Silicon detector". The ticket asked for 375 px, but at 375 px the Standalone page leaves the Display only about 65 px wide (the narrow Tool grid, framework ticket 16), so 700 px is used as the narrow case.
- **Left as it was:** below about 600 px of window the Display is about 260 px wide, and at the 13 px label floor the detector label crowds the chamber wall and the angle labels at some angles. That is the same narrow-grid problem; revisit once framework ticket 16 lands.
- **Follow-up (review in the browser):** the "scattering chamber (vacuum), top view" title met the detector label with the arm near 90°. It now sits under the chamber (baseline cy + R + 8 + 0.8 em, kept inside the grid), and the chamber moves up 16 grid units (cy 278 → 262) into the space the title left, to make room. The chamber e2e test also sets 90° and checks that the title meets neither the detector labels nor the ladder labels, and sits below them. In a Display about 260 px wide the title is kept inside the grid and presses on the wall, like the rest of that narrow-grid crowding.
- **After merging main (framework ticket 16, the Controls bar):** a narrow window now gives the Display its full width, so the narrow e2e case is back to 375 × 812, as the ticket first asked (700 px is no longer narrow, and its Controls sit in the closed bar). The test sets the arm angle through the Control instead of the slider.
