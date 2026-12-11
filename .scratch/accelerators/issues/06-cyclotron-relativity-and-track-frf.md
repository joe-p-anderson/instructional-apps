# 06: Cyclotron relativistic phase slip and Track f_RF

**What to build:** with the Relativity toggle on, the cyclotron runs with γ. At the rest-mass f_c, the orbit frequency falls below f_RF, φ walks off, and K peaks and stalls ("stalled" outcome). Add the **Track f_RF** option (synchrocyclotron), which sets f_RF to the current f_orbit at each gap.

See [spec](../spec.md): Cyclotron Mode (Reframed failure outcome), The accelerator engine (Cyclotron).

**Decisions needed from the instructor:**

Waits on the ticket 04 verdict (via 05):
- **Stall rule:** when a run counts as stalled. K_peak and K_fail are measured from it.
- **f_RF Controls:** how Track f_RF reads beside the slider and Match f_c (a checkbox in A, a choice in B, a moving thumb in C).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] Engine unit tests:
  - with relativity on and f_RF = rest-mass f_c, K_peak/mc² rises with V roughly as √V, within a stated band of √(qV/mc²), for protons and electrons;
  - Track f_RF removes the slip, so the beam extracts at R_ext;
  - lowering f_RF by hand moves the stall to a lower energy.
- [ ] The Frequency plot shows f_orbit falling as 1/γ below a fixed f_RF with relativity on, and both falling together with Track f_RF on.
- [ ] Playwright: the relativity toggle changes K_peak, and Track f_RF changes the outcome to extracted.

## Answer

Settled by the ticket 04 verdict (2026-12-11), and written into the spec:

- **Stall rule:** a run is stalled once K falls below half its peak. K_peak and K_fail are the peak of that run.
- **f_RF Controls:** Track f_RF is a checkbox beside the slider (variant A). It disables the slider and Match f_c, and the slider keeps its setting for when Track is turned off.
