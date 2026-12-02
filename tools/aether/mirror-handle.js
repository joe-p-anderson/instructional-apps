// Aether Tool: the movable mirror's handle, Interference Mode's 'dd' Control. The mirror is drawn
// on the schematic's canvas; this is a transparent element laid over it that the student grabs.
//
//   mirrorHandle({ id = 'dd', name = 'Mirror displacement Δd', max, value = 0, onChange })
//     -> a v1 Control ({ id, label, el, get, set, lock, unlock, hide, show, ... }) plus place()
//   The value is Δd in µm, 0 to max.
//   el     .ae-mirror-handle: role="slider" named `${name} (µm)`, focusable, cursor grab. Append it
//          to the schematic's .fw-display (position: relative) and call place() after each draw.
//   place({ x, y, w, h })   puts the handle over the drawn mirror (canvas CSS px, centre and size)
//   Drag   left or right: Δd follows the pointer at UM_PER_PX µm per px from where the drag
//          began, a fine fixed gain like turning a fine screw (one fringe of 632.8 nm per about
//          20 px). The drawn travel is exaggerated and much shorter, so the mirror does not stay
//          under the pointer; the pointer is captured for the whole drag.
//   Keys   ←/↓ and →/↑ step by KEY_STEP (one pixel's worth); Page Down/Up by ten steps;
//          Home/End go to 0/max.
//   Locked: aria-disabled, out of the tab order, ignores pointer and keys; set() still applies.
//   Hidden: el.hidden. set(v) clamps, updates the aria value and calls onChange(v).

import { h } from '../../framework/v1/ui-kit.js';
import { clamp, tidy } from './draw.js';
import { dragControl } from './drag-control.js';

export const UM_PER_PX = 0.016; // µm of Δd per px dragged: λ/2 = 0.3164 µm at 632.8 nm in ~20 px
export const KEY_STEP = UM_PER_PX; // µm per arrow key

export function mirrorHandle({ id = 'dd', name = 'Mirror displacement Δd', max, value = 0, onChange = () => {} }) {
  let current = clamp(Number(value) || 0, 0, max);

  const el = h('div', {
    class: 'ae-mirror-handle', role: 'slider', tabindex: '0', 'aria-label': `${name} (µm)`,
    'aria-valuemin': '0', 'aria-valuemax': String(max), 'aria-orientation': 'horizontal',
  });

  function render() {
    el.setAttribute('aria-valuenow', String(current));
    el.setAttribute('aria-valuetext', `${current.toFixed(3)} µm`);
  }

  function set(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return;
    current = tidy(clamp(n, 0, max));
    render();
    onChange(current);
  }

  // Pointer: Δd from the drag's start, so it does not drift with the pointer's path.
  let start = null; // { x, dd }
  const ctl = dragControl({
    id, label: name, el, get: () => current, set,
    keys: {
      ArrowRight: () => current + KEY_STEP, ArrowUp: () => current + KEY_STEP,
      ArrowLeft: () => current - KEY_STEP, ArrowDown: () => current - KEY_STEP,
      PageUp: () => current + 10 * KEY_STEP, PageDown: () => current - 10 * KEY_STEP,
      Home: () => 0, End: () => max,
    },
    grab(e) {
      start = { x: e.clientX, dd: current };
      el.classList.add('ae-grabbed');
    },
    move(e) {
      const next = clamp(tidy(start.dd + (e.clientX - start.x) * UM_PER_PX), 0, max);
      if (next !== current) set(next);
    },
    release() { start = null; el.classList.remove('ae-grabbed'); },
  });
  render();

  function place({ x, y, w, h: ht }) {
    Object.assign(el.style, { left: `${x - w / 2}px`, top: `${y - ht / 2}px`, width: `${w}px`, height: `${ht}px` });
  }
  return Object.assign(ctl, { place });
}
