# 08: Moving medium Mode

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A Moving medium Mode tab with four side-by-side panels, one per Model, each showing water flowing at v with wavefronts crossing it.

- **Fresnel panel:** shows aether particles, with the excess (n² − 1 of every n²) carried along with the water.
- **Lorentz/Einstein panel:** shows relativistic velocity addition, with no aether.
- **Aether panels:** labelled as the 1880s models.

The student slides v and n, and running n down to 1 makes the differences between Models vanish. No numbers appear, so the paper derivation of f isn't handed over.

**Blocked by:** 04

**Status:** resolved

- [x] The engine gives a Model's lab speed of light for n and ±v:
  - Stationary: c/n;
  - Total drag: c/n ± v;
  - Fresnel: c/n ± fv;
  - Lorentz/Einstein: exact relativistic velocity addition.
- [x] The wavefront motion in each panel follows the engine speed, exaggerated visibly but by the same factor across panels.
- [x] v and n sliders.
- [x] No speed readout, no f and no formula appear anywhere in the Mode.
- [x] State publishes the Mode, v and n.
- [x] Node tests:
  - each Model's lab speed matches its formula;
  - the first order of the Lorentz/Einstein result is 1 − 1/n²;
  - at n = 1 the Fresnel and Lorentz/Einstein speeds equal Stationary's.
- [x] No e2e for the panels. Run the existing suite.

## Comments

Done on branch `aether` (merge db1d00d); code-review fixes in merge `aether-review`.
