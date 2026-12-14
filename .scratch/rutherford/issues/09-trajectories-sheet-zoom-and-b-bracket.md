# 09: Trajectories: the sheet survives zoom, and b is set by dragging the bracket

Spec: .scratch/rutherford/spec.md

**Status:** resolved

**Blocked by:** none

**What to fix:**
- Zooming wipes a fired sheet. `setZoom()` in `tools/rutherford/modes/trajectories.js` sets `fired = null` for a sheet because the sheet spans the old view's b range, and every wheel tick counts, so the smallest scroll clears it.
- The b handle sits on a path that doesn't go through it. b is the asymptotic offset, so the path is at height b only far upstream. Once the view is zoomed in past about d (≈ 45 fm for 5 MeV α on Au), Coulomb bending has started before the projectile enters the view, and the path misses the blue disk at the left edge.

**Decisions (grilling, 2026-12-14):**
- [x] **Sheet on zoom:** any zoom change (buttons, wheel, pinch, `zoom` set through the Control or restore) refires the sheet for the new −zoom…+zoom range and draws it already finished, with no wavefront animation. A zoom while the wavefront is still flying jumps straight to the finished sheet for the new range. The single-shot behaviour is unchanged. Thomson sheets are integrated numerically: if wheel zooming stutters, coalesce the recompute to one per animation frame, but don't debounce it to idle.
- [x] **b bracket is the handle:** remove the blue disk (`.rf-b-handle` styling). The bracket (the vertical bar at `HANDLE_X` from the axis to b) gets a short horizontal tick at its top end, and that tick is the drag target, with an invisible hit area of about 44 × 44 px (an absolutely positioned element, still `aria-hidden`, mouse and touch only). Dragging sets b and the field live; releasing fires; lock and hide through the `b` Control work as now (locked: `not-allowed` cursor, dimmed tick). The dashed aiming line stays. The "b" label stays beside the bar.
- [x] Update the header comments in `trajectories.js` and `trajectory-view.js` (handle description; "zooming clears the sheet" → refires), and ticket 08's note if it is quoted in the spec.
- [x] **Tests (e2e, `tests/e2e/rutherford-standalone.spec.js`):** the drag test at about line 308 uses `.rf-b-handle`: keep the class on the new hit area, or update the locator. Add: fire a sheet, zoom out, and the sheet is still drawn (a view snapshot differs from an empty view, or expose a test hook) without pressing Fire again.

## Comments

Implemented on branch `rutherford-09-11-view-and-panel-fixes`.

- **Sheet on zoom:** `setZoom()` now marks a fired sheet as finished (`t0 = −∞`) instead of clearing it, so the next `draw()` integrates the sheet for the new range (cached per zoom, as before) and draws it whole. A wavefront in flight stops at its next frame. Measured in headless Chromium, one zoom step redraws a sheet in 3–16 ms for a point nucleus and 10–21 ms for a Thomson atom. That is too slow for a trackpad's wheel events, so the view gathers wheel events into one `onZoom` per animation frame (the + / − buttons stay immediate).
- **Handle:** the canvas draws the bracket's top end as a 4 px blue tick, ±9 px (dimmed to 40 % when locked; a plain ink end when the b Control hides the handle). `.rf-b-handle` is now a transparent 44 × 44 px target centred on it. Lock and hide redraw the view. The Controls hint now reads "or drag the blue end of the b bracket on the view; releasing fires".
- **Spec:** the Trajectories mockup-verdict lines (drag handle, sheet) are updated.
- **Tests (e2e):** the drag test also checks the target is at least 44 px and transparent. A new test fires a sheet, zooms out mid-flight and in twice, and reads the view's blue-tinted pixel count once after each zoom, then zooms by the wheel (about 16 000 for a finished sheet, about 1 000 early in a wavefront, about 600 for an empty view; the threshold is 5 000).
