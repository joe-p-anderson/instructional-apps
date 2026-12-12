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

**Settled at the ticket 10 review (variant D):**
- **Layout:** the side view across the top; Entrance and Cursor cross-sections side by side under it; a focal-check strip under both.
- **Cloud:** animated with the shared time Controls, plus Back / Step through the stops (Entrance, Quad 1, Quad 2, x focus, Strong focus at f²/d, y focus) and a z cursor slider / drag on the side view.
- **Lattice:** Single | Pair plus Quad 1 F | D, with a d slider.
- **Overall focal point:** f²/d past quad 2, where the beam is round and about d/f of its entrance size. The State also publishes the x and y foci (f²/d ∓ f past quad 2).

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Engine unit tests:
  - f = p/(qgℓ);
  - F focuses x and defocuses y, and D the reverse;
  - an equal-|f| pair gives 1/f_total = d/f² in both planes;
  - for an equal-|f| pair the x and y foci land at f²/d ∓ f past quad 2, and at f²/d the rms sizes are equal (round) and about d/f of the entrance size;
  - the cloud's second moments transform by the thin-lens matrices;
  - B = g(y, x) at a sample point.
- [ ] The State publishes f for each quad, the lattice, the overall focal length and focal point (f²/d past quad 2), and the x and y foci.
- [ ] Playwright: switching single to pair changes the overall focal readout, and raising K raises f.
