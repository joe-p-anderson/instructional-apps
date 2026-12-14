// Test fixture: a minimal Tool with a Log (ADR 0006). One Mode with a single State value, a
// "level" number box, and a "Log reading" button that logs { level, counts: [level, level + 1] }.
// "Delete last" removes the newest entry. The Log shows as a list so tests can read it.
import { defineTool, createEmitter } from '../../../framework/v1/tool.js';
import { controlRegistry, createControl } from '../../../framework/v1/control.js';
import { h } from '../../../framework/v1/ui-kit.js';

const FIELDS = { level: { label: 'Level', unit: 'V' }, counts: { label: 'Counts', unit: '' } };

function readable(e) {
  return e && typeof e === 'object' && typeof e.level === 'number'
    && Array.isArray(e.counts) && e.counts.every((n) => typeof n === 'number');
}

function mount(container, modeId, setup = {}) {
  let level = setup.level ?? 1;
  let entries = [];
  const state = createEmitter();
  const logged = createEmitter();
  const box = h('input', { type: 'number', 'aria-label': 'Level', value: String(level) });
  const list = h('ol', { 'aria-label': 'Log' });
  const render = () => list.replaceChildren(...entries.map((e) => h('li', {}, `${e.level}: ${e.counts.join(', ')}`)));
  box.addEventListener('change', () => { level = Number(box.value); state.emit({ level }); });
  const add = h('button', { type: 'button', onclick: () => {
    entries.push({ level, counts: [level, level + 1] }); render(); logged.emit();
  } }, 'Log reading');
  const remove = h('button', { type: 'button', onclick: () => { entries.pop(); render(); logged.emit(); } }, 'Delete last');
  container.append(h('div', { class: 'fw-displays' }, box, add, remove, list));
  const controls = controlRegistry([createControl({ id: 'level', el: box, get: () => level,
    set: (v) => { level = v; box.value = String(v); state.emit({ level }); } })]);
  return {
    state: { snapshot: () => ({ level }), describe: () => ({ level: { label: 'Level', unit: 'V' } }), onChange: state.on },
    log: {
      entries: () => structuredClone(entries),
      describe: () => structuredClone(FIELDS),
      onChange: logged.on,
      restore(saved) { entries = (Array.isArray(saved) ? saved : []).filter(readable).map((e) => structuredClone(e)); render(); logged.emit(); },
    },
    controls,
    displays: [],
    serialize: () => ({ level }),
    restore(saved) { level = saved.level ?? level; box.value = String(level); state.emit({ level }); },
  };
}

export default defineTool({ id: 'log-fixture', title: 'Log fixture',
  modes: [{ id: 'main', title: 'Main', setupKeys: ['level'] }], mount });
