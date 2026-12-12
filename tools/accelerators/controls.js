// Particle Accelerators Tool: the Controls every Mode shares, with the same ids in each (DOM).
//
//   particlePicker({ value, onChange }) -> Control 'particle'      e⁻, p, d or α (a select)
//   relativityToggle({ value, onChange }) -> Control 'relativity'  off: Newtonian; on: relativistic
//   timeControls({ unit, speed, onPlay, onReset, onSpeed, onRunToEnd })
//       -> { el, controls, playing(), stop() }   for Linac, Cyclotron, Synchrotron and Quadrupole:
//       'play' (one button that reads Play or Pause; get() is whether it is playing, set(bool)),
//       'reset' (button: stops and goes back to the start), 'speed' (slider, in `unit`: gaps or
//       turns per second; speed: { min, max, value, step = 1, decimals = 0 }) and 'runToEnd'
//       (button: the whole run at once).
//   beamReadout() -> { el, update(beam) }   K (eV, SI prefix), K/mc², v/c and γ of a beam state
//       from the engine's kinematics; past c the v/c readout turns red (data-ftl="true") and the
//       badge "v > c: Newtonian model invalid" shows.
//   readRelativity(v) -> true, false or null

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

export const readRelativity = (v) => (typeof v === 'boolean' ? v : null);

/** Play / Pause, Reset, the speed slider and Run to end. */
export function timeControls({ unit, speed = { min: 1, max: 50, value: 5 }, onPlay = () => {}, onReset = () => {},
  onSpeed = () => {}, onRunToEnd = () => {}, speedLabel = 'Speed' }) { // speedLabel: the Synchrotron's 'Plays in'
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
  return {
    el,
    controls: [play, reset, speedCtl, runToEnd],
    playing: () => playing,
    stop() { playing = false; refresh(); },
  };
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
