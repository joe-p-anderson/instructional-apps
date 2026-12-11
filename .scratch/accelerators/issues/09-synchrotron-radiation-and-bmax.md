# 09: Synchrotron radiation loss and the B_max limit

**What to build:**

- **Radiation loss each turn:**
  - Relativity off: Larmor, U = q²v³/(3ε₀c³ρ).
  - Relativity on: Liénard, U = q²β³γ⁴/(3ε₀ρ).
  - It is subtracted from the turn's gain.
- **B_max Control:** when the needed B exceeds B_max, the orbit moves outward and the run ends at that energy.
- **Display:** the **Loss vs gain** tab: loss and gain per turn against K, log-log, with B_max as a dashed vertical line, the radiation-ceiling dot labelled, and faint loss curves for the other particles (always shown). The B_max line and the ceiling dot are revealable layers (Control ids, no visible switch).
- **New outcomes:** "radiation ceiling" and "B_max reached".

See [spec](../spec.md): Synchrotron Mode (Radiation), The accelerator engine (Synchrotron).

**Blocked by:** 08

**Status:** ready-for-agent

- [ ] Engine unit tests:
  - the Larmor formula;
  - the electron/proton loss ratio at equal Newtonian K is (m_p/m_e)^{3/2};
  - Liénard → Larmor as β → 0;
  - with relativity on, an electron ring stalls where U equals the gain;
  - a proton ring at the same settings reaches B_max first.
- [ ] The State publishes U and the outcome.
- [ ] Playwright: switching the particle from electron to proton (relativity on, modest ρ) changes the outcome from radiation ceiling to B_max reached.

## Answer

Settled by the ticket 07 verdict (2026-12-11), and written into the spec: B_max is a dashed vertical line, and the faint other-particle loss curves are drawn. The B_max line and the ceiling dot are revealable layers; the faint curves are not.
