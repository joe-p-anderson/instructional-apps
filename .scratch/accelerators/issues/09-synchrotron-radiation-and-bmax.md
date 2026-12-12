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

- [x] Engine unit tests:
  - the Larmor formula;
  - the electron/proton loss ratio at equal Newtonian K is (m_p/m_e)^{3/2};
  - Liénard → Larmor as β → 0;
  - with relativity on, an electron ring stalls where U equals the gain;
  - a proton ring at the same settings reaches B_max first.
- [x] The State publishes U and the outcome.
- [x] Playwright: switching the particle from electron to proton (relativity on, modest ρ) changes the outcome from radiation ceiling to B_max reached.

## Answer

Settled by the ticket 07 verdict (2026-12-11), and written into the spec: B_max is a dashed vertical line, and the faint other-particle loss curves are drawn. The B_max line and the ceiling dot are revealable layers; the faint curves are not.

## Comments

- Engine (`tools/accelerators/synchrotron.js`): `radiationLoss(particle, K, ρ, relativistic)` (eV per turn; Larmor or Liénard, written once as q²β³γ⁴/(3ε₀ρ) with γ = 1 Newtonian). Each turn gains qV sin φ − U. The run returns `Kceiling` (where U = qV, by bisection) and each sample its `loss`. Coarse steps near the ceiling close at most a tenth of the gap per step; the coarse/turn-by-turn agreement test now includes a ceiling run (and corrects for the turn offset between compared samples).
- **Outcomes renamed:** `reachedTarget` → `bMaxReached` ("B_max reached: extracted at K = …"), `injectedAboveTarget` → `injectedAboveBmax`; new `radiationCeiling` ("Radiation ceiling: loss = gain at K = …"). The ceiling is only approached asymptotically, so the run counts as stalled once U reaches 99% of qV (K about 0.25% below `Kceiling` for an electron). Order: injectedAboveBmax, hitWall, bMaxReached, radiationCeiling, lostPhase. With B reaching B_max the run simply ends at that K (no orbit drift past it is simulated).
- Mode: `Bmax` log slider 0.01–10 T (default 1.5), in setupKeys/serialize; State adds `Bmax` and `lossPerTurn` (U, eV) beside `gainPerTurn`, and a "Loss per turn U" readout. New tab **Loss vs gain**, Display id `loss` (only the visible tab's canvas is redrawn; each Display's snapshot draws its own canvas). Revealable layers `bMaxLine` and `ceilingDot`. U is drawn in a fixed purple (`#7B3FA0`) because the plot theme has only three traces (K, B, f_RF); the RF gain line uses the f_RF colour, matching the cavity.
- Defaults with Relativity on: electron → radiation ceiling at 1.03 GeV (~2×10⁵ turns), proton → B_max reached at 3.66 GeV. E2e covers this switch, the B_max Control, U in State, the new ids and the tab.

