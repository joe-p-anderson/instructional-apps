# 14: Drag the movable mirror

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Interference Mode the student moves the mirror by grabbing it in the schematic and dragging, instead of using a side-panel slider. The gain is fine and fixed (about one fringe per 20 px), like turning a fine screw, while the mirror's drawn travel stays exaggerated. The pre-lab's counting prompt tells students to drag the mirror.

**Blocked by:** 11 (same Mode and pre-lab file; not a logical dependency)

**Status:** ready-for-agent

- [ ] Dragging the movable mirror changes Δd at about one fringe per 20 px, clamped to 0 to DD_MAX; the cursor shows it can be grabbed.
- [ ] The mirror is focusable and arrow keys move it in small steps; it has an accessible name and value.
- [ ] The Δd slider is gone; the Δd readout stays.
- [ ] The Control keeps id `dd`, so lock(), hide(), get() and set() work as before, and a locked mirror ignores the pointer and keys.
- [ ] The pre-lab counting prompt says to drag the mirror; the pre-lab runner test still passes, and the pre-lab e2e is updated if it drove the slider.
- [ ] Run the existing suites.
