# 18: Shared play loop for animated Displays

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to build:** a framework v1 module, `framework/v1/play.js`, holding the two animation timing loops that Tools copy today: an open-ended dt-clamped loop (`playLoop`) and a fixed-length wall-clock playback (`playFor`). Move every such loop onto them in one sweep, with no change in behaviour.

**Blocked by:** None

**Status:** ready-for-agent

Found in a cross-Tool review of `tools/` (2026-12-13).

## Decisions (triage, 2026-12-14)

- **A thin timing primitive.** It's Accelerators' `playback` (`tools/accelerators/controls.js`) promoted as is. The loop knows nothing about Controls, locks, `prefers-reduced-motion`, page visibility or whether a Display is on screen: each Tool keeps its own handling of those, unchanged. Lock stays with the Play Control's `onLock` (as in Phasors), and stopping on unmount stays in each caller's `destroy()`.
- **Additive, so it stays in v1:** a new module changes nothing that already exists, so ADR 0003 needs no new major folder.
- **Two exports, paired by name:** `playLoop` for open-ended motion and `playFor` for a playback of fixed length. The name `playback` goes away with Accelerators' copy.
- **One sweep**, like ticket 17.
- No glossary term and no ADR: this is plumbing, not domain language, and it's easy to reverse.

## Shape

`framework/v1/play.js`:

- `playLoop(tick, { maxDt = 0.1 } = {}) -> { start(), stop(), running() }`: calls `tick(dt, now)` every animation frame, where `dt` is the time in seconds since the last frame, clamped to `maxDt` (0 on the first frame after `start()`), and `now` is the requestAnimationFrame timestamp. It ends when `tick` returns `false` or on `stop()`. `start()` while running restarts it cleanly: a frame left pending from the earlier start never ticks.
- `playFor(seconds, { onFrame(f), onDone }) -> { stop() }`: starts at once and calls `onFrame(f)` every animation frame, where `f` is the fraction of `seconds` elapsed (0 to 1) on wall-clock time (`performance.now()`). Once `f` reaches 1 it calls `onDone` and ends. `stop()` ends it early without calling `onDone`. A slow or hidden page changes only how smoothly it is shown, not its result.

## Migration (one sweep)

dt-clamped loops onto `playLoop`:

- `tools/phasors/time-controls.js`: Play.
- `tools/semiconductors/ambient.js` (`ambientLoop`) and the Join timeline in `tools/semiconductors/join-controls.js`.
- `tools/diodes/flow.js`.
- Æther `modes/fizeau.js` and `modes/medium.js`. Fizeau's loop ends itself when `v = 0` and no fringe slide is running: its tick returns `false`.
- Electrostatics `modes/electric-field.js`: its clamp is 3 frames of 16.67 ms. Convert it to seconds (`maxDt = 0.05`, with `frames = dt / 0.01667`) so the charge motion is unchanged. Its first frame stepped 1 frame where `playLoop` gives `dt = 0`, so step 1 frame when `dt` is 0.
- Accelerators `modes/{linac,cyclotron,synchrotron,quadrupole}.js`: import `playLoop` and remove `playback` from `controls.js` and its header comment.

Fixed-length playbacks onto `playFor`:

- `tools/rutherford/playback.js` (`playMeasurement`): a thin wrapper that maps `f` to hits shown (`hits[i] <= f * beamTime`).
- `tools/muons/exposure-player.js` (`playExposure`): a thin wrapper with `seconds = minutes * 60 / SPEEDUP`, mapping `f` to the simulated clock (`f * length`) and events shown.

Check each loop against the shared one before swapping, since the copies differ (e.g. whether the first frame ticks with `dt = 0`, and where `requestAnimationFrame` is re-requested relative to the tick).

## Not in scope

These aren't play loops of either shape. They stay as they are:

- Muons `live-player.js`: real-time trace generation, its 30 fps throttle and its on-screen gating.
- Muons `schematic.js` flights.
- Rutherford `modes/trajectories.js`.
- The redraw coalescing in Spacetime, Bench-scope and Least-squares.
- The one-shot tweens in Vernier and Least-squares.

## Acceptance

- [ ] `framework/v1/play.js` exists as above, with unit tests against a stubbed `requestAnimationFrame` and clock: the `dt` clamp, `0` on the first frame, `tick` returning `false` ends the loop, `stop()` / `running()`, restart while running, and `playFor` reaching `f = 1`, calling `onDone` once and never after `stop()`.
- [ ] No Tool listed above keeps its own requestAnimationFrame timing chain or a copy of `playback`.
- [ ] Behaviour doesn't change: the existing unit and e2e specs pass unchanged, including the reduced-motion specs for Diodes and Semiconductors.
- [ ] Its own commit.
