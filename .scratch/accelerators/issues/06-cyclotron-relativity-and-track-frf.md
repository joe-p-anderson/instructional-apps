# 06: Cyclotron relativistic phase slip and Track f_RF

**What to build:** with the Relativity toggle on, the cyclotron runs with γ. At the rest-mass f_c, the orbit frequency falls below f_RF, φ walks off, and K peaks and stalls ("stalled" outcome). Add the **Track f_RF** option (synchrocyclotron), which sets f_RF to the current f_orbit at each gap.

See [spec](../spec.md): Cyclotron Mode (Reframed failure outcome), The accelerator engine (Cyclotron).

**Decisions needed from the instructor:**

Waits on the ticket 04 verdict (via 05):
- **Stall rule:** when a run counts as stalled. K_peak and K_fail are measured from it.
- **f_RF Controls:** how Track f_RF reads beside the slider and Match f_c (a checkbox in A, a choice in B, a moving thumb in C).

**Blocked by:** 05

**Status:** ready-for-agent

- [x] Engine unit tests:
  - with relativity on and f_RF = rest-mass f_c, K_peak/mc² rises with V roughly as √V, within a stated band of √(qV/mc²), for protons and electrons;
  - Track f_RF removes the slip, so the beam extracts at R_ext;
  - lowering f_RF by hand moves the stall to a lower energy.
- [x] The Frequency plot shows f_orbit falling as 1/γ below a fixed f_RF with relativity on, and both falling together with Track f_RF on.
- [x] Playwright: the relativity toggle changes K_peak, and Track f_RF changes the outcome to extracted.

## Answer

Settled by the ticket 04 verdict (2026-12-11), and written into the spec:

- **Stall rule:** a run is stalled once K falls below half its peak. K_peak and K_fail are the peak of that run.
- **f_RF Controls:** Track f_RF is a checkbox beside the slider (variant A). It disables the slider and Match f_c, and the slider keeps its setting for when Track is turned off.

## Comments

- Built on `acc-06-cyclotron-rel`. Engine: `runCyclotron({ …, track })` in `tools/accelerators/cyclotron.js`; with `track`, `rfOver` returns the half turn's f_orbit (so φ stays at 90° and the detuning is ignored), `fRFset` is f_c, and the run carries `track`. Mode: a `track` Control (checkbox "Track f_RF" under the slider and Match f_c, variant A), in Setup, State and serialize; it disables the slider, its text box and Match f_c (alongside any teacher lock) and the slider keeps its setting. The note under the slider reads "follows f_orbit" while it is on. The Frequency plot needed no change: it already plots the run's per-crossing f_RF and f_orbit. Tests: 5 new engine tests in `tests/unit/accelerators/cyclotron.test.js`, one new e2e test plus `track` in the share-link test in `tests/e2e/accelerators-cyclotron.spec.js`.
- The stated band: K_peak/mc² is 0.7–0.9 of √(qV/mc²). Integrating the slip gives √(2/π) ≈ 0.80 by hand, and the engine gives 0.798 for protons and deuterons (0.80–0.84 for electrons at 1–100 kV). The relativistic tests passed before any change: ticket 05 already ran each half turn at γ.
- The third acceptance bullet is not quite right as worded. With relativity on, a small drop in f_RF (to about −0.3 %) *raises* the stall energy, because f_orbit falls to meet it part way: 3.46 MeV at f_c, 4.52 MeV at −0.1 %, 7.28 MeV at −0.3 % (proton, 1 T, 20 kV). Only a bigger drop (−0.5 % or more), or any rise, moves the stall to a lower energy. The test checks that physics: every fixed f_RF still stalls, +0.1 % lowers the stall, −0.1 % raises it a little, and −1 % moves it below half. For the instructor: at the default settings (proton, 1 T, R_ext = 0.4 m, 20 kV, relativity on) a fixed f_RF of −0.33 % to −0.36 % from f_c *does* extract the beam (K_peak ≈ 7.63 MeV), because K_max there is only 0.8 % of mc². So user story 10's "try, and fail, to rescue a relativistic beam by retuning" holds only when K_max is a bigger share of mc² (a larger R_ext or B, or a lower V). The engine is unchanged by this; it may be worth a line in the activity.

