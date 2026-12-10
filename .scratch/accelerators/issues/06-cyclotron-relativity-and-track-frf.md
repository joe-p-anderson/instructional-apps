# 06: Cyclotron relativistic phase slip and Track f_RF

**What to build:** with the Relativity toggle on, the cyclotron runs with γ. At the rest-mass f_c, the orbit frequency falls below f_RF, φ walks off, and K peaks and stalls ("stalled" outcome). Add the **Track f_RF** option (synchrocyclotron), which sets f_RF to the current f_orbit at each gap.

See [spec](../spec.md): Cyclotron Mode (Reframed failure outcome), The accelerator engine (Cyclotron).

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] Engine unit tests:
  - with relativity on and f_RF = rest-mass f_c, K_peak/mc² rises with V roughly as √V, within a stated band of √(qV/mc²), for protons and electrons;
  - Track f_RF removes the slip, so the beam extracts at R;
  - lowering f_RF by hand moves the stall to a lower energy.
- [ ] f_orbit vs f_RF shows the growing mismatch with relativity on.
- [ ] Playwright: the relativity toggle changes K_peak, and Track f_RF changes the outcome to extracted.
