# 16: Moving medium as a drifting aether

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** The Moving medium panels show what drag has to do with light's speed, with the student choosing which Models to look at.

- **Show/hide layout:** four toggle buttons, one per Model, each in that Model's colour when shown, replace the fixed row of four panels. Any mix can be shown, and at least one stays shown. One Model fills the width. Two or more tile two to a row in Model order (Stationary, Total drag, Fresnel, Lorentz/Einstein), so all four make a 2×2 grid. Every tile draws speeds on the same scale, so wavefront spacing and arrow sums compare across tiles.
- **Drawn in the lab frame only.** There is no viewpoint selector.
- **Aether arrows:** the aether is a continuum, drawn as scattered arrows that point along its drift and move with it. Arrow length is proportional to drift speed: none for Stationary, v for Total drag, and fv = (1 − 1/n²)v for Fresnel.
- **Water arrows:** the water's flow is drawn as drifting arrows in a different colour.
- **Arrow sum:** under each aether tile, stacked arrows show "light relative to the aether" (c/n) + "the aether's drift" = "light in the lab". This matches the Lorentz/Einstein tile's layout.
- **Water controls:** the signed v slider becomes a Water speed slider (0 to V_MAX, its ↻ reset at 0, so still water is one click away) plus a Reverse flow button that flips the direction. The n slider's ↻ reset goes to 1 (air) instead of water, while n still starts at water's value.
- **Prompts:** the in-lab Moving medium prompts ask how fast the aether drifts compared with the water.

**Prototype:** variant B of the throwaway mockup is the chosen design. It is on branch `prototype/aether-medium-mockup` (commit 8a41cc9); open `tools/aether/prototype-medium.html?variant=B` from that branch. Its other variants (A, C and D) were rejected. Use it as a picture of the layout and motion, not as code to copy.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The engine gives each Model's aether drift for n and v (no wind yet), as a 2-D vector with components along the light and across it (the across component is 0 until ticket 17). Node tests: Stationary 0, Total drag v, Fresnel (1 − 1/n²)v, none for Lorentz/Einstein, and Fresnel equal to Stationary at n = 1.
- [x] Four Model toggles show and hide tiles, at least one always shown. One shown tile is full width, and two or more tile two per row (four make a 2×2 grid). Each tile keeps its Display id (`stationary`, `total`, `fresnel`, `lorentz`).
- [x] The shown Models are a Control (State `shown`, the list of shown Model ids) that an Activity can set and lock. serialize()/restore() carry it, and restore ignores unknown ids and never leaves none shown.
- [x] No dots remain. The aether arrows and the water arrows are distinct colours. Each tile has a short key naming them, placed where it is read before the picture.
- [x] Water controls:
  - The v slider is a speed slider, 0 to V_MAX, whose ↻ reset goes to 0.
  - A Reverse flow button (a Control, id `reverse`) flips the flow, and its label or pressed state shows which way the water runs.
  - State `v` stays signed (+ along the light) with the same label and unit, so Setups, serialize()/restore() and the Activity still work. A negative Setup or restored v sets the speed and the reversed direction.
  - The n slider's ↻ reset goes to 1 (air); n still starts at the Setup's value (water by default).
  - The Activity runner test still passes.
- [x] Every moving thing (water arrows, aether arrows, wavefronts) advances by velocity × frame time, not velocity × total time. A change of v, n or the drift then changes motion only from that moment on, and nothing jumps.
- [x] The aether arrows' length follows the drift; as n → 1, Fresnel's shrink to nothing.
- [x] Each aether tile's arrow sum ends where the lab-speed arrow ended before.
- [x] Still no numbers, f or formula anywhere in the Mode.
- [x] The in-lab Moving medium prompts are reworded; the Activity runner test still passes.
- [x] Run the existing suites; no e2e for the panels.

## Comments

- 2026-12-02 (agent): Built. Engine `aetherDrift(m, n, v)` returns `{ along, across }` (m/s) or null for Lorentz/Einstein; `across` is 0 until ticket 17, and an aether Model's labSpeed is c/n + along. In the Mode, `shown` is State as text in Model order (`'stationary,total,fresnel,lorentz'`, all four by default) because framework State values are number/boolean/string; the `shown` Control and Setup also take a list, and `readShown` (exported, unit-tested) drops unknown ids, so a set or restore naming no Model is ignored. Control `v` is the 0 to V_MAX speed slider but reads and sets the signed v; `reverse` is a pressed-state toggle (get() is true when reversed) with a line under it saying which way the water runs. serialize() also carries `reverse`, so a still (v = 0) reversed flow restores reversed; a non-zero v's sign wins. Each moving thing (water arrows, aether arrows as a 2-D travel, wavefronts) integrates velocity × frame time per tile. Colours: water arrows teal `#0e7490`, aether arrows purple `#9333ea` (STYLE.medium). Arrow lengths in the water use one fixed px-per-c for every tile; the arrow sums scale c to the tile width, which is equal across tiles whenever two or more are shown. Prompts, both observation Questions, the Part notes and the Fizeau hint now ask how fast the aether drifts compared with the water. No new e2e (per the ticket); checked the panels by screenshot.
- 2026-12-02 (code review): the pressed toggles' text colour and the mirror handle's hover now use `--fw-*` theme variables, not fixed colours.

Done on branch `aether-revisit` (merge 6507aa3); code-review fixes in merge `ae-review`.
