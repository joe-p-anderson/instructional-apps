// Framework v1: the animation timing loops a Tool's Displays share (DOM: requestAnimationFrame).
// They know nothing about Controls, locks, prefers-reduced-motion, page visibility or whether a
// Display is on screen: each Tool keeps its own handling of those, and stops its loop on unmount.
//
//   playLoop(tick, { maxDt = 0.1 }) -> { start(), stop(), running() }   open-ended motion: once
//       started, tick(dt, now) runs every animation frame, with dt the time in s since the last
//       frame, clamped to maxDt (0 on the first frame after start()), and now the frame's
//       timestamp. It ends when tick returns false or on stop(). start() while running restarts
//       it cleanly (a frame left pending from the earlier start never ticks). running() is true
//       from start() until it ends, during tick included. A tick that throws doesn't end it:
//       the error surfaces and the next frame still ticks.
//   playFor(seconds, { onFrame(f), onDone() }) -> { stop() }   a playback of fixed length: it
//       starts at once and calls onFrame(f) every animation frame, with f the fraction of
//       `seconds` elapsed (0 to 1) on wall-clock time (performance.now(), from the call), then
//       onDone() once f reaches 1, and ends. stop() ends it early without calling onDone. A slow
//       or hidden page changes only how smoothly it is shown, not its result.

export function playLoop(tick, { maxDt = 0.1 } = {}) {
  let frame = 0;
  let last = null;
  let generation = 0; // which start() is live; a stop() or a restart moves it on
  let live = false;
  const step = (now) => {
    const mine = generation;
    frame = 0;
    const dt = last == null ? 0 : Math.min(maxDt, (now - last) / 1000);
    last = now;
    let more = true; // a throwing tick runs on
    try {
      more = tick(dt, now) !== false;
    } finally {
      // Stopped or restarted inside tick: that call owns the loop now.
      if (mine === generation) {
        if (more) frame = requestAnimationFrame(step);
        else live = false;
      }
    }
  };
  const stop = () => { cancelAnimationFrame(frame); frame = 0; generation += 1; live = false; };
  return {
    start() { stop(); last = null; live = true; frame = requestAnimationFrame(step); },
    stop,
    running: () => live,
  };
}

export function playFor(seconds, { onFrame, onDone }) {
  const t0 = performance.now();
  const loop = playLoop(() => {
    const f = seconds > 0 ? Math.min(1, (performance.now() - t0) / (seconds * 1000)) : 1;
    onFrame(f);
    if (!loop.running()) return false; // stop() from inside onFrame: never onDone
    if (f < 1) return true;
    loop.stop();
    onDone();
    return false;
  });
  loop.start();
  return { stop: loop.stop };
}
