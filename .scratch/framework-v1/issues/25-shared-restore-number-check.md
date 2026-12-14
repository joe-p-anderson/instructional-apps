# 25: Shared check for numbers read back on restore

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to decide:** Should framework v1 provide the check Tools use to accept a saved or Setup value as a number on restore? If so, where should it live, and should booleans pass?

**Blocked by:** None

**Status:** needs-triage

Split out of ticket 20 during its triage (2026-12-13): this is restore validation, not formatting, so it stays out of `format.js`.

**Per-Tool versions today:**

- `diodes/format.js` `finite(v)`: a finite number or numeric string, and **not** null, `''` or a boolean. Used in `diode-controls.js`, `modes/loadline.js` and `modes/rectifier.js`.
- `aether/draw.js` and `semiconductors/draw.js` `readsAsNumber(v)`: not null or `''`, and `Number(v)` finite. **A boolean passes** (`true` becomes 1). Used in Æther's `experiment.js`, `modes/fizeau.js` and `modes/interference.js`.

To settle in triage:

- [ ] **Worth it?** Share it, or keep the per-Tool copies and only fix the boolean disagreement.
- [ ] **Home:** `persistence.js` (beside `restoreInstance`), `tool.js`, or a small new module. No DOM in any case.
- [ ] **Booleans:** reject them (Diodes' rule is the safer one: a saved `true` shouldn't become 1).
- [ ] **Shape:** a predicate, or a reader like `numberOr(v, fallback)` (compare bench-scope's `clampNumber` in `engine/util.js`).
