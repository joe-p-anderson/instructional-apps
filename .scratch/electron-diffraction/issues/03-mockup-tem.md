# 03: Mockup: TEM Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the TEM Mode looks and behaves before it is built, including its Standalone-only features. Start from the spec's wireframe "Mockup 3: TEM". Physics can be rough, but the image should come from adding the admitted beams. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The ray diagram shows coloured central, (10) and (11) beams, with the aperture stopping the blocked ones.
- [x] Three centred aperture sizes change the image across a boundary between two Flakes.
- [x] The screen toggles between Image and Diffraction pattern, with a version showing both for comparison.
- [x] The off-centre aperture, low magnification and resolution panel are sketched and marked Standalone only.
- [x] The resolution panel is shown as something an Activity can hide, so not as a Display tab.
- [x] Every other variant in the spec's open-points table can be switched on the page.
- [x] The instructor can judge whether the step from + (10) to + (11) is obvious by eye.
- [x] The page is checked at laptop size and on a narrow screen.
- [x] The prototype is committed on its own branch, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match.

## Answer

**Approved (2026-12-15).** Branch `prototype/electron-diffraction-tem`, commit `2e4f0ff`. The spec's TEM sections and tickets 09, 11, 12 and 13 are updated to match.

- **Screen:** no toggle. The diffraction pattern is always in view, with **Image** and **Ray diagram** in Display tabs beside it. The layout is the same in Standalone mode and the Activity. The toggle and the three-in-a-row layout were tried and dropped; the toggle is on the first commit, `40f5275`.
- **Pane label:** "Diffraction pattern", with the subtitle "in the back focal plane". The caption says that beams leaving the film at the same angle meet at one spot there.
- **Aperture, Activity:** three preset sizes, under "Preset apertures" (A). No dragging.
- **Aperture, Standalone:** "Preset apertures" adds two off-centre settings, central + one (10) beam and one (10) beam only. "Manual aperture control" has the centre's r (0–25 mrad) and θ (0–360°) and the radius (0.5–25 mrad). The aperture also drags on the pattern. All of these stay in step. The x and y Controls were dropped.
- **Units:** mrad. The ray diagram has an mrad scale at the aperture and marks the (10) beam's angle, 11.8 mrad, where it leaves the film. The caption says 10 mrad is only 0.57°.
- **Resolution panel:** kept, Standalone only, as a minimizable panel inside the Ray diagram tab. Starts minimized.
- **Image width:** 2.5 nm, so the step from + (10) to + (11) is obvious by eye.
- **Atoms:** a **Show atoms** switch rings the true atom positions, off at first and unavailable at low magnification. Without it, students may take the bright dots in + (10) for atoms; they are the empty hexagon centres.
- **Screen sizes:** checked at 1366 × 768 and 390 × 812.
