# 05: Cyclotron Mode (Newtonian)

**What to build:** the Cyclotron Mode end to end in Newtonian kinematics, as the spec and the mockup verdict (ticket 04) describe:

- **Controls:** B (mT to about 2 T), the extraction radius R_ext, the dee voltage V, the f_RF detuning slider with **Match f_c**, and Inject particles.
- **Physics:** two thin gap crossings per turn, semicircles of r = p/qB between them, and extraction at R_ext.
- **Displays:**
  - the top-down dees and spiral;
  - K vs turn and φ vs turn, with the peak K readout (MeV and K/mc²);
  - the Gap voltage | φ at gap | Frequency tabs (f_RF and f_orbit vs turn);
  - the turn counter and the K_max = q²B²R_ext²/2m readout.

See [spec](../spec.md): Cyclotron Mode, The accelerator engine (Cyclotron), State.

**Decisions needed from the instructor:**

Waits on the ticket 04 verdict:
- **Variant:** which Cyclotron layout to build.
- **f_RF slider:** its range and step.
- **Stall rule:** when a run counts as stalled (K below half its peak, or at the peak). This sets the engine's outcome and the State.

**Blocked by:** 01, 04

**Status:** ready-for-agent

- [x] Engine unit tests:
  - with relativity off, f_orbit = qB/2πm, independent of r and K;
  - Match f_c keeps φ on crest and extracts at q²B²R_ext²/2m;
  - an off-resonance f_RF makes φ walk off, and the run stalls once K falls below half its peak;
  - a deuteron at R_ext = 0.39 m and B ≈ 1.5 T extracts near 8 MeV;
  - the turn count scales as 1/V.
- [x] The State publishes f_c, f_orbit, turns, the outcome, K_peak, K_peak/mc² and the predicted K_max.
- [x] Playwright: Match f_c sets the f_RF slider, and Run to end gives an outcome and fills the plots.

## Answer

Settled by the ticket 04 verdict (2026-12-11), and written into the spec:

- **Variant:** A. The dees are on the left, with a decimated spiral, and the plots and readouts are on the right.
- **f_RF slider:** it sets the detuning, ±2 % of f_c in 0.01 % steps. It reads as the raw f_RF with the detuning under it, and typing takes either a frequency or a %.
- **Stall rule:** a run is stalled once K falls below half its peak.
- **Radius Control:** it sets the extraction radius R_ext, and the dees are drawn at R_ext/0.8.
- **φ range** (from the ticket 02 verdict): φ is shown from −180° to +180°, on φ vs turn, on the Gap voltage x-axis and in the State, not 0–360° as in the mockup.

## Comments

- Built on `acc-05-cyclotron`. Engine: `tools/accelerators/cyclotron.js` (`runCyclotron`, `cyclotronFc`, `cyclotronKmax`), re-exported by `engine.js`; tests in `tests/unit/accelerators/cyclotron.test.js`. The Mode is `modes/cyclotron.js` (Controls `B`, `Rext`, `V` in kV, `detuning` in %, `matchFc`, `inject` plus the shared ones; Displays `dees`, `energy`, `phase`, `readouts`), drawing in `modes/cyclotron-draw.js`, styles in `modes/cyclotron.css`; e2e in `tests/e2e/accelerators-cyclotron.spec.js`. For ticket 06: the half turn already runs at the actual γ (the Relativity toggle is wired through), and f_RF for each half turn comes from one place (`rfOver` in the engine), where Track f_RF slots in; the relativistic tests and the Track checkbox are left to 06. Beyond the spec: a third outcome, `'limit'`, if a run neither extracts nor stalls within 10⁶ crossings (only at extreme settings, e.g. an electron at 2 T, 1 m and 100 V); with no particle, Speed is its own setting in RF cycles/s (default 1), and the turns/s value comes back when Inject is turned on.
