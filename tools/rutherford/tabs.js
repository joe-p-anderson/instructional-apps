// Rutherford Scattering Tool: tabs inside one Display (DOM), after aether's readings.js plotPane:
// a tablist over panes that share one grid cell, the hidden ones only invisible (and inert), so
// every canvas keeps its size and a snapshot never changes with the tab. (Not the framework's
// createTabs, which is the frame's Mode tab row.)
//
//   displayTabs({ name, panes: [{ id, label, el }], onShow(id) }) -> { el, show(id), current() }
//     el      .rf-dtabs-box: the tablist (named `name`) over the panes; opens on the first pane
//     label   text or nodes for the tab (e.g. a name and a badge)
//     show(id) brings a pane forward (a tab press or arrow key does too) and calls onShow(id)

import { h } from '../../framework/v1/ui-kit.js';

let count = 0;

export function displayTabs({ name, panes, onShow = () => {} }) {
  const key = `rf-dtab-${++count}`;
  const tabs = new Map();
  const bodies = new Map();
  for (const p of panes) {
    tabs.set(p.id, h('button', { type: 'button', class: 'rf-dtab', role: 'tab', id: `${key}-${p.id}-tab`,
      'aria-controls': `${key}-${p.id}`, 'aria-selected': 'false', tabindex: '-1' }, p.label));
    bodies.set(p.id, h('div', { class: 'rf-dpane', role: 'tabpanel', id: `${key}-${p.id}`, 'aria-labelledby': `${key}-${p.id}-tab` }, p.el));
  }
  let now = panes[0].id;
  function show(id) {
    if (!tabs.has(id)) return;
    now = id;
    for (const [k, t] of tabs) {
      const on = k === id;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      bodies.get(k).toggleAttribute('data-hidden', !on);
      bodies.get(k).inert = !on;
    }
    onShow(id);
  }
  const ids = panes.map((p) => p.id);
  for (const [k, t] of tabs) {
    t.addEventListener('click', () => show(k));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const next = ids[(ids.indexOf(k) + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
      show(next);
      tabs.get(next).focus();
      e.preventDefault();
    });
  }
  const el = h('div', { class: 'rf-dtabs-box' },
    h('div', { class: 'rf-dtabs', role: 'tablist', 'aria-label': name }, ...tabs.values()),
    h('div', { class: 'rf-dpanes' }, ...bodies.values()));
  show(now);
  return { el, show, current: () => now };
}
