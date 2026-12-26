# 04: Mockup: Squaring

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how squaring looks and behaves before it is added to the Focus and align Mode. Start from the spec's sections "Mockup 4: Squaring", "Squaring" and "Engine: squaring", and reuse the eyepiece view approved in ticket 01. It is not part of the Tool and does not ship.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Controls for the telescope tilt, the table screw of the face in front, and the face (1, 2 or 3).
- [ ] The eyepiece view shows the Reflection above or below the Cross hairs, and a side view exaggerates the tilts and says so.
- [ ] One matched face can hide a tilted telescope. Correcting in one place only never works. Half at each converges in two or three trips.
- [ ] The page says that small tilts barely change a measured angle.
- [ ] Every variant in the spec's open-points table can be switched on the page.
- [ ] Exaggerations, simplifications and assumed dimensions are marked on the page.
- [ ] Every Control works from the keyboard.
- [ ] The page is checked at 1280 × 800 and 390 × 812.
- [ ] The prototype is committed on its own branch, `prototype/spectrometer-squaring`, not merged into the Tool.
- [ ] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match before its build tickets start.
