# 09: Synchrotron radiation loss and the B_max limit

**What to build:**

- **Radiation loss each turn:**
  - Relativity off: Larmor, U = q²v³/(3ε₀c³ρ).
  - Relativity on: Liénard, U = q²β³γ⁴/(3ε₀ρ).
  - It is subtracted from the turn's gain.
- **B_max Control:** when the needed B exceeds B_max, the orbit moves outward and the run ends at that energy.
- **Display:** loss vs gain per turn against K, with the B_max limit marked.
- **New outcomes:** "radiation ceiling" and "B_max reached".

See [spec](../spec.md): Synchrotron Mode (Radiation), The accelerator engine (Synchrotron).

**Decisions needed from the instructor:**

Waits on the ticket 07 verdict:
- **Loss vs gain plot:** how B_max is marked (dashed line, shaded region) and whether the other particles' loss curves are drawn.

**Blocked by:** 08

**Status:** ready-for-human

- [ ] Engine unit tests:
  - the Larmor formula;
  - the electron/proton loss ratio at equal Newtonian K is (m_p/m_e)^{3/2};
  - Liénard → Larmor as β → 0;
  - with relativity on, an electron ring stalls where U equals the gain;
  - a proton ring at the same settings reaches B_max first.
- [ ] The State publishes U and the outcome.
- [ ] Playwright: switching the particle from electron to proton (relativity on, modest ρ) changes the outcome from radiation ceiling to B_max reached.
