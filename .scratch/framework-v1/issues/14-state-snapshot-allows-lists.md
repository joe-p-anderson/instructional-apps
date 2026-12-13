# 14: The State contract says scalars only, but two Tools publish lists

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADRs 0001–0005).

**What to decide:** Should a Tool's State be allowed to publish a list of records, and if so, what should the contract say? Today the contract doesn't match what Tools do.

**Blocked by:** None

**Status:** needs-triage

Raised by the Standards review of the Rutherford Scattering Tool (`rutherford` branch, review of `b240016...2a8760d`).

**The mismatch:**

- The contract in the `framework/v1/tool.js` header (line 42) and in `framework/v1/README.md` (around line 142) says `state.snapshot()` returns `{ [name]: number|boolean|string }`.
- Muons publishes `exposures`, a list of objects: `tools/muons/modes/scope.js`, line 71 (`STATE_INFO`) and lines 156–159.
- Rutherford Counting publishes `measurements`, a list of objects with their Setup, counts, beam time and rate-high flag: `tools/rutherford/modes/counting.js`, line 96 (`STATE_INFO`) and lines 230–234. Its spec requires this (`.scratch/rutherford/spec.md`, Tool section: "Measurements: published, a list"), so that a later Activity can check students' logged data.

Both Tools publish lists so that a future Activity can check the student's logged data.

To settle in triage:

- [ ] **Widen or forbid:** change the contract to allow JSON-safe arrays and objects, or keep it to scalars and give logged data another channel.
- [ ] **State expressions (ADR 0005):** if lists are allowed, decide whether expressions and Conditions can reach into them (a count, the last row, any row matching), or whether they stay scalar-only and `ExpressionError` covers a list. Today a non-numeric State at evaluation throws.
- [ ] **Reports (ADR 0001) and autosave:** check that Report assembly and persistence copy a list-valued State correctly and keep it a reasonable size. Rutherford's log can grow to hundreds of rows in one sitting.
- [ ] **Setup-keys contract spec:** it should still treat a published list as State, never as a Setup key, so a share link stays small.
- [ ] **Update the `tool.js` header and the README** to match the decision.
