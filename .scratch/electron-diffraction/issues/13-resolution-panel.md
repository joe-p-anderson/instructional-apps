# 13: Resolution panel

Spec: [spec.md](../spec.md)

**What to build:** In Standalone mode, a student compares the electron's wavelength with what a real lens can resolve, and turns on an aberration corrector to see what the 1998 advance changed.

**Blocked by:** 09 (The TEM image and its aperture), 11 (The Activity, Parts 2 and 3)

**Status:** ready-for-agent

- [ ] The panel sits under the rays in the Ray diagram tab. Its title bar minimizes and opens it, and it starts minimized.
- [ ] The panel plots resolution against aperture angle: diffraction, spherical aberration and the total.
- [ ] It has its own voltage, 1–300 kV, and shows λ both relativistic and Newtonian.
- [ ] A corrector toggle removes the spherical aberration.
- [ ] Markers at 0.213 nm and 0.123 nm show whether graphite's spacings are resolved.
- [ ] Engine tests: at 200 kV the best resolution is near 0.23 nm uncorrected and 0.12 nm corrected.
- [ ] Changing the panel never changes the TEM image, and the page says so.
- [ ] The panel is a Revealable layer, and it and its Controls are hidden in every Task of the Activity, with a runner-level test.
