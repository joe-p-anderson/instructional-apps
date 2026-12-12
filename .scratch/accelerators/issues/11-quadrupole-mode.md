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

**Settled at the ticket 11 grilling (2026-12-12):**
- **d ≥ f:** allowed, and flagged. The strip reads "d ≥ f: no x focus past Q2, so the pair doesn't focus both planes". The Strong-focus stop, its ✓ and the green ring are dropped. f_total = f²/d is still shown.
- **Far foci:** the side view keeps the mockup's span: 1.2× the farthest focus past quad 2, at least 1.5 m and at most 12 m. A focus past the view gets an arrow at the right edge with its distance (e.g. "y focus → 65 m"). The strip still gives its value and the ✓, its stop is left out, and Run to end stops at the edge. The State publishes the true values.
- **Charge sign:** F | D follows the magnet. Switching the particle between positive and negative keeps the pole polarity (the N/S labels and the field don't change). The beam's focusing plane flips, so quad 1's selection flips F ↔ D and an FD pair reads DF. The side view shows the planes swapping.
- **Single quad:** no overall focal length or focal point (null, shown as "focuses one plane only"). Only the one-plane focus at f past quad 1 is shown and published; the other plane's focus is null. Stops: Entrance, Quad 1, its focus, Exit (the end of the view).
- **Ranges and defaults:** K from 1 keV to 10 GeV (log), g 0.5–100 T/m (log), ℓ 0.05–3 m, d 0.1–3 m. Defaults: proton, Relativity off, K = 50 MeV, g = 5 T/m, ℓ = 0.2 m, Pair FD, d = 0.5 m (f ≈ 1.02 m, f²/d ≈ 2.08 m). Quad 1 at z = 0.5 m. The cloud is seeded, with rms 4 mm and 0.25 mrad in x and y.
- **Time base:** at 1× the cloud crosses the whole side view in about 5 s, slowing inside each quad, the same for every particle and energy. The speed slider runs from 0.25× to 4×. Run to end jumps to the end of the view.
- **State lattice:** `lattice` is what the control shows (beam-relative, so it flips with the particle's charge), plus a separate quad 1 polarity (the sign of g) for the magnet.

**Blocked by:** 01

**Status:** ready-for-agent

- [x] Engine unit tests:
  - f = p/(qgℓ);
  - F focuses x and defocuses y, and D the reverse;
  - an equal-|f| pair gives 1/f_total = d/f² in both planes;
  - for an equal-|f| pair the x and y foci land at f²/d ∓ f past quad 2, and at f²/d the rms sizes are equal (round) and about d/f of the entrance size;
  - the cloud's second moments transform by the thin-lens matrices;
  - B = g(y, x) at a sample point;
  - switching a positive particle for a negative one keeps the sign of g and swaps the focusing plane;
  - with d ≥ f the pair has no x focus past quad 2 (flagged), and a single quad has no overall focal length.
- [x] The State publishes f for each quad, the lattice (beam-relative) and quad 1 polarity, the overall focal length and focal point (f²/d past quad 2; null for a single quad), and the x and y foci (null for a plane with no focus).
- [x] Playwright: switching single to pair changes the overall focal readout (from none to f²/d), raising K raises f, and switching p to e⁻ flips the Quad 1 F | D selection.

## Comments

- Built on `acc-11-quadrupole`. The optics are `tools/accelerators/quadrupole-optics.js` (re-exported by `engine.js`; every export is `quad`-prefixed so the machines' modules can't collide under `export *`): `quadrupole({ particle, relativistic, K, g, l, pair, d })` gives f, the quads, the transfer matrices, the rms sizes, the foci, f²/d, the view span and the stops; plus `quadField`, `quadForce`, the seeded cloud (`quadCloud`, `quadTransport`, `quadMoments`) and the playback timeline (`quadTimeline`: 5 s across the view at 1×, 0.15× inside a quad). Unit tests: `tests/unit/accelerators/quadrupole.test.js`; e2e: `tests/e2e/accelerators-quadrupole.spec.js`. `modes/quadrupole.js` replaces the placeholder: it now mounts the shared time Controls (`controls.js`'s speed slider takes an optional step and decimals, for 0.25×–4×), so the standalone spec lists Quadrupole as timed. The magnet's polarity (the sign of g) is what the Mode keeps; quad 1's F | D is derived from it and the charge. The focal-check strip is DOM text (`data-display="focal-check"`), not in the instance's `displays` (which are `side`, `entrance` and `cursor`). A pair whose foci are all past the view has no stop past Quad 2 (no Exit stop; Run to end still goes to the edge).
