// Semiconductors Tool: the Controls Bulk and Junction share, so their ids, values and State
// entries are the same in both Modes (Activities never hide them).
//
// Controls (ids):
//   'view'   the Water/Textbook toggle, a radio group named "View" with radios "Water" and
//            "Textbook" (arrow keys move between them). get() is 'water' or 'textbook'; set(v)
//            takes either (anything else is ignored).
//   'pause'  the pause button, a toggle button named "Pause" (aria-pressed). get() is whether
//            the ambient animation is paused; set(true|false) pauses or resumes it.
//
// viewControls({ view, paused, onChange }) returns:
//   controls   { view, pause }, to spread into the Mode's controlRegistry
//   el         the 'View' section: the toggle, the pause button and, under prefers-reduced-
//              motion, a note that the animation is off
//   view(), paused()
//   state()    { view, paused } for the Mode's State (VIEW_STATE_INFO describes it)
//   serialize() { view, paused }
//   restore(saved)  sets what it can read without calling onChange: the Mode reports once after
// onChange({ view, paused }) runs after either changes.

import { createControl } from '../../framework/v1/control.js';
import { h, section } from '../../framework/v1/ui-kit.js';
import { prefersReducedMotion } from './ambient.js';

export const VIEWS = Object.freeze(['water', 'textbook']);
export const VIEW_STATE_INFO = {
  view: { label: 'View (water or textbook)', unit: '' },
  paused: { label: 'Animation paused', unit: '' },
};

let groups = 0; // radio-group names, unique per instance on a page

export function viewControls({ view: startView = 'water', paused: startPaused = false, onChange = () => {} } = {}) {
  let view = VIEWS.includes(startView) ? startView : 'water';
  let paused = Boolean(startPaused);
  let quiet = false;
  const report = () => { if (!quiet) onChange({ view, paused }); };

  // ── View toggle ──
  const name = `sc-view-${++groups}`;
  const radios = VIEWS.map((v) => h('input', { type: 'radio', name, value: v }));
  const viewEl = h('div', { class: 'sc-view-toggle', role: 'radiogroup', 'aria-label': 'View' },
    radios.map((r, i) => h('label', { class: 'sc-view-option' }, r, h('span', {}, i ? 'Textbook' : 'Water'))));
  const renderView = () => { for (const r of radios) r.checked = r.value === view; };
  const setView = (v) => {
    if (!VIEWS.includes(v)) return;
    view = v;
    renderView();
    report();
  };
  for (const r of radios) r.addEventListener('change', () => { if (r.checked) setView(r.value); });
  const viewCtl = createControl({ id: 'view', label: 'View', el: viewEl, get: () => view, set: setView });

  // ── Pause ──
  const btn = h('button', { type: 'button', class: 'fw-button sc-pause', 'aria-label': 'Pause' });
  const renderPause = () => {
    btn.setAttribute('aria-pressed', String(paused));
    btn.textContent = paused ? '▶ Resume' : '❚❚ Pause';
  };
  const setPaused = (v) => { paused = Boolean(v); renderPause(); report(); };
  btn.addEventListener('click', () => { if (!pauseCtl.isLocked()) setPaused(!paused); });
  const pauseCtl = createControl({ id: 'pause', label: 'Pause', el: btn, get: () => paused, set: setPaused });

  renderView();
  renderPause();

  const el = section('View', viewEl, btn,
    prefersReducedMotion() ? h('p', { class: 'fw-hint' }, 'Animation is off (reduced motion): surfaces are drawn still.') : null);

  return {
    controls: { view: viewCtl, pause: pauseCtl },
    el,
    view: () => view,
    paused: () => paused,
    state: () => ({ view, paused }),
    serialize: () => ({ view, paused }),
    restore(saved = {}) {
      quiet = true;
      try {
        if (VIEWS.includes(saved?.view)) setView(saved.view);
        if (typeof saved?.paused === 'boolean') setPaused(saved.paused);
      } finally {
        quiet = false;
      }
    },
  };
}
