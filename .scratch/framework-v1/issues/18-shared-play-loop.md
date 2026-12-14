# 18: Shared play loop for animated Displays

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to decide:** Should framework v1 provide one animation loop that Tools use for Play / pause and ambient motion, instead of each writing its own `requestAnimationFrame` chain?

**Blocked by:** None

**Status:** needs-triage

Found in a cross-Tool review of `tools/` (2026-12-13).

**Per-Tool loops today:**

- `tools/phasors/time-controls.js`: Play advances t, one period per `PERIOD_SECONDS`; locking the Control pauses it.
- `tools/muons/live-player.js` and `exposure-player.js`.
- `tools/semiconductors/ambient.js`: its header says it follows "the Phasors and Fourier play loops", i.e. it was copied.
- `tools/diodes/flow.js`.
- `tools/rutherford/playback.js`: runs off `performance.now()`, so a slow or hidden page changes only how smoothly the playback is shown, not its result.
- Æther's `modes/fizeau.js` and `modes/medium.js`; Electrostatics `modes/electric-field.js`; Spacetime; Accelerators `controls.js`.

Each one tracks its own frame handle, last timestamp, start/stop and (sometimes) reduced-motion and lock behaviour.

To settle in triage:

- [ ] **Worth it?** A framework `playLoop({ tick(dt, now), onStop })` returning `{ start(), stop(), running }`, or accept per-Tool loops.
- [ ] **Shared behaviour:** clamp `dt` after a background tab, stop when the Tool unmounts, and decide what `prefers-reduced-motion` does (ambient motion off, user-started Play allowed?).
- [ ] **Lock:** should the loop know about Control locks, or stay a timing primitive that the Play Control wraps?
- [ ] **Migration:** which Tools move first. Phasors and Semiconductors are the simplest; Rutherford's fixed-length playback may stay a thin wrapper.
