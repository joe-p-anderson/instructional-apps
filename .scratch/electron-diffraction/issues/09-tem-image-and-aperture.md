# 09: The TEM image and its aperture

Spec: [spec.md](../spec.md)

**What to build:** A student opens the TEM Mode, sees the diffraction pattern inside the microscope, and opens the aperture one ring at a time to watch the image go from blank to a lattice to finer detail. The layout follows ticket 03's verdict.

**Blocked by:** 03 (Mockup: TEM Mode), 07 (One Flake's spots)

**Status:** resolved

- [x] The ray diagram shows the film, objective lens, back focal plane with the aperture, and image plane, and the aperture visibly stops blocked beams.
- [x] The ray diagram has an mrad scale at the aperture and marks the (10) beam's angle, 11.8 mrad, where it leaves the film.
- [x] "Preset apertures" offers three centred sizes: central beam only, + (10), + (11).
- [x] The diffraction pattern is always in view, with the aperture drawn on it, titled "Diffraction pattern" with the subtitle "in the back focal plane". Image and Ray diagram are Display tabs beside it.
- [x] The image is 2.5 nm wide.
- [x] **Show atoms** rings the true atom positions on the image. It is off at first.
- [x] The image spans the boundary between two Flakes with different rotations.
- [x] The page labels the microscope 200 kV, and notes that the lens is ideal and the film is treated as absorbing.
- [x] Engine tests: central beam only gives a uniform image, + (10) gives the 0.246 nm hexagonal period, and + (11) adds finer detail with the same period.
- [x] State publishes the aperture's radius and Show atoms, and a share link restores them.
- [x] The e2e test changes the aperture and the Display tab.

## Comments

Built on branch `ed-09-tem-image-and-aperture`.

- Engine: `tools/electron-diffraction/tem.js`, through `engine.js` (`TEM`, `temBeams`, `admits`, `flakeImage`, `imageFlake`, `flakeAtoms`). Beam signs come from the honeycomb seen from a hexagon centre (−1 for (10) and (20), +2 for (11)); their sizes reuse graphite.js's |F|², so they match Transmission's spot strengths. Absorption sets the (10) beams to 0.10 of the central beam, as in the mockup. `flakeImage` takes any aperture centre and radius and gives a per-Flake `intensity(x, y)` and `mean` (the dark-field brightness ticket 12 needs).
- Engine tests (`tests/unit/electron-diffraction/tem.test.js`): + (11)'s finer detail is tested as the two atoms of each bond, 0.142 nm apart, becoming separate dark dots (with + (10) the bond is nearly as dark as its atoms).
- State publishes all seven TEM keys; `magnification` ('high'), `panelV` (200) and `corrector` (false) are fixed until tickets 12 and 13. Setup keys are the aperture's three numbers and `showAtoms`. Default aperture: + (10).
- The preset Control is a radio group, id `aperture` (value `central`, `10`, `11`, or null when the aperture matches no preset).
- Narrow Displays (under 620 px) stack the pattern above the Image | Ray diagram tabs; nothing scrolls.
