# Framework v1

Static ES modules and CSS, served as-is (no build, no install). Breaking changes go to `framework/v2/` (ADR 0003). Vocabulary follows `GLOSSARY.md`; design in `docs/specs/0001-framework-v1.md`.

| Module | What it is |
| --- | --- |
| `tool.js` | **The Tool contract** (documented in its header comment), `defineTool()` validator, `modesOf(modules)` (the `modes` entries for a Tool built from Mode modules), `createEmitter()`, `readsAsNumber(v)` (whether a Setup or saved value can be taken as a number: a finite number or numeric text that isn't blank, never a boolean, `''` or `'  '`; every Tool checks numbers with it before `Number(v)`). No DOM, so it can be imported from Node. |
| `tool-list.js` | `TOOLS`: every Tool on the site, `{ id, title }` (the folder `tools/<id>/` and its Standalone page's title). The Activity editor offers these for a new Activity, and the cross-Tool e2e checks run over them; `tests/unit/framework/tool-list.test.js` keeps it in step with `tools/`. No DOM. |
| `control.js` | `createControl()`: base implementation of the Control interface (lock/unlock, show/hide). Lock disables every input, button, select and textarea in the Control's `el`, and `el` itself when it is one (so a bare `<button>` can be the `el`). Use it for custom Controls such as draggable markers. |
| `ui-kit.js` | Standard Controls: `slider` (with number box and reset; `log: true` for a logarithmic scale; `valueText(v)` names a position a number cannot show, such as `∞`, as the range's `aria-valuetext` and the empty box's placeholder; a `role="group"` named like its inputs, e.g. "Va (V)", so its reset can be found by role), `toggle`, `select`, `button` (optional `title`; a locked button is disabled and neither a click nor `set()` presses it); `toggle` and `button` also take `onLock`/`onHide` for extra work. Plus `displayTabs({ name, panes, onShow })` (tabs inside one Display; see "Display tabs" below), `menuButton({ items })` (the header's ⋯ menu: a keyboard-operable WAI-ARIA menu button; `add(item, { before })` adds items later), `metric` readout, `section`, the slider's parts for a Tool's own composite Controls (`resetButton({ text, onReset, atDefault, isLocked }) -> { el, sync() }`: the icon-only ↻ named and titled "Reset to <text>", disabled while at the default or locked, so call `sync()` after each change and from the Control's `onLock`; `numberBox({ name, min, max, step, width, onCommit }) -> { el, show(text) }`: commits a typed number on Enter or change, never its own shown rounding, and marks a non-number `aria-invalid`), `h()` element helper, `toolStylesheet(url)` (the `<link rel="stylesheet">` a Tool's Mode roots carry, as `toolStylesheet(new URL('./x.css', import.meta.url))`), `escapeHtml(s)`, and `themeVars(el, { key: '--fw-var' })`: theme variables as computed at `el` (the v1 palette while `el` is not in a page), the one way to read drawing colours for canvas, SVG rendered to PNG and Plotly. |
| `handle.js` | Two more kit Controls, re-exported by `ui-kit.js` (full options in its header comment). `handle`: a draggable handle, 1-D (`role="slider"`, `min`/`max`/`step`/`coarse`, `reversed` for a value that grows leftwards or downwards) or 2-D (`x: {...}, y: {...}`, value `{ x, y }`; a focusable group described by both coordinates). Arrow keys nudge it, Shift+arrow moves `coarse`, Home/End go to the bounds (1-D); pointer drags use `touch-action: none`. The Tool supplies the mapping: `toScreen(value) -> { x, y }` client position (the kit then places its `.fw-handle` over that point; call `place()` after a resize) and `fromScreen(clientX, clientY) -> value` for drags; or pass its own `el` (e.g. an SVG shape) and draw it. `update(value)` shows a value without `onChange`. Put kit handles in a `.fw-handle-layer` over the Display. `knob`: bench-scope's rotary pattern (`role="slider"`; arrows turn, Enter/Space push, wheel, vertical drag, click pushes) with `onTurn(detents)`/`onPush()`, on its own `.fw-knob` or a given `el`; `refresh()` redraws its value. Both lock, hide, get and set like any Control. |
| `canvas.js` | Canvas plumbing and snapshots for a Tool's Displays (a Tool's own drawing stays in the Tool): `prepCanvas(cv, background, { fallback = [480, 360] }) -> { ctx, W, H, laidOut }` sizes a canvas to its box at `devicePixelRatio`, fills `background` and returns a context in CSS px (a hidden canvas draws at `fallback`, so a snapshot still has a picture; `laidOut` says it had a box); `redrawOnResize(el, draw) -> disconnect()`; `fontOf(colors)` / `lineHeightOf(colors)`, the plot font never below the 13 px Display text floor; `label(ctx, text, x, y, { color, font, align, baseline, W, pad })`, text kept inside `[pad, W − pad]`; `canvasSnapshot(cv, draw)` and `svgSnapshot(svg, draw, background)` (an SVG drawn with literal colours), each `-> async () => PNG data URL` for a Display's `snapshot()`. |
| `play.js` | The animation timing loops a Tool's Displays share (header comment): `playLoop(tick, { maxDt = 0.1 }) -> { start(), stop(), running() }` for open-ended motion, `tick(dt, now)` every frame with `dt` in s clamped to `maxDt` (0 on the first frame after `start()`), ending when `tick` returns `false` or on `stop()`; `playFor(seconds, { onFrame(f), onDone }) -> { stop() }` for a playback of fixed length on wall-clock time, `f` from 0 to 1, then `onDone` once (never after `stop()`). Timing only: reduced motion, page visibility, locks and whether a Display is on screen stay with each Tool. |
| `export.js` | Text out of the page: `downloadText(filename, text, type)` saves text as a file (a Blob URL behind a hidden `<a download>`; `type` e.g. `'text/csv;charset=utf-8'`, `'application/json'`), and `copyText(text, status?) -> Promise<boolean>` copies it, through `navigator.clipboard` or, where that is refused, a hidden textarea and `execCommand('copy')` placed beside `status` (or in the dialog holding focus) so it works inside a dialog or the Task drawer. Given a `status` element it says `Copied!` or `Copy failed` there for 2.5 s. The caller writes the text (each Tool keeps its own CSV) and its own buttons; every text download and every copy on the site goes through these (an image saved from a data URL, such as Spacetime's PNG, is its own `<a download>`). |
| `format.js` | Readout text that looks typeset, in plain Unicode (header comment): `fixed(v, d)`, `sig(v, n)` (scientific notation outside 10⁻³ … 10⁴, or a given `{ min, max }`), `sci(v, n)` (`1.50 × 10⁻³`), `tick(v, step)` (an axis tick label, decimals from the step), `SI_PREFIXES` (E … f; the default range is T … p), `siScale(x, digits, range)`, `prefixed(x, unit, digits, range)` and `si(x, unit, digits, range)` (`15.2 MHz`, with U+202F before the unit). Each gives `'—'` for a value that is not a finite number, a true minus and never `−0`, keeps trailing zeros unless `{ trim: true }`; `fixed`, `sig`, `sci`, `prefixed` and `si` also take `{ sign: true }`, which writes `+` on a positive value (`+0.20`, for a bias or a detuning); SI prefixes are chosen after rounding to `digits`. **Display only: not for CSV or Report values**, which stay plain ASCII numbers. A Tool's own formats (complex numbers, instrument readouts, equations) stay in the Tool, built on these. No DOM. |
| `theme.css` | The v1 Refined Cream theme (cream and serif, WCAG AA text contrast) and layout classes (`.fw-*`). Self-hosts Libre Baskerville from `vendor/libre-baskerville/` (SIL OFL, `OFL.txt` there). Its `:root` variables (`--fw-blue`, `--fw-surface`, `--fw-paper` for a white drawing ground, ...) are also the drawing colours; keep `themeVars`' fallback palette in `ui-kit.js` in step. Exposes plot tokens `--fw-plot-*` (background, grid, axis, text, ink, muted, trace-1..3, font, font-size), also in that fallback palette. |
| `plot-theme.js` | `plotTheme(source?)`: the `--fw-plot-*` tokens as computed at `source`, an element (default: the root element) or a computed style (`CSSStyleDeclaration`, as in v1), as `{ background, grid, axis, text, ink, muted, traces, font: { family, size } }`: the plot-shaped view of the theme for a Tool's plots. Built on `themeVars`, so it shares its fallback (the v1 plot palette). Call it at mount. |
| `plot-map.js` | `plotlyMapping(plotDiv) -> { toScreen(x, y), fromScreen(clientX, clientY) }`: the shared map between a Plotly plot's data coordinates and client pixels (single x/y axis pair), the one place that reads Plotly's laid-out axes. `toScreen` is null until the plot is laid out, while it is hidden, or while its layout is stale after a resize, so it can serve as a Display's `toScreen` and as a kit `handle`'s `toScreen`; `fromScreen` (null until laid out) is the handle's `fromScreen` for drags. Used by electrostatics and oscilloscope. |
| `tool-host.js` | `mountStandalone(tool, root)`: Standalone mode, one tab per Mode, every Control unlocked, State (and the Log, if any) autosaved per Tool and Mode, `#s=` share link (State only) (Copy share link in the ⋯ menu). Also exports `createFrame`/`createTabs` for the Activity runner UI; see "Frame and header" below. |
| `controls-bar.js` | `controlsBar(panel)`: the Controls bar, the narrow-frame home of a mounted Tool's Controls, built from its `.fw-controls > .fw-section` groups by Standalone mode and the Activity runner (so the editor preview too). Shown only while `createFrame` marks the Controls stacked; see "Panel layouts". |
| `persistence.js` | Autosave (`standaloneStore(toolId, modeId)`, `runStore(activityId)`, the site-wide student name `nameStore()`, `createStore(key, storage)`, `browserStorage()`; `save()` returns whether the write reached storage) and `#s=` share links (`shareHash`/`readShareHash`). `savedInstance(instance)`/`restoreInstance(instance, saved)`: an instance's Standalone saved form, `serialize()` plus its Log's entries when it has one. No DOM. |
| `runner/` | Activity runner core (pure logic, no DOM). `await runner.report()` assembles the sealed Report so far, also in Node (fixtures); `runner.save()`/`restore()` carry the Run, including unsubmitted Question drafts (`runner.draft()`) and whether the completion dialog has been shown (`runner.completionShown`, never in the Report). `runner.complete` is true once every Task has passed. `runner.save()`/`restore()` also carry each Part's Log (`log.entries()`), so a reload brings it back and Start over clears it. `runner.submit()` refuses a Submit whose State and answers (and Log, for a Task that reads it) deep-equal the Task's last Attempt when that Attempt missed (canonical form, as the Report checksum): it returns `{ refused: true, reason: 'unchanged', feedback, hint }`, records no Attempt and doesn't bring the Hint closer, so refused Submits never reach the Report; the Task card shows "Nothing changed since your last try". Every Submit result briefly emphasises the Task's feedback line (a polite live region; static under `prefers-reduced-motion`). `runner/questions.js`: `questionKinds`, the one table of Question kinds (validation and judging). `runner/scoring.js`: the scoring rules (`scoreActivity`, `earnedFromResults`). `runner/keys.js`: encoded answer keys (`encodeKey`/`decodeKey`); the runner and scoring decode them, and an encoded Hint text is decoded only when the Hint is revealed. `runner/preview.js`: `PREVIEW_START`, the preview-only `createRunner` option (`{ [PREVIEW_START]: { partId, taskId } }`) that starts a Run at a Task, with the Tasks before it counted as passed without Attempts; only the Activity editor's preview uses it. |
| `expression.js` | **State expressions** (ADR 0005): `parseExpression(source) -> { source, names, evaluate(state) }` parses once into a tree (no `eval` or `Function`) and evaluates against any State snapshot; `names` lists the State names it uses. Parse errors, and an unknown or non-numeric State at evaluation, throw `ExpressionError` (`position` is set for parse errors). `isExpression(v)` recognises an `{ expr }` value. `cachedExpression(source)` is `parseExpression` remembered per source (each expression parses once however often it is judged); `parseProblem(source)` (null, or why it doesn't parse) and `workOut(source, state) -> { value } \| { problem }` wrap it for validation and judging. See "State expressions" below. No DOM. |
| `report.js` | **The Report format**: schema (header comment), `sealReport`/`verifyReport`/`checksumOf` (keyed SHA-256 over canonical JSON), `readReport(text)`, `reportFilename`, `createFingerprint`, `REPORT_FORMAT_VERSION` (1), `FRAMEWORK_VERSION` (1.2.0). Each judged numeric Question result carries an optional `expected`: the value it was judged against (since 1.1.0; Reports without it are still format version 1). Since 1.2.0 each Part may carry its Log once (`log: { fields, entries }`), and an Attempt carries a copy of the Log (`log`) only when its Task's Condition reads the Log; both optional within format version 1. No DOM. |
| `authoring/activity-editor.html` | The Activity editor (Chrome or Edge; elsewhere Save downloads). Its modules, in `authoring/editor/`, are listed below. |
| `authoring/preview.html` | The Activity editor's preview: the editor's unsaved Activity in the real runner as a throwaway Run, opened in the editor's preview pane or a new tab (`editor/preview-page.js`). Not useful on its own. |
| `authoring/encode-keys.html` | Authoring helper: paste a Condition, Question key or Hint text (JS expression), copy the `enc1:` string into the Activity in its place. Also exposes `encodeKey()`/`decodeKey()` in the console. Deters casual cheating only (ADR 0001). |
| `activity-ui.js` | Activity runner UI: `mountActivity(tool, activity, root)`, a thin DOM layer over the core (name gate, Part tabs each with its own Tool instance, Task cards with Submit/feedback/Hint, per-Part progress, Download Report, and Start over, Print and "Not <name>? Sign out" in the ⋯ menu). A reload restores the Run under its sealed name, including Question answers and the last miss feedback. The name entered at the name gate is stored for the whole site: an Activity with no saved Run starts at once under the stored name, Start over begins a new Run under it, and sign-out (confirmed) forgets it and discards only this Activity's Run before showing the name gate. Passing the last Task opens a completion dialog once per Run; a complete Run's Download button reads "Activity complete · Download Report". |
| `activity-file.js` | The Activity file (ADR 0004): `serializeActivity(activity)`, the saved JSON form (fixed `KEY_ORDER`, two-space indent), and `activityPage({ title, tool, file })`, the one Activity page template. No DOM. See "Opening an Activity". |
| `report-viewer/` | **The Report Viewer** page, `report-viewer/index.html` (client-side only; no file leaves the browser). The core is DOM-free and tested in Node; every score is recomputed from the Attempts' recorded results with the runner's scoring rules (`earnedFromResults` in `runner/scoring.js`). See the table below. |
| `vendor.js` | Loaders for the vendored, pinned libraries in `vendor/` (`loadPlotly()`, `loadMathJax()`, `typeset(elements)`). |

### Activity editor modules (`authoring/editor/`)

| Module | What it is |
| --- | --- |
| `core.js` | `openActivity(text) -> editor`: one open Activity as a series of frozen documents, with edits, undo/redo, problems, preview and save. No DOM. |
| `edits.js` | `EDITS`: every edit the core applies, each a pure `(doc, edit) -> doc`. No DOM. |
| `encoding.js` | Remembers where each `enc1:` field was on open and encodes it again in the same places on save, so an unchanged file comes back byte for byte. No DOM. |
| `problems.js` | The problems list: `{ path, message, source }` for each field at fault. No DOM. |
| `exposure.js` | `effectiveExposure(doc, p, t, toolInfo?)`: each Control's state at a Task after carry-over, by the runner's rule. No DOM. |
| `condition-model.js` | Conditions as the Condition builder sees them: paths into the tree, node kinds, `judgeLive` (what a student would get now). No DOM. |
| `tolerance.js` | The tolerance field's mapping between one number with a unit / % switch and `tol` / `relTol`. No DOM. |
| `new-activity.js` | A new Activity from the Open screen: `slugFromTitle`, `newActivityProblems`, and writing its JSON and page. No DOM. |
| `preview.js` | `planPreview(editor, { p, t }, toolInfo?)`: what the preview page is handed, and what blocks it. No DOM. |
| `folder.js` | Folder access: File System Access, a file-list fallback (Save downloads), and an in-memory folder for tests. |
| `tool-info.js` | `loadTool(toolId)`: imports a Tool module, learns its Tool info and mounts it live. |
| `page.js` | The editor page: the DOM over the core and the folder (grant, Open screen, outline, Task form, problems, live Tool). |
| `task-form.js` | The Task form and its extension point, `TASK_TABS`; each tab lives in `tabs/` (`prompt.js`, `condition.js` the Condition builder, `questions.js`, `exposure.js`, `hint.js`). |
| `prose.js` | A prose field (prompts, Hint texts, choice texts), one undo group per visit. |
| `tolerance-field.js` | `toleranceField(ctx, { owner, path, unit, toEdit, name? })`: the shared tolerance field, for the Condition builder's target and the numeric Question. |
| `preview-launcher.js` | The Preview popover: pick a Part and Task, then open the preview in the pane or a new tab. |
| `preview-page.js` | The preview page's script: mounts the handed-over plan in the real runner. |
| `editor.css` | The editor's styles. |

### Extending the Activity editor

Each extension point is documented in its module's header comment; this is where to look.

| To add | Where | Then |
| --- | --- | --- |
| an edit kind | `EDITS` in `edits.js`: a pure `(doc, edit) -> doc`, built on `withTask` / `withPart` / `withField` / `withItem` | a case in `tests/unit/editor/` |
| a problem check | `CHECKS` in `problems.js`, run in order after the runner's own validation; each problem carries the `data-path` of its field | the field's input carries that `data-path`, so the problem jumps to it |
| a Task tab, or more paths for one | `TASK_TABS` in `task-form.js`, one module per tab in `tabs/`; `owns(rest)` decides which tab a problem counts toward | the tab gets the TaskContext listed in `task-form.js`'s header |
| Tool info a check needs | the shape in `core.js`'s header, gathered by `loadTool` in `tool-info.js` | Node tests pass fixture Tool info, since Tools need a DOM |

E2e journeys use the in-memory folder and helpers in `tests/e2e/helpers/activity-editor.js`, one spec file per area (`activity-editor-<area>.spec.js`). Wait for the `Live Tool ·` heading before typing into the form: the Tool's arrival redraws it.

### Report Viewer modules (`report-viewer/`)

| Module | What it is |
| --- | --- |
| `core.js` | `openReport(text)`: one Report into a plain student view, dispatching on Report format version through its `readers` table (`READABLE_FORMAT_VERSIONS`). Each Part's Log, and each Attempt's Log copy, becomes a table `{ columns, rows }` of text cells (`formatValue`), or null. `uploaderFromPath(path)`: uploader, upload id and date from Brightspace bulk-download naming (provisional). `await readUploads(files)`: expands zips and keeps the `.json` Reports. `openClass(uploads) -> { rows, errors }`: the class table, one row per readable Report (name, Tasks passed, Attempts, points, flags, student view), sorted by name; unreadable files are listed as errors. |
| `flags.js` | `flagClass(rows)`, called by `openClass`: flags a Run fingerprint shared across uploaders, an identical Attempt history across uploaders (State, answers and outcomes, ignoring times; only when it contains a failed Attempt), a checksum failure and an Activity id or version that differs from the class majority; warns on a loose sealed-name / uploader mismatch (`namesMatch`, also re-exported from `core.js`). Flags never change a score. |
| `grades-csv.js` | `gradesCsv(rows, { item })`: the grades CSV for Brightspace import, built from the class rows with the recomputed points. Its columns are provisional until checked against a real Brightspace export. |
| `zip.js` | `isZip(bytes)`, `await readZip(bytes)`: a small dependency-free zip reader (stored and deflate entries via `DecompressionStream`) for the Brightspace bulk download. |
| `ui.js` | `mountReportViewer(root)`: the thin DOM layer. Drop or choose files: one Report opens in the student view (Print / Save as PDF; a Part with a Log shows a Log table under its Tasks, and an Attempt with a Log copy a "Log at Submit: N entries" line that expands to the same table, always open in print); a zip or many Reports open as the class table (Flags column, click a student for their view and Back to class, Export grades CSV). |

## Opening an Activity

Each Activity is a JSON file plus a tiny HTML page beside it, so the URL identifies one Activity (ADR 0004):
`tools/oscilloscope/activities/phase-period-amplitude.html` fetches `phase-period-amplitude.json` and calls
`mountActivity(oscilloscope, activity, root, { conditionTypes })`. Prompts may use `\( \)` math (MathJax).

- **The file** holds the shape `runner/activity.js` validates (id, version, title, course, tool, parts with their tasks, conditions, questions, points and hints), as plain data only: no function Conditions and no Activity-level `conditionTypes` (a Tool still exports Condition types, and the page passes them on). Conditions, answer keys and answer-revealing Hint texts stay `enc1:` encoded, in the same places as before.
- **`notes`** (optional, on the Activity, each Part and each Task) is plain text for authors, such as design reasoning. The runner ignores it: it is never shown to students and never in the Report. It is stored unencoded and anyone can read the fetched file, so it must not give an answer away.
- **`activity-file.js`** (no DOM) holds the format's two writers. `serializeActivity(activity)` is the saved form: a fixed key order (`KEY_ORDER`), two-space indent and a final newline, so diffs stay stable; the editor writes exactly this, and a hand edit is fine but the next save puts it back in this form. `activityPage({ title, tool, file })` is the one page template every Activity page is made from: it imports `../<tool>.js` (its default export and any `conditionTypes` export), fetches `./<file>` and mounts the runner. Activity files are checked out with LF endings (`.gitattributes`), and `tests/unit/framework/activity-files.test.js` checks every `tools/*/activities/*.json` is in the saved form beside a page made from the template.
- **Migration:** `node scripts/migrate-activity.js tools/<tool>/activities/<name>.js` turns a hand-written Activity module into `<name>.json` and `<name>.html` beside it, with constants and spreads expanded, encoded strings copied as they are and the module's header comment in `notes` (check those by hand). The page's file name is unchanged, so the URL and the Run's storage key are too. Every Activity on the site has been migrated; no Activity module is left.

## Conditions

A Task's `condition` is judged against the State only on Submit (`runner/conditions.js`). Every form except a function is plain data, so a whole Condition can be encoded with `authoring/encode-keys.html`.

| Condition | Passes when | Miss feedback |
| --- | --- | --- |
| `{ state, target, tol, targetLabel? }` | the value is within `tol` of `target` | `T = 2.50 s; need 3.00 ± 0.05 s` |
| `{ state, target, relTol, targetLabel? }` | the value is within `relTol × \|target\|` of `target` (give exactly one of `tol` and `relTol`) | `\|I\| = 4.1 mA; need 5.00 mA ± 2%` |
| `{ state, equals, targetLabel? }` | the value is exactly `equals` | `Coupling = DC; need AC` |
| `{ type: 'range', state, above?, below?, targetLabel? }` | the value is strictly above `above` and/or strictly below `below` (give one or both) | the bound it missed: `\|E₀\| = 0 V/m; need > 0` |
| `{ type: 'anyOf', conditions: [...] }` | at least one component passes; components may be any Condition, including registered types, functions (from a page or Tool only, see below) and lists | each component's feedback: `Any one of: Coupled = false; need true — or — T = 2 s; need < 1` |
| `{ type, ...options }` | the registered evaluator says so (`conditionTypes` passed to `createRunner`/`mountActivity`, as a page does with its Tool's export; an in-memory Activity may also carry them, an Activity file never does) | the evaluator's `feedback` |
| `(state, info) => boolean \| { pass, feedback }` | the function says so (escape hatch; can't be encoded, and can't be stored in an Activity file (ADR 0004): only a page or a Tool can supply one) | its `feedback` |
| `[condition, ...]` | every component passes; one result is recorded per component | per component |

`targetLabel` replaces the generated "need …" text.

Any value a built-in Condition tests may be a State expression (see Questions below for the syntax): `state` may be a State name or `{ expr }`, and each of `target`, `equals`, `above` and `below` may be a value or `{ expr }`, worked out against the Part's live State at Submit, at any depth inside `anyOf` and lists. `tol` and `relTol` stay plain numbers.

| Condition | Miss feedback |
| --- | --- |
| `{ state: 'w', target: { expr: '1/sqrt(L*C)' }, tol: 0.5 }` | the target's value: `ω = 990.0 rad/s; need 1000.0 ± 0.5 rad/s` |
| `{ type: 'range', state: { expr: 'abs(V_L - V_C)' }, below: 0.01 }` | the expression and its value (no unit): `abs(V_L - V_C) = 0.5; need < 0.01` |
| an expression naming unknown State, or a target or bound that isn't finite | `Can't judge this Condition: "1/sqrt(L*R)" has unknown State "R".` |

A State name that the Tool doesn't have is a miss the same way (`Can't judge this Condition: unknown State "R".`). Validation rejects an expression that doesn't parse, and a target Condition with both or neither of `tol` and `relTol`. Encode a Condition, or one of its values, whole like any other key. A registered evaluator is `(condition, state, info, { evaluate }) => { pass, feedback? }`; `evaluate(inner)` judges a nested Condition.

**Conditions on the Log** (ADR 0006): State expressions never name the Log, and built-in types never see it. A registered evaluator marked `evaluator.readsLog = true` gets the Log's entries as `log` in its context, `(condition, state, info, { evaluate, log })` (an empty list when the Tool has no Log). A Task whose Condition has such a type at any depth, `anyOf` included, "reads the Log": each of its Attempts records `log`, the entries at Submit, which is what the Condition is rescored from, and a changed Log counts as a change for the "Nothing changed" refusal. `readsLog(condition, registry)` (exported from `runner/`) says whether a Condition does. There is no built-in Log Condition type.

## Questions

A Task's `questions` are judged only on Submit (`runner/questions.js`).

| Question | Passes when |
| --- | --- |
| `{ id, kind: 'numeric', prompt, answer, tol, modulus? }` | the given value is within `tol` of `answer` |
| `{ id, kind: 'numeric', prompt, answer, relTol, modulus? }` | the given value is within `relTol × \|answer\|` of `answer` |
| `{ id, kind: 'choice', prompt, choices: [{ id, text }], correct }` | the chosen id is `correct` |
| `{ id, kind: 'text', prompt }` | never judged; the answer is recorded |

`modulus` (a positive number) makes a numeric Question periodic: the difference between the given value and `answer` is wrapped into (−`modulus`/2, `modulus`/2] before `tol` or `relTol` is applied. A phase in degrees with `answer: -90, tol: 2, modulus: 360` accepts −90, 270 and −450. Without `modulus`, the difference is used as is.

A numeric `answer` may also be a State expression, `answer: { expr: 'I * 1000' }`, worked out against the Part's live State at Submit, so the key follows the scenario on the student's screen; `tol`, `relTol` and `modulus` stay plain numbers. Encode it whole like any other key (`encodeKey({ expr: 'I * 1000' })`). An Activity whose expression doesn't parse is rejected by validation. An expression naming unknown State, or working out to a non-finite value, is a miss whose feedback names the problem (unknown State can't be caught before the Tool is mounted).

Every judged numeric result in an Attempt records `expected`, the key it was judged against (from a number or an expression; omitted when the key couldn't be worked out). The Report Viewer's student view shows it beside the student's answer, e.g. `I: 3 (expected 4)`. Scores are recomputed from the recorded results as before.

### State expressions

`framework/v1/expression.js`: numbers (`12`, `1.5`, `.5`, `2e-3`), State names, parentheses, `+ - * /` (`−` also accepted), `^` for powers (right-associative and tighter than unary minus: `-2^2` is −4, `2^-1` is 0.5), the constants `pi` and `e`, and the functions `sqrt abs exp ln log10 sin cos tan asin acos atan atan2(y, x) min(...) max(...) deg rad`. Trig is in radians; `deg()` and `rad()` convert. Constant and function names are reserved and never name State.

## Tool contract in brief

```js
// A Tool module default-exports:
{ id, title, modes: [{ id, title, setupKeys?, setupOptions? }], layout?, minDisplayWidth?, maxDisplayWidth?, mount(container, modeId, setup) }   // mount -> instance

// instance
{
  state: {
    snapshot(),              // { phi: 0.785, T: 2, ... }  plain snapshot
    describe(),              // { phi: { label: 'Phase shift φ', unit: 'rad' }, ... }
    onChange(fn),            // fn(snapshot) on every State change; returns unsubscribe
  },                         // State values are single values (number, boolean, string), never lists
  log?: {                    // optional, at most one: what the student has measured (ADR 0006)
    entries(),               // [{ t: 10, counts: [3, 4] }, ...]  JSON-safe copy, in order
    describe(),              // { t: { label: 'Beam time', unit: 's' }, ... }
    onChange(fn),            // fn() when an entry is added, edited or deleted; returns unsubscribe
    restore(entries),        // replace the Log, ignoring entries the Tool can't read
  },
  controls: { get(id), ids() },  // Control: { id, label, get, set, lock, unlock, isLocked, hide, show, isHidden }
  displays: [{ id, label, snapshot(), toScreen?(x, y) }],  // snapshot(): Promise<PNG data URL>
                                          // toScreen: client pixel position of a plot point, or null until laid out

  serialize(), restore(saved),
  resize?(), destroy?(),
}
```

`setupKeys` are the Mode's Setup keys: State names its mount accepts as a Setup (the editor's Capture stores only these). `setupOptions` are the other Setup values mount reads that are not State, such as a noise seed; the editor leaves them as they are. Every shipped Mode declares `setupKeys`; `tests/e2e/setup-keys.spec.js` checks each is State and that every Setup value an Activity uses is one or the other. A Tool whose Modes are modules (`id`, `title`, `setupKeys`, `setupOptions?`, `mount`) can write `modes: modesOf(MODES)`. Full contract: `tool.js`'s header comment.

The Log holds only what the student measured or sees, never raw simulation internals. Each entry is a plain object of described fields, each a single value or a list of numbers. The framework autosaves and restores the Log with `serialize()` (Standalone mode and the Run), carries it in the Report, and never puts it in a share link.

Tools keep no global state; mount the same Tool as many times as needed. Example: `tools/oscilloscope/`.

### Frame and header

`createFrame` (in `tool-host.js`) builds the page frame shared by Standalone mode and the Activity runner: a
header above the panel area. Its top row holds, in order, the title, the course in dim text, the tablist (Modes
or Parts), and the actions cluster, which ends with the ⋯ menu. When the row is tight the course truncates with
an ellipsis first.

| | Title | Course | Actions | ⋯ menu |
| --- | --- | --- | --- | --- |
| Activity | `activity.title` (never the Tool's name) | `activity.course` | student's name (the Run's), save status, Download Report | Start over, Print, Not <name>? Sign out |
| Standalone | the Tool's title | none | save status ("Link copied" note) | Copy share link, Print |

The frame returns `addAction(el, { fold, label })`, which adds to the actions cluster before the ⋯ menu, and
`menu`, whose `add({ id, label, onSelect }, { before })` adds a menu item. `fold: 'note'` (the student's name,
the save status) and `fold: 'button'` (Download Report, shown in ⋯ as an item named `label`) say how an action
gives way on a narrow frame. The ⋯ menu opens with Enter, Space or the arrow
keys, moves with the arrow keys, Home and End, and closes with Escape, returning focus to its button.

**Collapsed Part tabs.** When an Activity's Part tabs, with their full titles, would wrap onto a second line or
overflow the header row, they collapse: every inactive tab shows just its Part number ("1", "2", …) with its
progress badge, and the active tab shows its full title. The fit is measured with the full titles and re-checked
when the window (the header's width) changes, when the Part changes, and when anything in the tablist changes
(progress badges, typeset math), so Activities whose tabs fit look exactly as before. A collapsed tab keeps its
full title in the tab, visually hidden, so its accessible name is unchanged ("Part 2: … (0 of 3 Tasks done)"),
and shows the title as a tooltip; the tabs stay ordinary buttons in the Tab order. If even the collapsed tabs
don't fit, they take their own row (below). The tablist carries `data-collapsed` while collapsed. It is
`createTabs(frame, tabs, onSelect, { collapse: true })` in `tool-host.js`, used by the Activity runner only;
Standalone Mode tabs never collapse. Header text, the badges included, is at least 13 px.

The save status (`saveStatus(frame)` in `tool-host.js`) shows the autosave: "Saved hh:mm" in muted text after
each successful write, or a warning in the miss colour when the browser refuses it (each store's `save()`
returns `true` or `false`): "Not saved: download your Report" in an Activity, and "Not saved: copy the share
link to keep your Setup" in Standalone mode, which has no Report (`saveStatus(frame, { warning })`). It is a
note named "Save status". Successes are silent; the first failure is announced once
through an assertive live region. The short notes in the actions (the name, the save status, "Link copied")
stack two to a column so they don't widen the row. Passing `storage: null` turns autosave and its status off.

**Narrow frames.** The header folds in a fixed order, measured rather than at breakpoints: each step is taken
only while the header's contents still don't fit (the title, course and actions on one line, and the tabs on
one line), and widening undoes them in reverse. It is re-checked when the header's width changes, when a tab is
selected, and when the tablist's or the actions' contents change; `frame.fit()` re-checks it by hand, and
`frame.collapsibleTabs(on)` (which `createTabs` calls for `collapse: true`) turns step 1 on.

1. Collapsible Part tabs collapse to numbers (above). Mode tabs skip this step.
2. The tabs take their own row inside the header, below the top row, flush left and styled as before, with no
   rule between the rows; Part tabs re-fit there (full titles if they fit on one line), and Mode tabs keep
   their full names and wrap if even their own row is too narrow.
3. The course hides.
4. The student's name and the save status move into ⋯: a note at the top of the menu (not a menu item, so the
   keyboard skips it; it is the menu's description) shows them, followed by a rule. A failed save then
   shows a short "Not saved" on the top row in the miss colour, with the full warning in ⋯.
5. Download Report moves into ⋯, as its first item.
6. The title truncates with an ellipsis, its full text as tooltip.

The steps are marked on `.fw-header` (`data-tabs="row|own-row"`, `data-course="shown|hidden"`,
`data-actions="full|compact|minimal"`, `data-title="full|truncated"`) and `theme.css` restyles the same DOM.
"Link copied" stays on the top row. Both rows always show; the header never hides on scroll.

### Display tabs

A **Display tab** is one of a row of tabs at the top of one Display, each bringing forward a different pane in
that Display's space (for example Æther's Plot | Readings (n), Rutherford's Chamber | Measurement log). Build
them with `displayTabs` in `ui-kit.js`:

```js
const tabs = displayTabs({ name: 'Plot or readings', panes: [{ id, label, el }, ...], onShow(id) {} });
// -> { el, show(id), current(), label(id, content) }
```

- `name` is the tablist's accessible name; each pane's `label` is text or nodes and its `el` any element.
- `el` is a plain box (`.fw-dtabs-box`: the tab row over the panes) that fills the space it is given. It is not
  itself a `.fw-display`: place it inside the Tool's own `.fw-display`. It opens on the first pane.
- `show(id)` brings a pane forward (an unknown id is ignored); `onShow(id)` is called whenever a pane comes
  forward, by click, key or `show()`, but not for the first pane at build (draw the first view yourself). `current()` is the id shown now. `label(id, content)` replaces a tab's
  label, for a live count, a 🔒 or a badge.
- The panes share one grid cell, and a hidden pane is only invisible and `inert`, so every canvas keeps its size
  and a Display snapshot is the same whichever tab is chosen.
- Keyboard (WAI-ARIA tabs): the row is one tab stop (the chosen tab); Left and Right move to the previous and
  next tab, wrapping; Home and End move to the first and last. Moving to a tab selects it.
- The look is the theme rule set `.fw-dtabs` / `.fw-dtab` / `.fw-dpanes` / `.fw-dpane` in `theme.css`; Tools
  keep no tab or pane CSS of their own, only rules for what they put in a pane. `.fw-tab` is the header's Mode and Part tab and is not reused.

A Display tab is **not a Control**: it has no Control id, Tasks and Setups cannot act on it, and the chosen tab is
neither State nor saved (the method names avoid `get` / `set` / `onChange` for this reason). Specs that count Mode
tabs count only the header's tabs (`page.getByRole('banner').getByRole('tab')`), not Display tabs.

### Panel layouts

`layout` is optional: `'side'` (the default), `'strip'` or `'banner'`, checked by `defineTool()`. It is fixed per
Tool; an Activity cannot change it. The frame (`createFrame` in `tool-host.js`) puts `fw-layout-<layout>` on
`.fw-app`, in Standalone mode and in the Activity runner, and the layout rules live in `theme.css` keyed on it.
The Tool itself builds `.fw-tool` with `.fw-controls` (made of `.fw-section`s) and `.fw-displays`. A Tool may
refine a layout for its own Controls or Display (sizes, spacing, how a section's Controls are arranged) in its
own CSS, scoped under its root class, such as bench-scope's compact Controls strip under `.bs-tool`; it does not
move the panels themselves, and anything every Tool would want belongs in `theme.css`.

`minDisplayWidth` is optional: a positive number of CSS pixels, default 480, checked by `defineTool()`. It is the
narrowest the Display may get beside the page's columns, in the `side` and `strip` layouts; `banner` ignores it.
Below it, the Tasks column gives way first (the Task drawer, `side` in an Activity), then the Controls column (the
Controls bar, both layouts, Standalone mode and Activities alike). Declare a larger value when the drawing becomes
unreadable below it (least squares declares 760 for its Graph beside the Fit panel).

The Controls column is `--fw-controls-column` wide (250 px, set on `.fw-app` in `theme.css`). A Tool that needs a
wider column sets the property on its root instead of its own `grid-template-columns` (electrostatics: 270 px), so
the frame decides the Controls bar from the right width; a Tool with more beside its Display counts that too
(spacetime: 520 px for its Controls and objects panel).

The page frame fills the window (no maximum width), so a wide screen gives its extra width to the Display: the
Controls and Tasks keep their fixed widths at the window edges and the Display takes the rest of its region.
`maxDisplayWidth` is optional: a positive number of CSS pixels, at least `minDisplayWidth`, checked by
`defineTool()`; unset means unlimited. It applies in every layout: once the region is wider, the Display stays at
that width and centres in the region. Declare one, with a one-line reason beside it, when the drawing degrades
when stretched (electrostatics declares 1200, as its square plot leaves the colour bar stranded at the right edge).

| Layout | Arrangement |
| --- | --- |
| `side` | Controls \| Display \| Tasks. Tasks stack in a 330 px column on the right; the current Task is outlined, finished Tasks show their title and result, locked Tasks one line saying why.<br>**Task drawer:** in an Activity, when the Tasks column would leave the Display narrower than `minDisplayWidth`, the frame sets `data-side-form="drawer"` on `.fw-app` (otherwise `"column"`) and the Tasks move into a bar above the Display: the current Task's number and title as an expand toggle (`aria-expanded`), its latest feedback and its Submit ("Open to answer" for a Task with Questions not yet opened). Opened, the drawer lies over the Display's right part (the Display never resizes) and shows only the current Task; Escape, the toggle or a click on the Display closes it. The switch is recomputed on resize, restyling the same DOM, so Tools are not remounted and typed answers stay. <br>**Controls bar:** in Standalone mode and in an Activity, when the Controls column would leave the Display narrower than `minDisplayWidth` (in an Activity, after the Tasks have moved into the Task drawer), the frame sets `data-tool-form="stacked"` on `.fw-app` (otherwise `"beside"`) and the Controls move into the Controls bar, a row above the Display (below the Task drawer's bar): "Controls" (`aria-expanded`), which opens every group or closes them all, then one toggle per `.fw-section` (`aria-pressed`), named by its section label. Open groups lie over the top of the Display in a wrapping grid (the Display never resizes); Escape closes them, a click on the Display does not. Which are open is per Mode or Part tab, not State and not saved. A group whose Controls the current Task hides leaves the bar. The framework builds the bar (`controls-bar.js`); the Tool builds nothing for it. |
| `strip` | Controls \| Display, with the Tasks in a row across the bottom (the original v1 layout). When the Controls column would leave the Display narrower than `minDisplayWidth`, the Controls move into the Controls bar, as in `side`; the Tasks row stays at the bottom. |
| `banner` | The current Task is a banner above a full-width Display, the other Tasks compact steps beside it (a locked step says why it is locked); the Controls' sections sit side by side in a strip below the Display. In Standalone mode only the banner is absent. For wide Tools. |

**A Display never scrolls inside itself.** Whatever the layout, `.fw-displays` must hold its content without
overflow (its `scrollHeight` never exceeds its `clientHeight`), at 1366×768 and at the Tool's minimum Display
width, so nothing important sits below the fold. Let the main plots take the height that is left (flex) rather
than fixing tall heights, hide a plot's frame while it is switched off, and put secondary material (reading
guides, caveats, legends for rare states) in a collapsed note (`<details>`) or in the Controls column.
`tests/e2e/display-fit.spec.js` checks every Tool and Mode; add a new Tool to its list. Example:
`tools/least-squares/`.

**Display text is at least 13 px.** `--fw-plot-font-size` (13 px) is the floor for all text drawn in a Display,
canvas, SVG and Plotly alike: tick labels, captions, legends, readouts. Read it with `plotTheme()` or
`themeVars(el, { size: '--fw-plot-font-size' })` and draw at that size or larger; don't hard-code a smaller
one. The floor is for the size as shown: SVG or canvas drawn in its own units and scaled to the Display (a
`viewBox`, a native-resolution screen) must come out at 13 CSS px or more at 1366×768. **Exempt artwork:**
a picture that scales with the Display and whose printed labels are not what the student reads, such as
bench-scope's front panel, is marked with the `data-fw-artwork` attribute; text inside it is not held to the
floor. `tests/e2e/display-fit.spec.js` checks every Tool and Mode, and the Activities, at 1366×768: no visible
DOM or canvas text in `.fw-displays` under 12 px outside `[data-fw-artwork]`. Examples: `tools/least-squares/`
(canvas), `tools/bench-scope/panel.js` (the exemption).

In every layout a locked Task says which Task unlocks it, and each Part tab carries a progress badge ("1/3"),
filled once the Part is complete; the tab's accessible name reads it as "(1 of 3 Tasks done)".
