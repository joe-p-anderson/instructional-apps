# 03: Linac Mode

**What to build:** the Linac Mode end to end, as the spec and the mockup verdict (ticket 02) describe:

- **Build:** from the particle, V₀, f₀, N and K_inj. It lays out the tubes as L_n = v_n/2f₀ under the current kinematics.
- **Running sliders:** V and f, separate from the design values and able to detune it.
- **Gap kicks:** sinusoidal, ΔK = qV sin φ.
- **Displays:** the drift-tube diagram (with gap polarity and the animated particle), the K vs gap and φ vs gap plots, and the tube table.
- **Readouts:** total K, total K/q and total length.
- **Time Controls:** Run to end and the animation work here.

See [spec](../spec.md): Linac Mode, The accelerator engine (Linac), State.

**Decisions needed from the instructor:**

Waits on the ticket 02 verdict:
- **Variant:** which Linac layout to build.
- **Tube indexing:** whether v_n is the speed after gap n, or tube 1 carries the injection speed so that L₁ → 0 as K_inj → 0. This sets the engine's `build` and its unit tests.

**Blocked by:** 01, 02

**Status:** ready-for-human

- [ ] Engine unit tests:
  - L_n = v_n/2f₀, with L₁ → 0 as K_inj → 0;
  - Newtonian proton L_n ∝ √n for K_inj ≪ nqV₀;
  - relativistic electron L_n → c/2f₀;
  - design V and f give φ_n = 90° and K_n = K_inj + nqV₀ at every gap;
  - a detuned f or V makes φ drift and K turn over.
- [ ] The State publishes built, each L_n, the total length, K and φ at each gap, the final K and total K/q.
- [ ] The animation replays the engine's run and agrees with Run to end.
- [ ] A Newtonian electron linac shows the v > c badge once v passes c.
- [ ] Playwright: Build fills the tube table, Run to end fills the plots, and detuning f changes φ in State.
