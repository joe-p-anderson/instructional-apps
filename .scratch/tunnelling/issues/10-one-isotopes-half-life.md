# 10: One isotope's half-life

Spec: [spec.md](../spec.md)

**What to build:** A student picks an alpha emitter, sees its Coulomb barrier cut into thin slices, and watches the same law as the first Mode give a transmission, a predicted half-life and a comparison with the measured one. Standalone mode only. The layout follows [ticket 09's verdict](09-mockup-alpha-decay.md).

**Blocked by:** 03 (A wave meets a step), 09 (Mockup: Alpha decay Mode)

**Status:** ready-for-agent

- [ ] The Alpha decay Mode comes last in the Tool, in MeV and fm, and is not used by the Activity.
- [ ] The isotopes include at least Po-212, Po-210, Ra-226, U-238 and Th-232.
- [ ] The Display shows the barrier from the nuclear radius out to where it meets the alpha's energy, with its slices.
- [ ] T, hits per second, and the predicted and measured half-lives are shown.
- [ ] The page says that predictions are good to about a factor of 10 to 100 and depend strongly on the assumed nuclear radius.
- [ ] Q values and half-lives are taken from NNDC, and the source is noted under Comments. If they change the spec's predicted-to-measured ratios, update the spec.
- [ ] Engine tests: ten slices agree with 200 to within 20%.
- [ ] Engine tests: predicted ÷ measured matches the spec's ratios at r₀ = 1.2 fm, and the five predicted half-lives are in the measured order.
- [ ] State publishes `isotope`, `slices`, `r0`, `T` and `halfLife`. A share link and a reload restore the Setup.
- [ ] The e2e test loads the Mode and changes the isotope.
