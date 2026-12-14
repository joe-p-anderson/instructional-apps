# 20: Shared number formatting for readouts

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to decide:** Should framework v1 provide the small number-formatting helpers that Tools each write: a true minus sign with no "−0", SI prefixes, and a finite-number check?

**Blocked by:** None

**Status:** needs-triage

Found in a cross-Tool review of `tools/` (2026-12-13).

**Per-Tool versions today:**

- **True minus, no "−0":** `diodes/format.js` (`fixed`), `phasors/format.js` (`num`), `accelerators/format.js` (`minus`), `spacetime/format.js` (`fmt`), and inline `'−'` replacements in about a dozen more files (Æther, Fourier, Least-squares, Muons, Rutherford, Semiconductors).
- **SI prefixes:** `accelerators/format.js` (`SI_PREFIXES`, `siScale`, `prefixed`, `si`, `formatSI`, which handles 999.96 rounding up to 1.00 k), `phasors/format.js` (`prefix`, `timeUnit`), `bench-scope/engine/util.js`.
- **Finite check:** `diodes/format.js` (`finite`), `aether/draw.js` and `semiconductors/draw.js` (`readsAsNumber`).

To settle in triage:

- [ ] **Worth it?** Extract into framework v1 (e.g. a new `format.js`, pure and Node-safe), or accept per-Tool copies.
- [ ] **Shape:** start from Accelerators' `format.js`, the most complete. Candidates are `fixed(v, d)`, `sig(v, n)`, `si(x, unit, digits, range)`, `prefixed(...)` and `isFiniteNumber(v)`, all using U+2212 minus.
- [ ] **Scope:** Tool-specific formats (Phasors' complex numbers, Rutherford's instrument readouts, Spacetime's primed symbols) stay in the Tools and build on the shared helpers.
- [ ] **Migration:** unit tests exist for several Tools' formatters (e.g. `tests/unit/rutherford/format.test.js`), so moving each Tool over should be safe if they keep passing.
