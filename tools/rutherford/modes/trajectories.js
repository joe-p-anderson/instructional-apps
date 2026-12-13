// Rutherford Scattering Tool, Trajectories Mode: a placeholder until ticket 07 builds it (the
// point-nucleus model: fire projectiles at a nucleus and see how the impact parameter b sets the
// scattering angle θ and the closest approach r_min).
//
// Setup: { beam, target, K } (any; DEFAULTS below): the beam ('alpha'), target nucleus ('Au') and
//   K (MeV, about 0.5–100) the Mode will model. Ticket 07 adds the spec's model, frame, b and
//   zoom.
// State: mode ('trajectories'), beam, target, K.
// Controls: none yet. Displays: 'view', a note that the Mode is still to come.
// serialize() is { beam, target, K }; restore() ignores what it can't read.

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, section } from '../../../framework/v1/ui-kit.js';
import { BEAMS, ELEMENTS } from '../particles.js';
import { toolStyles } from '../draw.js';

export const id = 'trajectories';
export const title = 'Trajectories';
export const setupKeys = ['beam', 'target', 'K'];

const DEFAULTS = Object.freeze({ beam: 'alpha', target: 'Au', K: 5 });
const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  beam: { label: 'Beam', unit: '' },
  target: { label: 'Target nucleus', unit: '' },
  K: { label: 'Beam energy K (lab)', unit: 'MeV' },
};

const readBeam = (v) => (typeof v === 'string' && Object.hasOwn(BEAMS, v) ? v : null);
const readTarget = (v) => (typeof v === 'string' && Object.hasOwn(ELEMENTS, v) ? v : null);
const readK = (v) => (v !== null && v !== '' && Number(v) >= 0.5 && Number(v) <= 100 ? Number(v) : null);

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let values = {
    beam: readBeam(setup?.beam) ?? DEFAULTS.beam,
    target: readTarget(setup?.target) ?? DEFAULTS.target,
    K: readK(setup?.K) ?? DEFAULTS.K,
  };
  const getState = () => ({ mode: id, ...values });
  const root = h('div', { class: 'fw-tool rf-tool', 'data-tool': 'rutherford', 'data-mode': id },
    toolStyles(),
    h('div', { class: 'fw-controls' },
      section('Trajectories', h('p', { class: 'fw-hint' }, 'This Mode is still to come.'))),
    h('div', { class: 'fw-displays' },
      h('div', { class: 'fw-display rf-placeholder', 'data-display': 'view' },
        h('p', {}, 'Trajectories: fire projectiles at a point nucleus or a Thomson atom, and see how the impact parameter b sets the scattering angle θ and the closest approach. Coming in a later version.'))));
  container.append(root);

  return {
    state: { snapshot: getState, describe: () => structuredClone(STATE_INFO), onChange: (fn) => changes.on(fn) },
    controls: controlRegistry([]),
    displays: [{ id: 'view', label: 'Trajectories (to come)', snapshot: async () => '' }],
    serialize: () => ({ ...values }),
    restore(saved = {}) {
      values = {
        beam: readBeam(saved?.beam) ?? values.beam,
        target: readTarget(saved?.target) ?? values.target,
        K: readK(saved?.K) ?? values.K,
      };
      changes.emit(getState());
    },
    destroy() { changes.clear(); root.remove(); },
  };
}
