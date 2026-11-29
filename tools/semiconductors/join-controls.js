// Semiconductors Tool, Junction Mode: the join timeline's Controls (ticket 07). The slabs start
// apart or joined; Join brings them together (and, pressed again, separates them), which enables
// the timeline: a play/pause button and a scrubber over the normalised time τ ∈ [0, 1] since the
// join. The timeline's play loop is its own (one requestAnimationFrame chain per instance),
// separate from the ambient ripple loop (ambient.js), and driven only by τ.
//
// Controls (ids):
//   'join'   a toggle button named "Join" (aria-pressed). get() is whether the slabs are joined;
//            set(true) joins them at τ = 0, set(false) separates them (stops play, τ = 0).
//   'play'   a toggle button named "Play the join" (aria-pressed). get() is whether it is playing;
//            set(true|false) plays or pauses. Play advances τ to 1 over PLAY_SECONDS and stops
//            there; from τ = 1 it starts again at 0. Under prefers-reduced-motion it does not
//            animate: each press steps τ to the next quarter (from 1, back to 0). It never runs
//            while the page is hidden (it pauses), and locking it pauses it.
//   'tau'    the scrubber, a slider named "Time since joining τ", 0 to 1 (arrow keys step 0.01,
//            Home and End jump); get() is τ, set(v) sets it (clamped) and pauses play.
//   'play' and 'tau' sit in one fieldset that is disabled until the slabs are joined; apart, τ
//   stays 0 whatever is set.
//
// joinControls({ joined, tau, onChange }) returns:
//   controls   { join, play, tau }, to spread into the Mode's controlRegistry
//   el         the 'Join' section
//   joined(), tau(), playing()
//   state()    { joined, tau } for the Mode's State (JOIN_STATE_INFO describes it)
//   serialize() { joined, tau }
//   restore(saved)  pauses, then sets what it can read (a boolean joined, a finite tau) without
//                   calling onChange: the Mode reports once afterwards
//   destroy()  cancels play and stops listening; after it nothing calls onChange
// onChange() runs after any change to joined or τ.

import { createControl } from '../../framework/v1/control.js';
import { h, section, slider } from '../../framework/v1/ui-kit.js';
import { prefersReducedMotion } from './ambient.js';

export const PLAY_SECONDS = 8; // real seconds from τ = 0 to τ = 1
export const JOIN_STATE_INFO = {
  joined: { label: 'Slabs joined (false: the n and p slabs apart)', unit: '' },
  tau: { label: 'Join timeline: normalised time τ since joining (0 just joined, 1 equilibrium)', unit: '' },
};

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const isFiniteNumber = (v) => typeof v === 'number' && Number.isFinite(v); // a number only, unlike draw.js readsAsNumber

export function joinControls({ joined: startJoined = true, tau: startTau, onChange = () => {} } = {}) {
  let joined = Boolean(startJoined);
  let tau = joined ? (isFiniteNumber(startTau) ? clamp01(startTau) : 1) : 0;
  let frame = null; let last = null;
  let destroyed = false;
  let quiet = false; // while setting the scrubber from here, so its onChange does not echo
  let silent = false; // during restore
  const report = () => { if (!destroyed && !silent) onChange(); };

  // ── Join ──
  const joinBtn = h('button', { type: 'button', class: 'fw-button sc-join', 'aria-label': 'Join' }, 'Join');
  const renderJoin = () => {
    joinBtn.setAttribute('aria-pressed', String(joined));
    joinBtn.classList.toggle('fw-button-primary', !joined);
    timeline.disabled = !joined;
    hint.innerHTML = joined
      ? 'Joined. Play or scrub τ to watch the junction form; press Join again to separate the slabs.'
      : 'The n and p slabs apart: the same material, so <i>E</i><sub>c</sub> and <i>E</i><sub>v</sub> line up, but their water tables differ.';
  };
  function setJoined(v) {
    const on = Boolean(v);
    stop();
    if (on !== joined) { joined = on; setTauQuiet(0); }
    renderJoin();
    report();
  }
  joinBtn.addEventListener('click', () => { if (!joinCtl.isLocked()) setJoined(!joined); });
  const joinCtl = createControl({ id: 'join', label: 'Join', el: joinBtn, get: () => joined, set: setJoined });

  // ── The scrubber ──
  const scrub = slider({ id: 'tau', name: 'Time since joining τ', min: 0, max: 1, step: 0.01, decimals: 2,
    value: tau, reset: 0, onChange: (v) => {
      if (quiet) return;
      stop();
      if (!joined) { setTauQuiet(0); return; }
      tau = clamp01(v);
      report();
    } });
  function setTauQuiet(v) {
    tau = clamp01(v);
    quiet = true;
    try { if (Math.abs(scrub.get() - tau) > 1e-12) scrub.set(tau); } finally { quiet = false; }
  }

  // ── Play ──
  const playBtn = h('button', { type: 'button', class: 'fw-button sc-play', 'aria-label': 'Play the join', 'aria-pressed': 'false' });
  const playing = () => frame !== null;
  const renderPlay = () => {
    playBtn.setAttribute('aria-pressed', String(playing()));
    playBtn.textContent = playing() ? '❚❚ Pause' : '▶ Play';
  };
  function tick(ts) {
    frame = requestAnimationFrame(tick);
    const dt = last == null ? 0 : Math.min((ts - last) / 1000, 0.1);
    last = ts;
    if (!(dt > 0)) return;
    setTauQuiet(tau + dt / PLAY_SECONDS);
    if (tau >= 1) stop();
    report();
  }
  function play() {
    if (destroyed || !joined || playing() || playCtl.isLocked()) return;
    if (prefersReducedMotion()) { // no animation: step to the next quarter
      setTauQuiet(tau >= 1 ? 0 : Math.min(1, Math.floor(tau * 4 + 1e-9) / 4 + 0.25));
      report();
      return;
    }
    if (tau >= 1) setTauQuiet(0);
    if (typeof document !== 'undefined' && document.hidden) return;
    last = null;
    frame = requestAnimationFrame(tick);
    renderPlay();
    report();
  }
  function stop() {
    if (!playing()) return false;
    cancelAnimationFrame(frame);
    frame = null;
    renderPlay();
    return true;
  }
  const pause = () => { if (stop()) report(); };
  const setPlaying = (on) => (on ? play() : pause());
  playBtn.addEventListener('click', () => { if (!playCtl.isLocked()) setPlaying(!playing()); });
  const playCtl = createControl({ id: 'play', label: 'Play the join', el: playBtn, get: playing, set: setPlaying,
    onLock: (locked) => { if (locked) pause(); } });

  const onVisibility = () => { if (document.hidden) pause(); };
  globalThis.document?.addEventListener?.('visibilitychange', onVisibility);

  const timeline = h('fieldset', { class: 'sc-timeline' }, h('legend', { class: 'sc-timeline-name' }, 'Join timeline'),
    playBtn, scrub.el);
  const hint = h('p', { class: 'fw-hint' });
  const el = section('Join', joinBtn, hint, timeline);
  renderPlay();
  renderJoin();

  return {
    controls: { join: joinCtl, play: playCtl, tau: scrub },
    el,
    joined: () => joined,
    tau: () => tau,
    playing,
    state: () => ({ joined, tau }),
    serialize: () => ({ joined, tau }),
    restore(saved = {}) {
      silent = true;
      try {
        stop();
        if (typeof saved?.joined === 'boolean') setJoined(saved.joined);
        if (joined && isFiniteNumber(saved?.tau)) setTauQuiet(saved.tau);
        if (!joined) setTauQuiet(0);
        renderJoin();
      } finally {
        silent = false;
      }
    },
    destroy() {
      destroyed = true;
      stop();
      globalThis.document?.removeEventListener?.('visibilitychange', onVisibility);
    },
  };
}
