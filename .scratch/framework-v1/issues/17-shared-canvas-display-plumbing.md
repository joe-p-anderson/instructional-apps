# 17: Shared canvas Display plumbing and snapshots

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to build:** a framework v1 module, `framework/v1/canvas.js`, holding the canvas plumbing and Display snapshot helpers that seven Tools copy in their own `draw.js`, plus `toolStylesheet(url)` in `ui-kit.js`. Move every Tool onto them in one sweep, with no change to pixel output.

**Blocked by:** 15 (same branch, after it)

**Status:** resolved

Found in a cross-Tool review of `tools/` (2026-12-13). The snapshot half of ticket 15 was folded in here at triage (2026-12-13).

## Decisions (triage, 2026-12-13)

- **Additive, so it stays in v1:** a new module and a new `ui-kit.js` export change nothing that already exists, so ADR 0003 needs no new major folder.
- **Only the shared plumbing moves.** Tool-specific drawing stays in each Tool's `draw.js`: e.g. Accelerators' `niceStep` / `niceTicks` / `textPng` / `readoutLines`, Diodes' `prepOverlay` / `plotFrame` / `subText` / `plotText`, Phasors' `label` / `tipLabel` / `sideLabel`, Semiconductors' `text` / `subText`. Their differently shaped text helpers aren't rewritten onto the shared `label`.

## Shape

`framework/v1/canvas.js`:

- `prepCanvas(cv, background, { fallback = [480, 300] } = {}) -> { ctx, W, H }`: sizes the canvas to its box at `devicePixelRatio`, clears it, fills `background`, and returns a context in CSS px. A hidden canvas (a zero-size box) draws at `fallback` so a snapshot still has a picture. Diodes, Phasors and Semiconductors, whose copies take `colors`, call it with their background colour from `colors` and `{ fallback: [480, 360] }`. No wrappers.
- `redrawOnResize(el, draw) -> disconnect()`: a ResizeObserver.
- `fontOf(colors)` / `lineHeightOf(colors)`: the plot font, never below the 13 px Display text floor.
- `label(ctx, text, x, y, { color, font, align, baseline, W, pad })`: the four-Tool `label` (Accelerators, Æther, Muons, Rutherford): fillText kept inside `[pad, W − pad]` horizontally.
- `canvasSnapshot(cv, draw) -> async () => PNG data URL`: replaces every Tool's `snapshotOf`.
- `svgSnapshot(svg, draw, background) -> async () => PNG data URL`: Rutherford's, for an SVG drawn with literal colours.

`framework/v1/ui-kit.js`:

- `toolStylesheet(url)`: the `<link rel="stylesheet">` element, called as `toolStylesheet(new URL('./x.css', import.meta.url))`. It replaces `toolStyles()` in the `draw.js` files and in `aether/styles.js`, `diodes/styles.js`, `phasors/styles.js` and `semiconductors/styles.js`.

## Migration (one sweep)

`tools/{accelerators,aether,diodes,muons,phasors,rutherford,semiconductors}/draw.js` and the `styles.js` files above: remove each copy and import from `canvas.js` / `ui-kit.js`, renaming `snapshotOf` call sites to `canvasSnapshot`. Check each Tool's `prepCanvas` body against the shared one before swapping, since the copies may have drifted (e.g. which `colors` field is the background).

## Acceptance

- [x] `framework/v1/canvas.js` and `toolStylesheet` exist as above, with unit tests for what runs without a real canvas (e.g. `fontOf`'s 13 px floor, `label`'s clamping against a stub context).
- [x] No `draw.js` or `styles.js` keeps its own copy of these helpers.
- [x] Pixel output doesn't change: the visual and display-fit specs pass unchanged, and so do snapshots in Reports.
- [x] Its own commit, after ticket 15's, on the same branch.

## Done (2026-12-13)

- **Fallback sizes kept as they were**, so hidden-canvas snapshots don't change: the default is `[480, 360]` (what Accelerators, Æther, Muons, Diodes and Phasors drew at), Rutherford passes `[480, 300]` and Semiconductors `[640, 400]`. `prepCanvas` also returns `laidOut`, which Æther, Diodes, Phasors and Semiconductors read.
- **Phasors' `snapshotOf` and `redrawOnResize` were in `display.js`**, not `draw.js`; they moved too.
- `muons/draw.js`, `rutherford/draw.js` and the Diodes, Phasors and Semiconductors `styles.js` held nothing else and are gone. Linac's own `linac.css` link uses `toolStylesheet` as well.
- Not in scope, left as they are: Electrostatics' and Fourier's `toolStyles()` in their `plot.js`.
