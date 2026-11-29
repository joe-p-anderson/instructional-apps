# 10: Activity "Aether experiments"

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A PHY 2300 student opens the in-lab Activity, passes the Name gate, and works through three Parts in any order around the bench rotation. Work is saved as they go.

- **Moving medium:** exploration only.
- **Fizeau:** predict f for each Model; once the predictions pass, the Model lines appear and the readings unlock; take readings; copy the CSV.
- **Michelson–Morley:** the same flow, with normalized M–M predictions and a 16-mark turn.

The Report holds the graded predictions and their Attempts, not the readings.

**Blocked by:** 07, 08

**Status:** resolved

- [x] The Activity is pure data (JSON) that names the `aether` Tool, with course "PHY 2300", and it has an Activity page. It is listed under PHY 2300 in the root index and the README.
- [x] Each Part fixes historical L, λ and n and a default noise σ as Setup values.
- [x] **Moving medium Part:** one exploratory Task, with recorded-only free-text observation Questions at most.
- [x] **Fizeau and M–M Parts** each have three Tasks:
  - a prediction Task: a Condition tests each entry against a State-expression key on the Part's n, L and λ (for example `1 - 1/n^2` for Fresnel f), with a tolerance of about ±0.02 and a Hint after failed Attempts. It hides the Model layers and leaves the reading Controls out of its Controls list;
  - a measurement Task: it shows the Model layers, exposes the reading Controls, and has a Condition requiring a minimum reading count;
  - an export Task.
- [x] Keys are encoded, and Hints never state the passing value.
- [x] It opens in the Activity editor like the other Activities.
- [x] Runner-core unit test with `stubTool`:
  - the Activity names the Tool, its Parts use the intended Modes and Setups, and the course is PHY 2300;
  - correct predictions pass and wrong ones fail, including swapping the Fresnel and Total drag values;
  - the prediction Task hides the layers and omits the reading Controls, and the next Task shows and exposes them;
  - every key agrees with the engine at the Part's Setup.
- [x] Playwright (the in-lab page's only e2e file):
  - the reading Controls are locked before the prediction Task passes;
  - Submitting correct predictions reveals the Model curves and unlocks Record.

## Comments

Built on `aether-10`: `tools/aether/activities/aether-experiments.{json,html}` (page from the pre-lab's template), `tests/unit/aether/inlab-activity.test.js`, `tests/e2e/aether-experiments-activity.spec.js`, PHY 2300 Activities list in the root index, README line, and the file added to the editor round-trip list. No change to the Tool or its Modes.

- **Setups:** Moving medium `{ v: 4, n: 1.333 }` (both sliders open); Fizeau `{ v: 0, flow: 1, n: 1.333, L: 1.487, lambda: 526, reading: 0, sigma: 0.05 }`; M–M `{ L: 11, v: 30, lambda: 550, sigma: 0.02, mark: 1, reading: 0 }` (the Modes' defaults, which are the historical values).
- **Prediction Conditions:** one tolerance Condition per entry, ±0.02, the whole list encoded. Fresnel and Lorentz f are `1 - 1/n^2`; the other f keys and all M–M keys are constants (the normalized shift does not depend on L, v or λ). Each carries a `targetLabel` ("this Model's drag coefficient f, within ±0.02"), since the default feedback would print the key on a miss.
- **Exposure:** the prediction Task `lock`s the reading Controls (Reverse flow / Next mark, drum, Record, Copy CSV) and `hide`s the four Model layers; the measurement Task `show`s both and `lock`s the four entries, so the committed predictions stay drawn and the Report's Attempts are the graded ones. The Fizeau speed slider stays open throughout. Fizeau's Record still waits for a settled reversal after the unlock (the Mode's own rule).
- **Measurement Conditions:** `readings` above 5.5 (six Fizeau readings) and above 15.5 (all 16 M–M marks; re-recording replaces).
- **Export Tasks:** no Condition or Question; Submit confirms the CSV is saved. Points: 1 per prediction Task, none elsewhere.
- **Moving medium:** one Task with two recorded-only text Questions, worded so that "nearly alike" (Lorentz/Einstein trails Fresnel at high v) and "which one still differs" at n = 1 (Total drag) are honest.
- **full-width-frame.spec.js:** not changed; its Activity list is a sample of three, not every Activity.
- **Why `lock` and not a Controls list (review):** the spec and this ticket say the prediction Task "leaves the reading Controls out of its Controls list". The v1 runner has no such list: a Task's exposure is only `show`, `lock` and `hide` (framework/v1/runner/activity.js, applied by `applyExposure` in runner/index.js), and a Control no Task mentions keeps its default exposure, which is unlocked. Leaving the reading Controls out would leave them open. So the prediction Task `lock`s them, and the measurement Task `show`s them (show also unlocks): the same effect the spec asks for, with the mechanism the framework has.

Done on branch `aether` (merge 4d5510d); code-review fixes in merge `aether-review`.
