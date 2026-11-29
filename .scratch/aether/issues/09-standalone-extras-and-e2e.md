# 09: Standalone extras and the Standalone e2e file

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** In Standalone mode, an instructor can use all four Modes freely for lecture demos:

- there is no prediction lock;
- every Model curve can be toggled;
- L, λ and the noise level can be adjusted in each Mode, alongside the white-light toggle in Interference Mode.

For example, the instructor can set Michelson's 1881 arms (1.2 m) to show the predicted shift was too small.

This ticket writes the Standalone page's e2e file. The page itself exists from 01, but the test needs all four Modes and a working Fizeau reading.

**Blocked by:** 02, 05, 07, 08

**Status:** resolved

- [x] In Standalone mode, L, λ and noise σ are Controls in the Modes where they apply. An Activity fixes them through Setup values instead.
- [x] Every Model layer can be toggled in Fizeau and M–M.
- [x] All reading Controls are available without predictions.
- [x] Changing L or λ updates the Model curves and the CSV header.
- [x] Playwright (the Standalone page's only e2e file):
  - the four Mode tabs load;
  - one Fizeau reading (drag the drum, Reverse flow, drag again, Record) adds a plot point;
  - Copy CSV produces text with the header.

## Comments

Done on branch `aether` (merge 6310506); code-review fixes in merge `aether-review`.
