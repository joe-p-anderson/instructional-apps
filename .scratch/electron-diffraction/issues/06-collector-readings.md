# 06: Collector readings

Spec: [spec.md](../spec.md)

**What to build:** A student reads the current from the needle, types it and records it with the collector's position, builds a short table across voltages, removes mistakes, copies it for the lab report, and finds it still there after a reload.

**Blocked by:** 05 (The nickel lobe)

**Status:** resolved

- [x] Record adds a Collector reading with its number, voltage, angle, azimuth and the current the student typed. A blank, or a value off the dial, is refused with a hint.
- [x] Record is locked during a sweep.
- [x] The readings are in their own Display tab.
- [x] Rows can be deleted.
- [x] Copy CSV gives a header and one row per Collector reading, with an engine-level test.
- [x] The readings are the Mode's Log, not State (ADR 0006). A reload restores them, and a share link leaves them out.
- [x] The maximum pointer is not saved.
- [x] The e2e test covers record, delete and reload.

## Comments

**Built (2026-12-15, branch `ed-06-collector-readings`).** `tools/electron-diffraction/readings.js` (pure: `READING_INFO`, `readTypedCurrent`, `readReading`, `readingsCsv`; tested in `tests/unit/electron-diffraction/readings.test.js`), `readings-table.js` (the table DOM), and the Davisson–Germer Mode's Record row, Log and Display tabs (Apparatus | Collector readings, with a badge). E2e in its own file, `tests/e2e/electron-diffraction-readings.spec.js`, to keep merges with ticket 07 small.

**Decisions.**
- `record` is one Control wrapping the current box and the Record button (lock/hide act on both); `set(v)` types v and presses Record. Enter in the box records too. `copy-csv` is a Control too.
- A Collector reading stores φ to 0.5° (as the Control does) and the typed current to 0.01; the dial runs 0–5, so 0 and 5 are accepted.
- CSV: one header line `reading,V (V),phi (deg),azimuth (deg),current (arb. units)` (the mockup's), no `#` block. Copy CSV only, no Download (the ticket asks only for Copy).
- Delete × buttons are not locked during a Sweep (only Record is, per the spec); deleting doesn't touch the Setup.
- Numbering as Rutherford's: a deleted number isn't reused while the page is open; after a reload it carries on past the highest kept.
- Left for ticket 10: hiding the azimuth column in the Activity. The table and CSV always show it; ticket 10 can add a Control (e.g. `azimuthColumn`) to `STANDALONE_ONLY`.
