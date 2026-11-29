# 10: Activity "Aether experiments"

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A PHY 2300 student opens the in-lab Activity, passes the Name gate, and works through three Parts in any order around the bench rotation. Work is saved as they go.

- **Moving medium:** exploration only.
- **Fizeau:** predict f for each Model; once the predictions pass, the Model lines appear and the readings unlock; take readings; copy the CSV.
- **Michelson–Morley:** the same flow, with normalized M–M predictions and a 16-mark turn.

The Report holds the graded predictions and their Attempts, not the readings.

**Blocked by:** 07, 08

**Status:** ready-for-agent

- [ ] The Activity is pure data (JSON) that names the `aether` Tool, with course "PHY 2300", and it has an Activity page. It is listed under PHY 2300 in the root index and the README.
- [ ] Each Part fixes historical L, λ and n and a default noise σ as Setup values.
- [ ] **Moving medium Part:** one exploratory Task, with recorded-only free-text observation Questions at most.
- [ ] **Fizeau and M–M Parts** each have three Tasks:
  - a prediction Task: a Condition tests each entry against a State-expression key on the Part's n, L and λ (for example `1 - 1/n^2` for Fresnel f), with a tolerance of about ±0.02 and a Hint after failed Attempts. It hides the Model layers and leaves the reading Controls out of its Controls list;
  - a measurement Task: it shows the Model layers, exposes the reading Controls, and has a Condition requiring a minimum reading count;
  - an export Task.
- [ ] Keys are encoded, and Hints never state the passing value.
- [ ] It opens in the Activity editor like the other Activities.
- [ ] Runner-core unit test with `stubTool`:
  - the Activity names the Tool, its Parts use the intended Modes and Setups, and the course is PHY 2300;
  - correct predictions pass and wrong ones fail, including swapping the Fresnel and Total drag values;
  - the prediction Task hides the layers and omits the reading Controls, and the next Task shows and exposes them;
  - every key agrees with the engine at the Part's Setup.
- [ ] Playwright (the in-lab page's only e2e file):
  - the reading Controls are locked before the prediction Task passes;
  - Submitting correct predictions reveals the Model curves and unlocks Record.
