// Rutherford Scattering Tool: plays one Measurement as an animation (DOM timing only; drawing is
// the caller's).
//
//   playMeasurement({ length, beamTime, hits }, { onFrame(f, shown), onDone() }) -> { stop() }
//       length: the playback's length, s (the nature engine's playbackLength(beamTime)); hits:
//       hit times, s into the beam time, in order. Calls onFrame on every animation frame with
//       the fraction f of the Measurement done (0 to 1; the integrator's charge, the beam clock)
//       and the number of hits come out so far (the flashes), then onDone once f reaches 1.
//       stop() ends it early without calling onDone (the caller discards a stopped Measurement).
//
// The clock runs off performance.now(), so a slow or hidden page doesn't change the Measurement,
// only how smoothly it is shown.

export function playMeasurement({ length, beamTime, hits }, { onFrame, onDone }) {
  const t0 = performance.now();
  let frame = 0;
  let stopped = false;
  let shown = 0;
  const tick = (now) => {
    if (stopped) return;
    const f = Math.min(1, (now - t0) / (length * 1000));
    while (shown < hits.length && hits[shown] <= f * beamTime) shown += 1;
    onFrame(f, shown);
    if (f >= 1) { stopped = true; onDone(); return; }
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return { stop() { stopped = true; cancelAnimationFrame(frame); } };
}
