# 02: Shockley model and the model switch

**What to build:** A switch between the ideal and Shockley models, shared by both Modes:

- **Shockley sliders:** n (1 to 2), I₀ by decade (10⁻¹⁵ to 10⁻⁹ A, default 10⁻¹⁴ A) and T in °C (0 to 100 °C, with K shown beside it), plus a V_T = kT/q read-out in mV.
- **The switch:**
  - Only the active model's curve is drawn; it is a pure switch, with no ghost of the other curve.
  - The inactive model's sliders grey out.
- **Operating point:** with Shockley, it is solved by a safeguarded Newton iteration.

See [spec](../spec.md): Diode models, The diode engine.

**Blocked by:** 01.

**Status:** ready-for-agent

- [ ] The model and Shockley Controls have the same ids in both Modes.
- [ ] node:test unit tests check:
  - I(0) = 0, and I → −I₀ in reverse;
  - raising T raises V_T;
  - raising I₀ or lowering n moves the knee down;
  - at I₀ = 10⁻¹⁴ A, n = 1 and 25 °C, the knee is near 0.6–0.7 V;
  - the Shockley operating point satisfies both the curve and the load line to a tight tolerance across every slider range, including reverse V_in and the largest forward exponents;
  - the load line does not depend on the model.
- [ ] The State publishes n, I₀, T and V_T.
- [ ] A Playwright test checks that switching the model leaves the load line's endpoints unchanged and moves the operating point.
