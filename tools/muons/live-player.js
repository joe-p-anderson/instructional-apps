// Muon Time Dilation Tool: plays the live view in real time (DOM timing only; the traces are
// ./live.js's and the drawing the caller's).
//
//   PERSIST_S                       the phosphor's persistence (s): a trace fades as exp(−age/0.1 s)
//   playLive(el, { setup, onTrace, draw }) -> { start(), stop(), destroy() }
//       while started, and only while `el` is on screen and the page is visible, reads the trace
//       stream a frame at a time for setup() → { site, layers }, calls onTrace(trace) for each new
//       one and draw(traces, now) (the traces still glowing, now in seconds) about 30 times a
//       second. Hidden, scrolled away or stopped, it schedules nothing; coming back it carries on
//       from the present (it doesn't catch up on the traces it missed). stop() drops the traces.
//
// The mockup's verdict: real time at the through-going rate, short persistence.

import { liveTraces } from './live.js';

export const PERSIST_S = 0.1;
const FRAME_MS = 1000 / 30;
const KEEP_S = PERSIST_S * 5; // older traces have faded out
const MAX_SLICE_S = 0.25; // a long frame (a busy page) doesn't bring a burst of traces

export function playLive(el, { setup, onTrace, draw }) {
  let wanted = false; let onScreen = true; let frame = 0; let last = 0; let drawn = -Infinity;
  let traces = [];
  const visible = () => !globalThis.document?.hidden;
  const sec = (ms) => ms / 1000;

  function tick(nowMs) {
    frame = 0;
    if (!wanted || !onScreen || !visible()) return;
    const now = sec(nowMs);
    if (now > last) {
      const { site, layers } = setup();
      const fresh = liveTraces({ site, layers, from: Math.max(last, now - MAX_SLICE_S), to: now, random: Math.random });
      last = now;
      fresh.forEach(onTrace);
      traces = traces.filter((tr) => now - tr.wall < KEEP_S).concat(fresh);
    }
    if (nowMs - drawn >= FRAME_MS - 2) { drawn = nowMs; draw(traces, now); }
    frame = requestAnimationFrame(tick);
  }
  function wake() {
    if (frame || !wanted || !onScreen || !visible()) return;
    last = sec(performance.now());
    frame = requestAnimationFrame(tick);
  }
  function sleep() { if (frame) cancelAnimationFrame(frame); frame = 0; }
  const onVisibility = () => (visible() ? wake() : sleep());
  globalThis.document?.addEventListener('visibilitychange', onVisibility);
  const observer = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => { onScreen = entries.some((e) => e.isIntersecting); if (onScreen) wake(); else sleep(); })
    : null;
  observer?.observe(el);

  return {
    start() { wanted = true; wake(); },
    stop() { wanted = false; sleep(); traces = []; },
    destroy() { wanted = false; sleep(); observer?.disconnect(); globalThis.document?.removeEventListener('visibilitychange', onVisibility); },
  };
}
