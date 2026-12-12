// Particle Accelerators Tool: the Controls every Mode shares, with the same ids in each (DOM).
//
//   particlePicker({ value, onChange }) -> Control 'particle'      e⁻, p, d or α (a select)
//   relativityToggle({ value, onChange }) -> Control 'relativity'  off: Newtonian; on: relativistic
//   timeControls({ unit, speed, speedLabel, onPlay, onReset, onSpeed, onRunToEnd })
//       -> { el, controls, control(id), playing(), stop(), setUnit(unit) }   for every Mode:
//       'play' (one button that reads Play or Pause; get() is whether it is playing, set(bool)),
//       'reset' (button: stops and goes back to the start), 'speed' (slider) and 'runToEnd'
//       (button: the whole run at once). The speed slider reads `speedLabel` (default 'Speed')
//       in `unit` (gaps/s, turns/s, s, ×); speed: { min, max, value, step = 1, decimals = 0 },
//       where step is the slider's step and decimals the places its number box shows.
//       control(id) is one of the four by id. stop() shows Play again without calling onPlay.
//       setUnit(unit) changes the speed slider's unit: its label and the accessible names of the
//       slider, its number box and its reset button (the Cyclotron's turns/s ↔ RF cycles/s).
//   playback(tick, { maxDt = 0.1 }) -> { start(), stop(), running() }   the play loop: once
//       started, tick(dt, now) runs every animation frame (dt in s since the last frame, capped at
//       maxDt; 0 on the first; now is the frame's timestamp) until it returns false or stop().
//   cellTabs({ name, tabs: [[key, text], …], value, onChange(key), cls }) -> { el, get(), set(key),
//       button(key) }   the tabs of a tabbed Display cell (Linac, Cyclotron, Synchrotron): a
//       role="tablist" named `name` (classes 'acc-cell-tabs' and cls) of role="tab" buttons
//       (class 'fw-tab', data-tab = key) with aria-selected on the shown one. A click or set(key)
//       selects a tab and calls onChange(key). Not a Control: which tab shows is not State.
//   beamReadout() -> { el, update(beam) }   K (eV, SI prefix), K/mc², v/c and γ of a beam state
//       from the engine's kinematics; past c the v/c readout turns red (data-ftl="true") and the
//       badge "v > c: Newtonian model invalid" shows.
//   Readers for setup and restore() (each returns null for what it can't read):
//   readBool(v) -> true, false or null (the 'relativity' toggle and every other on/off)
//   readIn({ min, max })(v) -> v if it is a finite number in [min, max], else null

import { createControl } from '../../framework/v1/control.js';
import { button, h, metric, select, slider, toggle } from '../../framework/v1/ui-kit.js';
import { PARTICLES, PARTICLE_IDS } from './engine.js';
import { formatEnergy, formatNumber } from './format.js';

/** The particle picker. */
export function particlePicker({ value, onChange }) {
  return select({ id: 'particle', name: 'Particle', label: 'Particle',
    options: PARTICLE_IDS.map((id) => ({ value: id, label: `${PARTICLES[id].symbol} (${PARTICLES[id].name})` })),
    value, onChange });
}

/** The Relativity toggle. */
export function relativityToggle({ value, onChange }) {
  return toggle({ id: 'relativity', name: 'Relativity', label: 'Relativity', value, onChange });
}

export const readBool = (v) => (typeof v === 'boolean' ? v : null);
export const readIn = ({ min, max }) => (v) => (typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null);

/** Play / Pause, Reset, the speed slider and Run to end. */
export function timeControls({ unit, speed = { min: 1, max: 50, value: 5 }, onPlay = () => {}, onReset = () => {},
  onSpeed = () => {}, onRunToEnd = () => {}, speedLabel = 'Speed' }) {
  let playing = false;
  const playBtn = h('button', { type: 'button', class: 'fw-button acc-play' });
  const refresh = () => {
    const name = playing ? 'Pause' : 'Play';
    playBtn.textContent = playing ? '❚❚ Pause' : '▶ Play';
    playBtn.setAttribute('aria-label', name);
    playBtn.title = name;
  };
  const setPlaying = (v) => { playing = Boolean(v); refresh(); onPlay(playing); };
  playBtn.addEventListener('click', () => { if (!play.isLocked()) setPlaying(!playing); });
  const play = createControl({ id: 'play', label: 'Play', el: playBtn, get: () => playing, set: setPlaying });
  refresh();

  const reset = button({ id: 'reset', name: 'Reset', label: '↺ Reset', onClick: () => { playing = false; refresh(); onReset(); } });
  const runToEnd = button({ id: 'runToEnd', name: 'Run to end', label: '⏭ Run to end',
    onClick: () => { playing = false; refresh(); onRunToEnd(); } });
  const speedCtl = slider({ id: 'speed', label: speedLabel, unit, min: speed.min, max: speed.max, step: speed.step ?? 1,
    value: speed.value, decimals: speed.decimals ?? 0, onChange: onSpeed });

  const el = h('div', { class: 'acc-time' }, h('div', { class: 'acc-time-buttons' }, playBtn, reset.el, runToEnd.el), speedCtl.el);
  const controls = [play, reset, speedCtl, runToEnd];
  return {
    el,
    controls,
    control: (cid) => controls.find((c) => c.id === cid),
    playing: () => playing,
    stop() { playing = false; refresh(); },
    setUnit(u) {
      const name = `${speedLabel} (${u})`;
      const unitEl = speedCtl.el.querySelector('.fw-unit');
      if (unitEl) unitEl.textContent = ` (${u})`;
      speedCtl.el.setAttribute('aria-label', name);
      for (const input of speedCtl.el.querySelectorAll('input')) input.setAttribute('aria-label', name);
      const resetEl = speedCtl.el.querySelector('.fw-reset');
      if (resetEl) { const r = `Reset to ${speed.value} ${u}`; resetEl.setAttribute('aria-label', r); resetEl.title = r; }
    },
  };
}

/** The play loop: tick(dt, now) every animation frame until it returns false or stop(). */
export function playback(tick, { maxDt = 0.1 } = {}) {
  let frame = 0; let last = 0; let run = 0; // run: which start() the pending frame belongs to
  const step = (now) => {
    const mine = run;
    const dt = last ? Math.min(maxDt, (now - last) / 1000) : 0;
    last = now;
    frame = 0;
    const more = tick(dt, now) !== false;
    if (more && mine === run) frame = requestAnimationFrame(step);
  };
  return {
    start() { cancelAnimationFrame(frame); run += 1; last = 0; frame = requestAnimationFrame(step); },
    stop() { cancelAnimationFrame(frame); run += 1; frame = 0; },
    running: () => frame !== 0,
  };
}

/** The tabs of a tabbed Display cell. */
export function cellTabs({ name, tabs, value, onChange = () => {}, cls = '' }) {
  let current = value;
  const buttons = Object.fromEntries(tabs.map(([key, text]) => [key, h('button', { type: 'button', class: 'fw-tab', role: 'tab',
    'data-tab': key, onclick: () => set(key) }, text)]));
  const el = h('div', { class: `acc-cell-tabs ${cls}`.trim(), role: 'tablist', 'aria-label': name }, ...Object.values(buttons));
  const render = () => { for (const [key, b] of Object.entries(buttons)) b.setAttribute('aria-selected', String(key === current)); };
  function set(key) {
    if (!Object.hasOwn(buttons, key)) return;
    current = key;
    render();
    onChange(key);
  }
  render();
  return { el, get: () => current, set, button: (key) => buttons[key] };
}

/** K, K/mc², v/c and γ, with the v > c badge. */
export function beamReadout() {
  const K = metric({ name: 'K', label: '<i>K</i>', format: formatEnergy });
  const Kmc2 = metric({ name: 'K/mc²', label: '<i>K</i>/<i>mc</i>²', format: formatNumber });
  const beta = metric({ name: 'v/c', label: '<i>v</i>/<i>c</i>', format: formatNumber });
  const gamma = metric({ name: 'γ', label: 'γ', format: formatNumber });
  const betaValue = beta.el.querySelector('.fw-metric-value');
  const badge = h('div', { class: 'acc-ftl-badge', hidden: true }, 'v > c: Newtonian model invalid');
  const el = h('div', { class: 'acc-beam' }, K.el, Kmc2.el, beta.el, gamma.el, badge);
  return {
    el,
    update(s) {
      K.update(s.K); Kmc2.update(s.K_mc2); beta.update(s.beta); gamma.update(s.gamma);
      betaValue.dataset.ftl = String(s.fasterThanLight);
      badge.hidden = !s.fasterThanLight;
    },
  };
}
