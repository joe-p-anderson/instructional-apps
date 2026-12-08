// Diodes Tool: the clock behind the moving current dots (schematic.js drawFlow). Runs an
// animation frame loop only while there is current to show and the viewer has not asked for
// reduced motion; the dots are drawn on an overlay canvas, so the schematic itself stays still.
//
//   createFlow(redraw) -> flow
//     flow.set(speed)   units per second (schematic.js flowSpeed); 0 stops the loop
//     flow.offset()     how far the dots have moved, in units
//     flow.still()      the viewer prefers reduced motion: draw still arrows instead
//     flow.dir()        1 or −1, the current's direction along its path
//     flow.destroy()
//   redraw() is called on every frame while moving, and when reduced motion is switched.

export function createFlow(redraw) {
  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let speed = 0; let offset = 0; let raf = null; let last = null;

  const still = () => Boolean(media?.matches);
  function tick(t) {
    if (last != null) offset += (speed * Math.min(0.1, (t - last) / 1000));
    last = t;
    redraw();
    raf = requestAnimationFrame(tick);
  }
  function run() {
    const want = speed !== 0 && !still();
    if (want && raf == null) { last = null; raf = requestAnimationFrame(tick); }
    if (!want && raf != null) { cancelAnimationFrame(raf); raf = null; }
  }
  const onMedia = () => { run(); redraw(); };
  media?.addEventListener?.('change', onMedia);

  return {
    set(s) { speed = Number.isFinite(s) ? s : 0; run(); },
    offset: () => offset,
    still,
    dir: () => (speed < 0 ? -1 : 1),
    destroy() {
      speed = 0; run();
      media?.removeEventListener?.('change', onMedia);
    },
  };
}
