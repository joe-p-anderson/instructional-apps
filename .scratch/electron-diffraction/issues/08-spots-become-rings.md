# 08: Spots become rings

Spec: [spec.md](../spec.md)

**What to build:** A student adds Flakes at random rotations until the spots become Debye rings, and uses a side view linked to the selected planes to see why the beam turns by 2θ.

**Blocked by:** 07 (One Flake's spots)

**Status:** resolved

- [x] The number of Flakes steps through 1, 3, 10, 100 and 1000, and the pattern stays responsive at 1000.
- [x] The Flake view shows the other Flakes as a mosaic behind the selected Flake.
- [x] Picking a spot highlights its whole ring when there is more than one Flake.
- [x] Rotation turns only the selected Flake, and blue circles mark its spots.
- [x] Brightness is rescaled for each number of Flakes, and the page says so.
- [x] Flake rotations come from a fixed seed, so a share link gives the same pattern.
- [x] The side view is a strip below the Flake view and detector. It follows the selected reflection and labels θ, 2θ, L and R, with no values and a note that its angles are exaggerated.
- [x] Engine tests: with many Flakes, every spot of a reflection lies at the ring's radius.

## Comments

- Built on branch `ed-08-spots-become-rings`. Engine (`graphite.js`, through `engine.js`): `FILM.counts` (1, 3, 10, 100, 1000), `flakeRotations(n, rotation)` (the selected Flake first at `rotation`; the other 999 from mulberry32 seed 397, the mockup's, fixed so a share link gives the same pattern; adding Flakes keeps the ones already there) and `filmSpots(V, n, rotation)`. Tests in `tests/unit/electron-diffraction/film.test.js`, including every spot of a reflection at its ring's radius with 1000 Flakes.
- Mode: State and Setup gain `flakes` (Control id `flakes`, the "Number of Flakes" buttons in a section renamed Film). Rotation turns only the selected Flake. Brightness gain is 1.03 / (1 + 0.03 n), so one Flake looks as in ticket 07; the Film hint says brightness is rescaled.
- Detector (`detector.js`): the other Flakes' spots are drawn per ring analytically (the mockup's fast renderer), re-exposed only when V or the number of Flakes changes; with several Flakes the picked ring is tinted orange, the selected Flake's spots are circled in blue with a legend, and a click picks the nearest ring first. The live region adds "Its whole (hk) ring is highlighted."
- Flake view (`flake.js`): a cached mosaic of the other Flakes behind the selected Flake. Side view: new `side.js`, a strip across both panes (stacked third when narrow), a Display `side`; the detector edge (15.5° of 2θ) is drawn at about 26°, plane spacing drawn proportional to d.
- The e2e test checks 1000 Flakes keep a rotation step under 100 ms per frame (about one frame locally).
