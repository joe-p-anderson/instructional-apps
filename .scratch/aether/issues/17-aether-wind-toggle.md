# 17: Aether wind and its direction

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** Moving medium gets an Aether wind toggle, off by default, and a direction dial for the lab's orientation relative to Earth's motion through the aether.

- **The wind:** turned on, Earth's motion E through the aether adds a lab-wide wind. E is in the plane of the picture, at angle ψ from the light's direction, at a fixed strength on its own exaggeration (Earth's speed is fixed, as in M–M). It changes each aether tile's drift as a vector:
  - Stationary: −E.
  - Fresnel: f·v (along the light) − (1 − f)E.
  - Total drag: unchanged at v, because Earth drags its aether.
  - Lorentz/Einstein: no aether, so nothing changes.
- **Arrows and speeds:** the aether arrows point along the full 2-D drift. Light's lab speed, the wavefronts and the arrow sum use the drift's component along the light.
- **The dial:** shows the tube with the light's direction fixed, Earth's motion as an arrow at ψ, and the wind as a dashed arrow opposite. The student drags round the dial to turn it. Changing ψ only turns the aether arrows' direction of travel: nothing jumps (ticket 16's frame-time motion).
- **Fizeau's loop:** why the loop cancels the wind is left to an Activity Task and is not shown in the Tool. The Tool carries no note about it.

**Prototype:** variant B of the throwaway mockup, on branch `prototype/aether-medium-mockup` (commit 8a41cc9); open `tools/aether/prototype-medium.html?variant=B` from that branch. Its wind-speed slider is not wanted: the wind strength is fixed.

**Blocked by:** 16

**Status:** resolved

- [x] The engine's aether drift takes an optional wind (E, as a 2-D vector or a speed and an angle ψ). Node tests for each Model with the wind on, at ψ = 0, 90° and 180°:
  - Total drag unchanged;
  - Stationary is −E;
  - Fresnel's wind share is (1 − f)E, so at n = 1 it equals Stationary's;
  - Lorentz/Einstein is unchanged.
- [x] The toggle is a Control (State `wind`, boolean) and the dial is a Control (State `windAngle`, degrees, 0 = Earth moving along the light). An Activity can show, set and lock both. serialize()/restore() carry both.
- [x] The dial is focusable, arrow keys turn it in small steps, and it has an accessible name and value. When locked it ignores the pointer and keys. It is drawn greyed while the wind is off.
- [x] With the wind on, the Stationary tile has aether arrows, and Fresnel's turn toward the wind. Total drag's and Lorentz/Einstein's tiles do not change. The arrow sums and wavefront speeds follow the along-light component.
- [x] The dial and the tiles agree on direction: with Earth's arrow pointing up on the dial, the wind and the Stationary aether arrows point down. Screen y runs down, so flip y once at the drawing boundary.
- [x] Still no numbers in the Mode.
- [x] The in-lab Activity's Moving medium Part ends with an ungraded follow-up (recorded only): turn on the aether wind and turn the dial; which Models have a wind through the lab, and what would an experiment that turns with Earth see? The runner test still passes.
- [x] Run the existing suites.

## Comments

- 2026-12-02 (agent): Built. Engine: `earthVelocity(speed, ψ°)` gives E as `{ along, across }` (across + is to the light's left, y up); `aetherDrift(m, n, v, earth?)` and `labSpeed(m, n, v, earth?)` take it as an optional fourth argument, through one wind share per Model (Stationary 1, Fresnel 1 − f, Total drag and Lorentz/Einstein 0), so an aether Model's light still runs at c/n + along. In the Mode, E is drawn at a fixed 0.15c (E_SHOWN, as the mockup's default; no wind slider). Controls `wind` (a pressed-state button "Aether wind", like Reverse flow) and `windAngle` (a canvas dial with role slider, 0 to 359, arrow keys ±5°, Home to 0; drag points Earth at the pointer); both are Setup keys and in serialize()/restore(). Locked, the dial is aria-disabled, leaves the tab order and ignores pointer and keys. Off, the dial is greyed. Stationary's key drops "(none: at rest)" while the wind is on. y flips at the canvas boundary only (tick, drawPanel, dial). The Activity's explore Task gets a third, recorded-only text Question `wind` as the Part's last question (kept in the one Task, which the existing test requires). New e2e `tests/e2e/aether-medium.spec.js` covers the toggle, the dial's keys, drag, lock and serialize/restore; tiles checked by screenshot (Earth up on the dial → wind and Stationary arrows down).
- 2026-12-02 (code review): tests/e2e/aether-medium.spec.js was deleted: the spec forbids e2e for the Moving-medium panels and allows only the three page e2e files. Its dial geometry moved to unit tests: `wrapAngle` (whole degrees, wrapped to 0 to 359) and `dialAngle(dx, dy)` (the pointer's ψ, y flipped: up the screen is 90°), both exported from modes/medium.js. The dial's pointer, key and lock plumbing now comes from the shared `tools/aether/drag-control.js`. The engine's wind share is now a per-Model `wind(n)` entry in `MODELS`, beside `drag` and `mm`, instead of a switch.

Done on branch `aether-revisit` (merge 80d94ad); code-review fixes in merge `ae-review`.
