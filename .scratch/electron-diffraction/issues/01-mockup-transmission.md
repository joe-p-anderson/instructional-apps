# 01: Mockup: Transmission Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Transmission Mode looks and behaves before it is built. Start from the spec's wireframe "Mockup 2: Transmission". Physics can be rough. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Flake view, detector and side view are linked: picking a spot updates all three.
- [x] Dragging the Flake rotates its spots, which leave fading arcs.
- [x] The number of Flakes steps through 1, 3, 10, 100 and 1000.
- [x] The voltage runs 2–5 kV and shrinks the pattern as it rises.
- [x] Every variant in the spec's open-points table can be switched on the page: layout, mosaic, spot trails and selected ring.
- [x] The instructor can judge whether 1 → 1000 Flakes reads as spots becoming rings, and whether the faint (20) shows on a projector.
- [x] The page is checked at laptop size and on a narrow screen.
- [x] The instructor confirms the bench tube's supply range (2–5 kV).
- [x] The prototype is committed on its own branch, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match.

## Answer

**Approved (2026-12-15).** Branch `prototype/electron-diffraction-transmission`, commit `c495f3f`. The spec's Transmission sections and tickets 07 and 08 are updated to match.

- **Side view:** a strip below the Flake view and detector (A).
- **Other Flakes:** a mosaic behind the selected Flake (A).
- **Spot trails:** fade over 5 s (A, but faster than the 14 s first shown). The six spots of a ring close it after a sixth of a turn. The picked spot's orange arc closes only on a quick full turn. Changing V clears the trails.
- **Picked spot, many Flakes:** its whole ring turns orange, and the spot keeps its circle (B).
- **Voltage:** 2–5 kV, confirmed as the bench tube's range.
- **(20):** kept faint and pickable. The engine computes its strength, and no Task relies on seeing it.
- **Rotation:** turns only the selected Flake. With several Flakes, blue circles mark its spots.
- **Brightness:** rescaled for each number of Flakes, and the page says so.
- **Share link:** restores which of the six spots is picked, not only its reflection.
- **Screen sizes:** checked at 1280 × 800 and 390 × 812.
