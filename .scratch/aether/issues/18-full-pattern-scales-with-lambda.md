# 18: Full pattern scales with λ; a small fixed box where the rings run flat

Spec: .scratch/aether/spec.md (builds on the eyepiece's Full pattern view from the aether revisit).

**What to fix:** The Interference Mode's Full pattern view in the eyepiece has two problems:
- It always draws the same number of ring orders out to the field's edge, whatever λ is.
- The box round the patch the Microscope shows changes size with λ.

The screen is fixed, so changing λ should change the size of the pattern. The box should be fixed and sit far enough out that the rings inside it look flat.

- **Ring scale:** ring radius² ∝ λ. The constant is set so the box always holds as many fringes as the Microscope's field shows at the same λ and display size. The two views then agree, and inside the box the fringe spacing follows λ just as the Microscope's does. With the field radius R about 200 px, that gives about 15 ring orders to the edge at 400 nm and about 8.5 at 700 nm.
- **Box:** a fixed square of side 0.16 R, centred at 0.85 R right of the centre (it was at 0.62 R, up to 0.67 R across). Across the box's height the rings bow by under about 10% of a fringe at 400 nm, and the spacing varies by about ±9% across its width.
- **White light:** no special case. Its pattern is in fringes of λ, so moving the λ slider leaves the physical white-light rings where they are.

**Status:** resolved

- [x] Exported pure geometry for the Full pattern, `fullPattern(R, spacing)`, used by the drawing.
- [x] Unit tests: the box's size and position don't depend on λ; the box holds the Microscope field's fringe count; the number of orders to the edge ∝ 1/λ (ring radius ∝ √λ); the rings' sagitta across the box is under 10% of a fringe at 400 nm.
- [x] The eyepiece's header comment describes the new Full pattern.
- [x] Run the existing suites (no new e2e, per the spec's e2e budget).

## Comments

- 2026-12-04 (agent): Built on branch `aether-full-pattern`. `fullPattern(R, spacing)` in tools/aether/eyepiece.js returns `{ rho2, boxX, half, orders }`, with rho2 = BOX_SIDE·BOX_AT·R·PX_PER_MM·spacing (BOX_AT 0.85, BOX_SIDE 0.16). RINGS is gone. Unit tests are in tests/unit/aether/eyepiece.test.js. Checked by screenshot at 1366×768 (R ≈ 258 px): about 19 orders at 400 nm, 11 at 700 nm; the box doesn't move. The full suites pass apart from one semiconductors solver timing test, which fails on main too.
