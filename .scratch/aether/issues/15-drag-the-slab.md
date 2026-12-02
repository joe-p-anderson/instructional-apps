# 15: Drag the slab to turn it

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Michelson–Morley Mode the student can grab the slab and drag it round. On release it snaps to the nearest of the 16 marks, drawing fresh noise on arrival, just as Next mark does. Next mark stays as a button and the keyboard route.

**Blocked by:** 13 (same Mode; not a logical dependency)

**Status:** ready-for-agent

- [ ] Dragging the slab rotates it with the pointer; on release it snaps to the nearest mark, and State's mark and θ update.
- [ ] Arriving at a different mark draws fresh noise; releasing on the same mark does not.
- [ ] While the reading Controls are locked (the prediction Task), the slab can't be dragged: the drag is gated by the Next mark Control (id `rotate`), or by a new Control the Activity locks alongside it.
- [ ] Record, the dataset and Copy CSV are unchanged.
- [ ] Run the existing suites.
