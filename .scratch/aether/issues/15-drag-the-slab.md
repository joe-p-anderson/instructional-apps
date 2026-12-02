# 15: Drag the slab to turn it

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005). See the spec's Revision (2026-12-02) note.

**What to build:** In Michelson–Morley Mode the student can grab the slab and drag it round. On release it snaps to the nearest of the 16 marks, drawing fresh noise on arrival, just as Next mark does. Next mark stays as a button and the keyboard route.

**Blocked by:** 13 (same Mode; not a logical dependency)

**Status:** resolved

- [x] Dragging the slab rotates it with the pointer; on release it snaps to the nearest mark, and State's mark and θ update.
- [x] Arriving at a different mark draws fresh noise; releasing on the same mark does not.
- [x] While the reading Controls are locked (the prediction Task), the slab can't be dragged: the drag is gated by the Next mark Control (id `rotate`), or by a new Control the Activity locks alongside it.
- [x] Record, the dataset and Copy CSV are unchanged.
- [x] Run the existing suites.

## Comments

- Built: the slab canvas takes a pointer drag (within the ring of marks) and turns the slab by the pointer's change of angle about the slab's centre, so it turns from wherever it was grabbed. State's mark and θ move only on release, when the slab snaps to the nearest mark (`nearestMark` in mm-slab.js; `drawMMSlab` now returns the slab's centre and ring radius). Arriving at a new mark goes through the same `goTo` as Next mark (fresh noise, State change); releasing on the starting mark only redraws. Cursor grab/grabbing; `touch-action: none` on the slab canvas.
- The lock: the drag is gated by Next mark (`rotate`) being locked, so no new Control and no Activity change.
- Next mark is still the keyboard route; the slab canvas's label says it can be dragged or turned with Next mark.
- Tests: a unit test for the snap (tests/unit/aether/mm-slab.test.js); tests/e2e/aether-mm-slab.spec.js covers drag-and-snap, fresh noise vs. same mark (via the eyepiece snapshot), Record/CSV after a drag, and the Activity lock.
- 2026-12-02 (code review): tests/e2e/aether-mm-slab.spec.js was deleted: the spec allows only the three page e2e files, each written by the ticket that created its page. The snap is unit-tested (`nearestMark`, now with a turn back past mark 1); the lock is the in-lab e2e's (reading Controls locked until the prediction Task passes). `nearestMark` and the θ caption use the shared `wrap` (draw.js).

Done on branch `aether-revisit` (merge 7322bd9); code-review fixes in merge `ae-review`.
