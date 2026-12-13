# 10: UI mockup of the Quadrupole Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Quadrupole Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** whether the x–y cross-section sits beside or above the z side view; whether the Gaussian cloud is stepped (quad 1, quad 2) or animated through; how the single / pair lattice and the spacing d are chosen; and how the overall focal point and the 1/f = d/f² comparison are marked.

**Decisions needed from the instructor:**

- **Variant:** A (cross-section beside, stepped), B (stacked, animated with the time Controls) or C (filmstrip, scrubbed; its Controls column scrolls at 768 px).
- **Lattice choice:** one list (A), Single | Pair plus F | D (B), or four buttons (C)?
- **Overall focal point:** with an equal-|f| FD or DF pair the x and y foci land at f²/d − f and f²/d + f past quad 2, not at one point. Should "overall focal point" mean their mean (f²/d, which the mockup checks), the two foci reported separately, or a distance from the principal planes?

**Blocked by:** None (can start immediately)

**Status:** done

- [x] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [x] Every Display listed for the Quadrupole Mode in the spec appears, with stand-in data that moves when the Controls change
- [x] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [x] The mockup is marked as a prototype and is not linked from any listing
- [x] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [x] After approval, the prototype moves to the throwaway branch `prototype/accelerators-quadrupole` and is deleted from `accelerators`

## Answer

**Approved (2026-12-12): variant D**, built during the review from the instructor's picks (see the review-round comments below). The decisions are written into the spec (Quadrupole Mode, State, mockup scope) and ticket 11.

- **Layout:** B's: the side view across the top. Under it, C's side-by-side cross-sections cut to two: **Entrance** (held for comparison) and **Cursor**. A focal-check strip under both.
- **Cloud motion:** B's animation (Play / Pause / Reset, speed, Run to end, slowing inside each quad), with **Back / Step** beside Play (not auto-pausing) and C's cursor control (a z slider, or drag the cursor on the side view). Dragging quad 2 to set d is not kept.
- **Stops:** Entrance, Quad 1, Quad 2, x focus, **Strong focus (f²/d)**, y focus, the strong-focus stop in green. The strong-focusing point had to be a stop so the point comes across.
- **Lattice:** B's Single | Pair plus Quad 1 F | D, with a d slider.
- **Overall focal point:** f²/d past quad 2. There the beam is round and about d/f of its entrance size (the exit angle is the same in both planes), which is the smallest it gets in both planes at once. The x and y foci are still shown and published.
- **Focal check:** B's bracket from Q2 to f²/d on the side view, plus A's strip (x and y foci, their mean, f²/d with a ✓, and σx, σy at f²/d against the entrance).
- The prototype is kept on `prototype/accelerators-quadrupole` and removed from `accelerators`.

## Comments

**Mockup built (awaiting review).** File `tools/accelerators/quadrupole.prototype.html` on branch `prototype/accelerators-quadrupole` (self-contained apart from the v1 theme CSS; not linked from any listing; marked PROTOTYPE in the header). Open it with `node scripts/static-server.js 4173` and `http://localhost:4173/tools/accelerators/quadrupole.prototype.html?variant=A` (or `B`, `C`), or switch with the bar at the bottom left or ← →.

All variants share the Controls column (particle picker, Relativity toggle off by default, K with p, v/c and K/mc² readouts, g, ℓ and the f = p/(qgℓ) readout, the lattice and d), the v > c badge over the Displays (try e⁻ at 50 MeV, Relativity off), the x–y cross-section (pole tips with N/S that swap for a negative particle, field lines, the Gaussian cloud, force arrows inside a quad) and the side view along z (pole pieces, 2σ x and y envelopes, beam pipe, x and y foci, the f²/d point as a green ring). Stand-in physics: thin lenses, a 4 mm, 0.25 mrad Gaussian cloud.

- **A, Beside, stepped:** cross-section beside the side view. The cloud is stepped with Back / Step / Reset through a list of stops (entrance, quad 1, quad 2, x focus, y focus). Lattice from one list (Single F, Single D, Pair FD, Pair DF). The focal check sits in a strip under both Displays.
- **B, Stacked, animated:** side view on top, cross-section below. Play / Pause / Reset, speed and Run to end move the cloud along z, slowing inside each quad so the arrows can be read; a cursor tracks it on the side view. Lattice as Single | Pair plus quad 1 F | D. The focal check is drawn on the side view as a bracket from Q2 to f²/d, with a card beside the cross-section.
- **C, Filmstrip, scrubbed:** side view on top, a row of small cross-sections (entrance, quad 1, quad 2, cursor) below. No time Controls: a z slider, or drag the cursor on the side view; dragging quad 2 sets d. Lattice as four buttons F | D | FD | DF. The focal check is in the Controls column (which then scrolls at 768 px high).

**Physics point for the review:** for a parallel beam through an FD (or DF) pair with equal |f|, the x and y foci are not at the same place: they land f²/d − f and f²/d + f past quad 2, so their mean is f²/d. The mockup marks both foci and checks their mean against 1/f_total = d/f². The spec's "overall focal point" needs a choice: this mean, the two separate foci, or the distance from the principal planes.

Checked with Playwright at 1366×768 in every variant (default, after stepping / playing / scrubbing, single quad, electron): no Display scrolls, all Display text is at least 13 px, the v > c badge shows and clears with Relativity, ← → switch variants, no page errors. Mockups get no tests, so no test was committed.


**Review round 1: variant D (combined).** The instructor liked B's animation, C's side-by-side cross-sections (only entrance and cursor needed) and wanted the strong-focusing point among the steps. Settled: Back / Step buttons beside Play (not auto-pause); all six stops for a pair (entrance, quad 1, quad 2, x focus, strong focus at f²/d, y focus); the focal check as B's bracket on the side view plus A's strip under the Displays. D is now the default variant (`?variant=D`). Physics point it shows: after an equal-|f| pair the exit angle is the same in both planes, so at f²/d the cloud is round, at about d/f of its entrance size (the smallest it gets in both planes at once). The strip reports σx, σy there. That gives "overall focal point" the meaning f²/d, where the beam is round and smallest. Checked at 1366×768: no Display scrolls, Play / Step / Back work, no console errors.

**Review round 1, addition:** D also has C's cursor control: a z (cursor) slider in the Cloud section, and the cursor can be dragged along the side view. Both pause Play. (Dragging quad 2 to set d stays C-only.)
