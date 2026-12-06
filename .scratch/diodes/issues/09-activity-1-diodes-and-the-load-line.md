# 09: Activity 1, "Diodes and the Load Line"

**What to build:** The first Activity on the `diodes` Tool, about 50 minutes, course "PHY/EGR 3120", in the Load line Mode. It has four Parts:

1. **The diode alone** (load line hidden):
   - students switch between ideal and Shockley;
   - three text Questions on how T, n and I₀ each move the knee.
2. **The load line:**
   - a choice Question: the load line does not depend on KVL / KCL / Ohm's law / it depends on all;
   - students drag each intercept;
   - they switch models and note that the line stays put.
3. **Reading the operating point** (layer hidden):
   - a numeric reading of I_d (and V_d) with State-expression keys and a grid-reading tolerance (about ±0.5 mA and ±0.05 V), then the layer is revealed;
   - a Task with V_in < V_on: I ≈ 0 and V_d ≈ V_in;
   - a "why the intersection?" text Question.
4. **The transfer curve:**
   - students sweep V_in from −3 to +3 V to build V_R against V_in, with a Condition on the dot count;
   - they identify the dead zone and the slope-1 region;
   - they explain why the circuit decides on or off.

Also list the Activity under PHY/EGR 3120 in the root index and the README, and remove the `DiodesLoadLines/` folder, whose scripts the spec now holds as reference.

See [spec](../spec.md): Activity 1, Activities, Site.

**Blocked by:** 03, 04, 05.

**Status:** resolved

- [x] The Activity is pure data in the Tool's activities, with encoded answer keys (ADR 0004 and ADR 0005), and the implementer picks the Setups.
- [x] Runner-core unit tests with `stubTool` check that:
  - the Activity names the `diodes` Tool, and its Parts use the `loadline` Mode;
  - hidden layers are hidden where a reading is asked and shown afterward;
  - correct choice answers pass and wrong ones fail;
  - the State-expression keys judge correctly against a stub State;
  - the keys are encoded.
- [x] A Playwright Activity spec covers the Name gate, Submitting a numeric reading Task, the layer appearing after Submit, and downloading the Report.
- [x] The Activity is listed in the index and the README, and `DiodesLoadLines/` is removed.

Done on branch `diodes-09`: tools/diodes/activities/diodes-load-line.json and its generated page. Setups: Parts 1–2 at V_in = 2 V, R = 500 Ω, ideal 0.7 V (Shockley n = 1, I₀ = 10⁻¹⁴ A, 25 °C); Part 3 a Shockley diode at V_in = 2.5 V, R = 200 Ω (operating point near 9 mA, 0.71 V); Part 4 ideal at R = 500 Ω with V_in starting at −3 V. The derivation key is "it depends on all" (KVL, Ohm and KCL all go into the load line). The reading Task also hides `fullCurve`, whose V_R at the locked V_in would give V_d away. Part 1's knee Tasks lock the model on Shockley and have no Condition, as in diodeequation.py. Unit: tests/unit/diodes/load-line-activity.test.js; e2e: tests/e2e/diodes-load-line-activity.spec.js. `DiodesLoadLines/` removed.
