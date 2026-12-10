# 05: Cyclotron Mode (Newtonian)

**What to build:** the Cyclotron Mode end to end in Newtonian kinematics, as the spec and the mockup verdict (ticket 04) describe:

- **Controls:** B (mT to about 2 T), R, the dee voltage V, and the f_RF slider with **Match f_c**.
- **Physics:** two thin gap crossings per turn, semicircles of r = p/qB between them, and extraction at R.
- **Displays:**
  - the top-down dees and spiral;
  - K vs turn and φ vs turn, with the peak K readout (MeV and K/mc²);
  - f_orbit vs f_RF;
  - the turn counter and the K_max = q²B²R²/2m readout.

See [spec](../spec.md): Cyclotron Mode, The accelerator engine (Cyclotron), State.

**Decisions needed from the instructor:**

Waits on the ticket 04 verdict:
- **Variant:** which Cyclotron layout to build.
- **f_RF slider:** its range and step.
- **Stall rule:** when a run counts as stalled (K below half its peak, or at the peak). This sets the engine's outcome and the State.

**Blocked by:** 01, 04

**Status:** ready-for-human

- [ ] Engine unit tests:
  - with relativity off, f_orbit = qB/2πm, independent of r and K;
  - Match f_c keeps φ on crest and extracts at q²B²R²/2m;
  - an off-resonance f_RF makes φ walk off;
  - a deuteron at R = 0.39 m and B ≈ 1.5 T extracts near 8 MeV;
  - the turn count scales as 1/V.
- [ ] The State publishes f_c, f_orbit, turns, the outcome, K_peak, K_peak/mc² and the predicted K_max.
- [ ] Playwright: Match f_c sets the f_RF slider, and Run to end gives an outcome and fills the plots.
