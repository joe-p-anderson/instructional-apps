# 14: Drag the movable mirror

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Interference Mode the student moves the mirror by grabbing it in the schematic and dragging, instead of using a side-panel slider. The gain is fine and fixed in µm per px (about one fringe per 20 px at 633 nm), like turning a fine screw, while the mirror's drawn travel stays exaggerated. The pre-lab's counting prompt tells students to drag the mirror.

**Blocked by:** 11 (same Mode and pre-lab file; not a logical dependency)

**Status:** resolved

- [x] Dragging the movable mirror changes Δd at a fixed gain in µm per px (about one fringe per 20 px at 633 nm), clamped to 0 to DD_MAX; the cursor shows it can be grabbed.
- [x] The mirror is focusable and arrow keys move it in small steps; it has an accessible name and value.
- [x] The Δd slider is gone; the Δd readout stays.
- [x] The Control keeps id `dd`, so lock(), hide(), get() and set() work as before, and a locked mirror ignores the pointer and keys.
- [x] The pre-lab counting prompt says to drag the mirror; the pre-lab runner test still passes, and the pre-lab e2e is updated if it drove the slider.
- [x] Run the existing suites.

## Comments

- Built (ae-14). The new `tools/aether/mirror-handle.js` is a transparent `role="slider"` element laid over the drawn mirror. It is still Control `dd`, so lock/hide/get/set work as before, and lock sets aria-disabled and takes it out of the tab order. The gain is fixed in length, not per fringe: 0.016 µm per px, which is one 632.8 nm fringe per about 20 px (about 12 px at 400 nm, 22 px at 700 nm). Drag is measured from where the pointer went down, with the pointer captured, because the drawn travel (about 36 px over 10 µm) is much shorter than the drag (625 px). Keys: arrows step 0.016 µm, Page Up/Down step 10 times that, Home/End go to 0 and DD_MAX. The side panel keeps the Δd readout plus a one-line hint.
- The pre-lab counting prompt and its hint now say to drag the mirror and read Δd under Movable mirror. There is a new runner unit test for this. The pre-lab e2e already found the mirror by role and name, so it needed no change.
- New e2e tests in aether-standalone.spec.js cover the drag gain and clamping, the cursor, the keys, and a locked or hidden mirror.
- 2026-12-02 (code review): the gain is fixed in µm per px, so "one fringe per 20 px" holds only at 633 nm; the wording above now says so. The e2e tests this ticket added to aether-standalone.spec.js were cut to one smoke test (a 200 px drag is about ten fringes at 632.8 nm and the Δd readout follows), to keep to the spec's e2e budget; there is no unit seam for the handle's pointer code. The handle's pointer, key and lock plumbing now comes from the shared `tools/aether/drag-control.js` (also used by the drum and the wind dial), with the same behaviour.

Done on branch `aether-revisit` (merge a2bbc0e); code-review fixes in merge `ae-review`.
