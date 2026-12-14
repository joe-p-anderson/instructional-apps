# 19: Shared recorded-readings log component

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADRs 0001, 0003 and 0005).

**What to decide:** Should framework v1 provide a component for a list of readings the student records: a table with per-row delete and Clear all, a count, and CSV export?

**Blocked by:** 14 (whether State may publish a list); 15, the CSV download and copy helpers, is done

**Status:** needs-triage

Found in a cross-Tool review of `tools/` (2026-12-13).

**Per-Tool versions today:**

- `tools/aether/readings.js`: `recordedReadings({ plot, cols, row, onChange })`. It is a table with × and Clear all on a Readings tab beside the Plot tab, with a count on the tab and lock support. The readings are not State: State publishes only their count, and they leave only through Copy CSV.
- `tools/rutherford/log.js`: `createLog({ onDelete })`, the Measurement log. It has a header row for each new setup, rate-high rows in red and a × per row; the list is published as State (`measurements`).
- `tools/muons/modes/scope.js` with `tools/muons/csv.js`: the exposures list, published as State (`exposures`), with Download CSV and Copy CSV.

To settle in triage:

- [ ] **Worth it?** The three differ in their row content and grouping. Decide whether a shared component (columns, `add` / `replace` / `delete` / `clear`, `lock`, scroll to newest, a count) leaves enough to the Tool, or whether only the table styling should be shared.
- [ ] **State:** follow ticket 14's decision. Æther keeps its readings out of State, while Rutherford and Muons publish them.
- [ ] **CSV:** the component exposes the rows, and each Tool keeps its own CSV text (header block, units), using ticket 15's download and copy helpers.
- [ ] **Relation to ticket 13:** Æther puts the table in a Display tab, so the tab builder and this component should fit together. (Triage of 13, 2026-12-13: `displayTabs` panes take any element, and `label(id, content)` sets a tab's label, e.g. a count, so this component needs nothing tab-specific.)
