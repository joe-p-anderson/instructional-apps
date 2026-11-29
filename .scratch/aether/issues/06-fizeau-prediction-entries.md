# 06: Fizeau prediction entries

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** Before taking Fizeau data, the student enters a predicted drag coefficient f for each of the four Models. Each value immediately draws that student's own prediction line on the ΔN_rev-vs-v plot, apart from the correct Model lines.

**Blocked by:** 04

**Status:** resolved

- [x] Four number Controls, one per Model, labelled with the Model labels. Each publishes its value as State under a stable name that a Condition can test.
- [x] Each entered f draws a student prediction line live, through the same normalization the Model lines use, styled apart from the Model layers.
- [x] An empty or invalid entry draws no line.
- [x] The entries lock and hide like any Control.
- [x] Node test: an entered f produces the same fringe line as the matching Model's line when the values agree.
- [x] No new e2e file. Run the existing suite.

## Comments

Done on branch `aether` (merge 8dc8277); code-review fixes in merge `aether-review`.
