# 04: Readings, graticule and CSV export

Spec: .scratch/muon-decay/spec.md

**What to build:** The student reads decay times off a finished Exposure by eye. They zoom and pan the photo and drag the graticule up and down to lay its minor-tick ruler against each pulse. They type each Reading into a table beside the photo. They then download or copy every Reading from every Exposure as one CSV, for histograms and the lifetime fit elsewhere. Exposures and Readings survive closing the tab.

**Blocked by:** 03

**Status:** done

- [ ] The graticule overlay (1 µs major, 0.2 µs minor ticks along a centre ruler) drags **vertically only**. Its offset is stored per Exposure.
- [ ] Zoom and pan act on the photo and graticule together.
- [ ] The Readings table beside each photo:
  - number inputs in µs, with add and delete rows;
  - a "Readings n / counter N" line;
  - values outside 0–8.5 µs are allowed but the row is flagged.
- [ ] **Download CSV** saves a `.csv` file, and **Copy CSV** puts the same text on the clipboard.
  - **Header block:** the Tool, a mask delay of 0.5 µs, a sweep end of 8.5 µs, and the plastic iron-equivalent.
  - **Columns:** `exposure`, `site`, `iron_layers`, `iron_ft`, `iron_g_cm2`, `length_min`, `counter_total`, `decay_time_us`, one row per Reading.
  - **Empty Exposures:** an Exposure with no Readings gets one row with an empty `decay_time_us`.
- [ ] Exposures, their graticule offsets and their Readings autosave and restore on reload through the framework's persistence. A share link still carries only the Setup keys.
- [ ] The photo and table stay usable on a narrow screen (the Task drawer and display-fit rules).
- [ ] Node tests on the engine's CSV text: the header block, the columns, one row per Reading, and an Exposure with no Readings.
- [ ] Playwright (in the Standalone file):
  - typing two Readings shows "Readings 2 / counter N";
  - Copy CSV gives the header and two rows;
  - after a reload the Exposure and its Readings are still there.

## Comments

- **Persistence route (coordinator's decision, ticket 04):** the Standalone host saves `serialize()` for both autosave and the share link, so the Exposures can't go in `serialize()` without putting them in the URL, and the spec allows no framework change. The scope Mode keeps the Exposures list (events, graticule offset `gratY`, Readings) in a store of its own, `tools/muons/exposure-store.js`, built with the framework's public `createStore` / `browserStorage` under the key `fw1:standalone:muons:scope:exposures`. `serialize()` keeps only the Setup keys (`site`, `layers`, `exposureMinutes`), so a share link carries no Exposures. The storage is injectable: `scope.mount(container, setup, { storage })`. The host's own `storage` option (e.g. `null`) doesn't reach this store; an Activity Run would need its own key when one is built.
- **Persistence dropped (instructor's decision after the code review; supersedes the persistence route above):** the Exposures are no longer saved. `tools/muons/exposure-store.js` and its wiring are gone; the Exposures live in memory (still in State) while the page is open, and students keep their data by exporting the CSV. The checklist's autosave and reload items no longer apply: the e2e now checks that a share link carries only the Setup keys and that a reload leaves no Exposures. The spec (story 41, Scope Mode State, Out of Scope) says the same.

- 2026-11-30: resolved on integration branch `muons`, merged at 3788d09; code-review fixes merged at 439a856 (side layout, no Exposure persistence, per instructor).
