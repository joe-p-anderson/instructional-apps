// Spectrometer Tool: the row of buttons that chooses a Mode's step (DOM). All are open from the start.
//
//   stepButtons({ steps, value, onChange }) -> Control 'step'
//     steps      { [key]: { title } }, in order; get() is a key, and set() ignores anything else
//     onChange   (key), when the step changes; choosing the current one does nothing

import { createControl } from '../../framework/v1/control.js';
import { h } from '../../framework/v1/ui-kit.js';

export function stepButtons({ steps, value, onChange }) {
  const keys = Object.keys(steps);
  const known = (key) => typeof key === 'string' && keys.includes(key);
  let current = known(value) ? value : keys[0];
  const buttons = keys.map((key, i) => h('button', { type: 'button', onclick: () => set(key) }, h('b', {}, String(i + 1)), ` ${steps[key].title}`));
  const show = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(keys[i] === current)));
  function set(key) {
    if (!known(key) || key === current) return;
    current = key;
    show();
    onChange(key);
  }
  show();
  return createControl({ id: 'step', label: 'Step', get: () => current, set,
    el: h('div', { class: 'sp-steps', role: 'group', 'aria-label': 'Step' }, buttons) });
}
