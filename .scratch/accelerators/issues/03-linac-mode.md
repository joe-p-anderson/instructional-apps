# 03: Linac Mode

**What to build:** the Linac Mode end to end, as the spec and the mockup verdict (ticket 02) describe:

- **Build:** from the particle, V₀, f₀, N and K_inj. It lays out the tubes as L_n = v_n/2f₀ under the current kinematics.
- **Running sliders:** V (0–2 V₀) and f (±10 % of f₀), separate from the design values and able to detune it. Build resets them to the design, and changing any parameter resets time to injection.
- **Gap kicks:** sinusoidal, ΔK = qV sin φ.
- **Displays:** the drift-tube diagram (with gap polarity and the animated particle, Fit / ×4 / ×16 zoom), K vs gap | Tube table and Gap voltage | φ vs gap as two tabbed cells, with φ from −180° to +180° and the gap axes fixed at 1…N.
- **Readouts:** total K, total K/q and total length.
- **Time Controls:** Run to end and the animation work here, plus ◀ Back / Step ▶, Inject particles, and Speed capped at 4 gaps/s.

See [spec](../spec.md): Linac Mode, The accelerator engine (Linac), State.

**Decisions needed from the instructor:**

Waits on the ticket 02 verdict:
- **Variant:** which Linac layout to build.
- **Tube indexing:** whether v_n is the speed after gap n, or tube 1 carries the injection speed so that L₁ → 0 as K_inj → 0. This sets the engine's `build` and its unit tests.

**Blocked by:** 01, 02

**Status:** ready-for-agent

- [x] Engine unit tests:
  - L_n = v_n/2f₀, with L₁ → 0 as K_inj → 0;
  - Newtonian proton L_n ∝ √n for K_inj ≪ nqV₀;
  - relativistic electron L_n → c/2f₀;
  - design V and f give φ_n = 90° and K_n = K_inj + nqV₀ at every gap;
  - a detuned f or V makes φ drift and K turn over;
  - a run decelerated to K ≤ 0 stops at that gap;
  - φ_n is reported in −180°…+180°.
- [x] The State publishes built, each L_n, the total length, K and φ at each gap, the final K, total K/q, and the gap a stopped run ended at.
- [x] The animation replays the engine's run and agrees with Run to end.
- [x] A Newtonian electron linac shows the v > c badge once v passes c.
- [x] Playwright: Build fills the tube table, Run to end fills the plots, and detuning f changes φ in State.

## Answer

Settled by the ticket 02 verdict (2026-12-11), and written into the spec:

- **Variant:** A. The whole machine to scale with Fit / ×4 / ×16 zoom, the readouts in a strip on top, and two tabbed cells underneath (K vs gap | Tube table, Gap voltage | φ vs gap).
- **Tube indexing:** tube 1 carries the injection speed. L_n = v_n/(2f₀) with v_n the speed inside tube n (v₁ = v_inj), gap n at the exit of tube n, so L₁ → 0 as K_inj → 0.

## Comments

- Built on `acc-03-linac`. Engine: `tools/accelerators/linac.js` (`buildLinac`, `runLinac`, `linacAt` for the animation, `rfPhase` and `gapVoltage` for the Displays), re-exported by `engine.js`; names are prefixed so the sibling machines' `export *` lines can't collide. Unit tests: `tests/unit/accelerators/linac.test.js`. Mode: `modes/linac.js` (Controls, State, animation), `modes/linac-displays.js` (canvas Displays and the paged DOM table) and `modes/linac.css` (its own stylesheet, so `accelerators.css` is untouched). E2e: `tests/e2e/accelerators-linac.spec.js`; the shell spec's old v > c test (which drove the stand-in K slider) moved there. Shared edit: `timeControls` takes an optional speed `step`/`decimals` (for 0.5 gaps/s).
- Choices worth a look: the Mode starts **unbuilt** (every Display says "press Build"), as the Playwright line implies. State values must be scalars, so the tubes and gaps are published as `L1…LN`, `Kgap1…KgapN` and `phi1…phiN` (null past a stop), for the **whole run** at the running V and f; `gapsCrossed` and K, v/c, … give the moment shown. The cell tabs are pressed buttons, not `role="tab"`, since the page's Mode tabs (and the display-fit and Standalone specs) count every tab. "Steady" φ drift holds up to the turnover: past it the slow particle meets tubes built for a fast one and φ scatters, so the unit test checks the climb up to the K peak. Total K/q reads "…" until the run has ended (State always has it). With Inject off, Speed shows its RF cycles/s in a note under the slider rather than relabelling it.
