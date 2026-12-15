# 04: Mockup: EBSD Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the EBSD Mode looks and behaves before it is built. Start from the spec's wireframe "Mockup 4: EBSD". Physics can be rough. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** wontfix

- [ ] Clicking a grain in the orientation map changes the band pattern.
- [ ] The voltage runs 10–30 kV and narrows the bands as it rises.
- [ ] Every variant in the spec's open-points table can be switched on the page: band labels, crystal cue and family switches.
- [ ] The page is checked at laptop size and on a narrow screen.
- [ ] The prototype is committed on its own branch, not merged into the Tool.
- [ ] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match.

## Answer

**Dropped (2026-12-15).** The Tool will have no EBSD Mode. Kikuchi lines and crystallography are too much for PHY 2300, for little payoff. The mockup was built but not ruled on point by point. It stays on branch `prototype/electron-diffraction-ebsd`, commit `ec7abc0`, in case a higher-level course wants it. The EBSD sections are gone from the spec, and ticket 14 is closed too.
