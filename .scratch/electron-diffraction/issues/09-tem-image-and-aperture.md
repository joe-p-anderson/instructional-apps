# 09: The TEM image and its aperture

Spec: [spec.md](../spec.md)

**What to build:** A student opens the TEM Mode, sees the diffraction pattern inside the microscope, and opens the aperture one ring at a time to watch the image go from blank to a lattice to finer detail. The layout follows ticket 03's verdict.

**Blocked by:** 03 (Mockup: TEM Mode), 07 (One Flake's spots)

**Status:** ready-for-agent

- [ ] The ray diagram shows the film, objective lens, back focal plane with the aperture, and image plane, and the aperture visibly stops blocked beams.
- [ ] The ray diagram has an mrad scale at the aperture and marks the (10) beam's angle, 11.8 mrad, where it leaves the film.
- [ ] "Preset apertures" offers three centred sizes: central beam only, + (10), + (11).
- [ ] The diffraction pattern is always in view, with the aperture drawn on it, titled "Diffraction pattern" with the subtitle "in the back focal plane". Image and Ray diagram are Display tabs beside it.
- [ ] The image is 2.5 nm wide.
- [ ] **Show atoms** rings the true atom positions on the image. It is off at first.
- [ ] The image spans the boundary between two Flakes with different rotations.
- [ ] The page labels the microscope 200 kV, and notes that the lens is ideal and the film is treated as absorbing.
- [ ] Engine tests: central beam only gives a uniform image, + (10) gives the 0.246 nm hexagonal period, and + (11) adds finer detail with the same period.
- [ ] State publishes the aperture's radius and Show atoms, and a share link restores them.
- [ ] The e2e test changes the aperture and the Display tab.
