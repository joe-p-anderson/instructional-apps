# 12: Off-centre aperture and dark-field

Spec: [spec.md](../spec.md)

**What to build:** In Standalone mode, a student moves the aperture off-centre to make line fringes or a dark-field image, and drops to low magnification to see which Flakes light up. The Activity is unchanged.

**Blocked by:** 09 (The TEM image and its aperture), 11 (The Activity, Parts 2 and 3)

**Status:** resolved

- [x] The aperture can be moved over the diffraction pattern by dragging and by keyboard.
- [x] "Manual aperture control" sets the centre's r (0–25 mrad) and θ (0–360°) and the radius (0.5–25 mrad), and stays in step with dragging.
- [x] "Preset apertures" adds two off-centre settings: central + one (10) beam, and one (10) beam only.
- [x] Show atoms is unavailable at low magnification.
- [x] The central beam plus one (10) spot gives 0.213 nm line fringes, with an engine test.
- [x] Low magnification shows a mosaic of Flakes: nearly alike in bright-field, and in dark-field only the Flakes diffracting into the aperture light up, with an engine test.
- [x] The ray diagram follows the aperture's position.
- [x] State publishes the aperture position and magnification, and a share link restores them.
- [x] The manual aperture Controls, the off-centre presets, dragging and magnification are all unavailable in every Task of the Activity, with a runner-level test.

## Comments

Built on branch `ed-12-off-centre-aperture-and-dark-field`.

- Engine (`tem.js`, through `engine.js`): `TEM.offCentre` holds the two off-centre presets (central + one (10) beam `{ r: 6, theta: 2, radius: 6.4 }`; one (10) beam only `{ r: 11.8, theta: 8, radius: 1.5 }`, both on Flake 1's (10) spot at 8°, as in the mockup). `TEM.lowWidth` is 120 nm. `mosaic(seed = 7)` gives the low-magnification Flakes (the two boundary Flakes either side of the centre, then ~170 at seeded random rotations and thicknesses 0.9–1.1); `mosaicFlake(flakes, x, y)` picks the nearest. `flakeImage` takes an optional `thickness` (default 1; a thicker Flake moves a little amplitude from the central beam into the diffracted ones, as in the mockup) so the bright-field mosaic is nearly alike rather than identical.
- Engine tests: 0.213 nm straight line fringes in Flake 1 only; one-spot dark field flat and lit only in Flake 1; the mosaic is seeded and shows many Flakes; bright-field Flakes within 15% of each other; in dark field exactly the Flakes with a beam in the aperture light up (about 30% of them with the 1.5 mrad preset).
- Mode: Standalone-only Controls `apertureOffCentre` (radio group, same visual group as `aperture`), `apertureR`, `apertureTheta`, `apertureRadius` (sliders), `aperturePosition` (2-D kit handle over the pattern, sized to the aperture; 0.5 mrad per arrow key, 2.5 with Shift), `magnification` (radio group High/Low). All stay in step through one `sync()`. `magnification` is now a Setup key (so the share link carries it). Show atoms is disabled at low magnification. A Standalone-only section whose Controls an Activity hides all disappears (CSS `.ed-solo`).
- Runner test: every TEM Task hides the six ids, and they stay hidden through the Part. The ids are in `layers.js` `STANDALONE_ONLY.tem` and each TEM Task's `hide`.
