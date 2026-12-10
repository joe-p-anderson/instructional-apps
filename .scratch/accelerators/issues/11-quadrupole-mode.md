# 11: Quadrupole Mode

**What to build:** the Quadrupole Mode, as the spec and the mockup verdict (ticket 10) describe:

- **Controls:**
  - g, ℓ, and the lattice: a single F or D, or an FD or DF pair with spacing d;
  - the beam K, using the shared particle and relativity setting to give p.
- **Readouts:** f = p/(qgℓ) and the overall focal length.
- **Displays:**
  - the x–y cross-section (pole tips, field lines, force arrows, and a seeded non-interacting Gaussian cloud that transforms through each quad);
  - the z side view (thin-lens x and y envelopes, with the overall focal point marked against 1/f = d/f²).

See [spec](../spec.md): Quadrupole Mode, The accelerator engine (Quadrupole), State.

**Decisions needed from the instructor:**

Waits on the ticket 10 verdict:
- **Variant:** which Quadrupole layout to build, and whether the cloud is stepped, animated or scrubbed.
- **Overall focal point:** the mean of the x and y foci, the two foci reported separately, or a distance from the principal planes. This sets the State's focal point, the engine tests and the Playwright check.

**Blocked by:** 01, 10

**Status:** ready-for-human

- [ ] Engine unit tests:
  - f = p/(qgℓ);
  - F focuses x and defocuses y, and D the reverse;
  - an equal-|f| pair gives 1/f_total = d/f² in both planes;
  - the cloud's second moments transform by the thin-lens matrices;
  - B = g(y, x) at a sample point.
- [ ] The State publishes f for each quad, the lattice, and the overall focal length and focal point.
- [ ] Playwright: switching single to pair changes the overall focal readout, and raising K raises f.
