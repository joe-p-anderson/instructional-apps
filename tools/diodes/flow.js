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

import { playLoop } from '../../framework/v1/play.js';

export function createFlow(redraw) {
  const media = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
  let speed = 0; let offset = 0;

  const still = () => Boolean(media?.matches);
  const loop = playLoop((dt) => { offset += speed * dt; redraw(); });
  function run() {
    const want = speed !== 0 && !still();
    if (want && !loop.running()) loop.start();
    if (!want && loop.running()) loop.stop();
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
