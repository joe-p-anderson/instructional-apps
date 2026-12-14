# 15: Shared CSV download and copy helpers

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to build:** a framework v1 module, `framework/v1/export.js`, for saving text as a file and copying it to the clipboard. Move every Tool, and the framework's own code, onto it in one sweep.

**Blocked by:** None

**Status:** resolved

Raised by the Standards review of the Rutherford Scattering Tool (`rutherford` branch, review of `b240016...2a8760d`). The Display snapshot half of this ticket moved to ticket 17 (triage, 2026-12-13), so the snapshots sit beside `prepCanvas` in `canvas.js`.

## Decisions (triage, 2026-12-13)

- **Additive, so it stays in v1:** a new module inside `framework/v1/` changes nothing that already exists, so ADR 0003 needs no new major folder, and there is nothing to record.
- **The framework saves and copies; Tools write the text.** Each Tool keeps its own pure CSV text (`tools/muons/csv.js`, `tools/rutherford/csv.js`, Æther's `engine.js` CSV, Least-squares' `toCsv`), with its header block, units and row layout. The framework doesn't build CSV from the Log.
- **Tools keep their own Controls.** The Download CSV and Copy CSV buttons stay the Tool's own `button` Controls (ids, titles, lock); only what their `onClick` calls is shared.

## Shape

- `downloadText(filename, text, type)`: a Blob plus an object URL behind a hidden `<a download>`, clicked, removed, and the URL revoked shortly after. `type` is e.g. `'text/csv;charset=utf-8'` or `'application/json'`.
- `copyText(text, status?) -> Promise<boolean>`:
  - Tries `navigator.clipboard.writeText`. If that is refused, falls back to a hidden textarea with `execCommand('copy')`. Returns whether the copy worked.
  - If a `status` element is given, sets it to the fixed wording `Copied!` or `Copy failed` and clears it after 2.5 s. There is no wording option, so Muons' and Rutherford's "Copy failed: use Download CSV" becomes "Copy failed".
  - The textarea must work where the Tool sits inside a dialog or the Task drawer: Æther appends it inside `.ae-tool` rather than to `document.body`, so check why before choosing where it goes (e.g. beside the status element or the active element).

## Migration (one sweep)

Replace each copy with the shared helpers:

- `tools/muons/modes/scope.js` (`download`, `copy`)
- `tools/rutherford/modes/counting.js` (`download`, `copy`)
- `tools/aether/readings.js` (`copyText`, used by `copyButton`)
- `tools/least-squares/least-squares.js` (`copyCsv`)
- `tools/spacetime/spacetime.js` (the JSON export's download)
- the framework's own code:
  - `framework/v1/activity-ui.js` (Report download)
  - `framework/v1/report-viewer/ui.js` (grades CSV)
  - `framework/v1/authoring/editor/folder.js` (Activity save)
  - `framework/v1/tool-host.js` (Copy share link). Call `copyText(link)` with no status element; on `true`, show its own `Link copied` for 4 s as now, and on `false`, show the `window.prompt` to copy by hand. `tests/e2e/header.spec.js` doesn't change.

## Acceptance

- [x] `framework/v1/export.js` exports `downloadText` and `copyText` as above, with unit tests where the DOM allows (status wording and clearing, the fallback path, the return value).
- [x] No Tool and no framework file keeps its own Blob-download or clipboard code.
- [x] The Copy CSV / Download CSV e2e specs (Muons, Rutherford, Aether) and `header.spec.js` pass unchanged.
- [x] Done before ticket 17, on the same branch, as its own commit. Ticket 19 is then no longer blocked by this ticket.
