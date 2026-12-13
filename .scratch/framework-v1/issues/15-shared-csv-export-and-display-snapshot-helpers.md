# 15: Shared helpers for CSV download/copy and Display snapshots

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to decide:** Should framework v1 provide the code that Tools now copy from each other: a canvas/SVG Display snapshot helper, and CSV download and copy-to-clipboard?

**Blocked by:** None

**Status:** needs-triage

Raised by the Standards review of the Rutherford Scattering Tool (`rutherford` branch, review of `b240016...2a8760d`). The review flagged both as duplicated code but left them alone, because the fix is a framework change, which the Rutherford spec rules out.

**Per-Tool copies today:**

- **`draw.js`:** each Tool has a near line-for-line copy. The files are `tools/{aether,diodes,muons,phasors,rutherford,semiconductors,spacetime}/draw.js`.
  - Rutherford's renames `snapshotOf` to `canvasSnapshot` and adds `svgSnapshot`, so the copies are already drifting.
- **CSV download and copy:**
  - `tools/muons/modes/scope.js`, lines 88–108;
  - `tools/rutherford/modes/counting.js`, lines 103–122, copied from Muons;
  - `tools/aether/readings.js` (`copyText`);
  - `tools/least-squares/least-squares.js`;
  - `tools/spacetime/spacetime.js`.

  Each builds a Blob plus an object URL for download, and uses `navigator.clipboard` with its own fallback and status message.

To settle in triage:

- [ ] **Worth it?** Extract into framework v1 (e.g. in `ui-kit.js`, or a new `export.js`), or accept per-Tool copies as the cost of independent Tools.
- [ ] **ADR 0003:** this is an additive change inside v1. Confirm that adding helpers doesn't call for a new major folder.
- [ ] **Shape:**
  - `downloadText(filename, text, type)`;
  - `copyText(text) -> Promise<boolean>`, plus a standard status message for "copied" and "couldn't copy";
  - `canvasSnapshot(canvas)` and `svgSnapshot(svg)`, each returning a PNG data URL for `displays[].snapshot()`.
- [ ] **Migration:** whether to move the existing Tools over in one sweep or as each is next touched. Check the e2e specs that cover Copy CSV (Muons, Rutherford, Aether).
