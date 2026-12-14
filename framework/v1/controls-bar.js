// The Controls bar (framework v1): the narrow-frame home of a Tool's Controls (GLOSSARY.md).
//
// controlsBar(panel) -> HTMLElement | null
//   Built by the framework for each mounted Tool panel (Standalone mode, the Activity runner and
//   the Activity editor preview), from the Tool's .fw-tool > .fw-controls > .fw-section groups and
//   their .fw-section-label names; null when the panel has no such Controls or sits in the banner
//   layout, whose Controls are already a strip below the Display. The bar goes first in
//   .fw-tool and theme.css shows it only in the stacked form (data-tool-form="stacked" on .fw-app,
//   set by createFrame in tool-host.js); in the beside form the Controls column is unchanged.
//
//   The bar is a group named "Controls": a "Controls" button (aria-expanded) that opens every group,
//   or closes them all when every group is already open, then one toggle per group (aria-pressed),
//   named by its section label, that opens or closes just that group. While some groups but not all
//   are open, "Controls" shows the count ("1 of 5"). Open groups lie over the top of the Display, in
//   their usual order; a click on the Display closes nothing. Escape closes every group, and puts
//   focus back on the bar if it was inside a group that closed.
//
//   Which groups are open is view-only: not State, not saved, all closed on load. Each panel has its
//   own bar, so each Mode or Part tab keeps its own open groups while the page is open.
//
//   A group leaves the bar while it is hidden (the Tool hid the section) or, having Controls, shows
//   nothing besides its label and hints (a Task's hide list hid every Control in it, and nothing else
//   is there). When no group shows anything besides labels and hints, the whole bar goes. The bar watches the hidden
//   attributes under .fw-controls, so it follows Task changes on its own.

import { h } from './ui-kit.js';

let count = 0;

export function controlsBar(panel) {
  const tool = panel.querySelector('.fw-tool');
  const controls = tool?.querySelector(':scope > .fw-controls');
  const sections = controls ? [...controls.querySelectorAll(':scope > .fw-section')] : [];
  if (!sections.length || panel.closest('.fw-layout-banner')) return null;

  const n = ++count;
  if (!controls.id) controls.id = `fw-controls-${n}`;
  const chevron = h('span', { class: 'fw-controls-chevron', 'aria-hidden': 'true' }, '▸');
  const tally = h('span', { class: 'fw-controls-count' });
  const all = h('button', { type: 'button', class: 'fw-controls-all', 'aria-expanded': 'false', 'aria-controls': controls.id },
    chevron, h('strong', {}, 'Controls'), tally);
  const groups = sections.map((section, i) => {
    if (!section.id) section.id = `fw-controls-${n}-${i + 1}`;
    const name = section.querySelector(':scope > .fw-section-label')?.textContent.trim() || `Group ${i + 1}`;
    // Named as authored: the capitals are only a style (text-transform), which would change the name.
    const toggle = h('button', { type: 'button', class: 'fw-controls-group', 'aria-pressed': 'false',
      'aria-controls': section.id, 'aria-label': name }, name);
    const group = { section, toggle, open: false, shown: true, substantial: true };
    toggle.addEventListener('click', () => { group.open = !group.open; render(); });
    return group;
  });
  const el = h('div', { class: 'fw-controls-bar', role: 'group', 'aria-label': 'Controls' }, all, ...groups.map((g) => g.toggle));
  tool.prepend(el);

  const shown = () => groups.filter((g) => g.shown);
  all.addEventListener('click', () => {
    const every = shown().every((g) => g.open);
    for (const g of shown()) g.open = !every;
    render();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || !el.offsetParent || !groups.some((g) => g.open)) return;
    const holder = groups.find((g) => g.open && g.section.contains(document.activeElement));
    closeAll();
    e.preventDefault();
    if (holder) holder.toggle.focus();
  });

  function closeAll() {
    for (const g of groups) g.open = false;
    render();
  }
  function render() {
    const visible = shown();
    const open = visible.filter((g) => g.open).length;
    for (const g of groups) {
      g.toggle.hidden = !g.shown;
      g.toggle.setAttribute('aria-pressed', String(g.open));
      if (g.open) g.section.dataset.open = '';
      else delete g.section.dataset.open;
    }
    if (open) tool.dataset.controlsOpen = '';
    else delete tool.dataset.controlsOpen;
    all.setAttribute('aria-expanded', String(open > 0));
    chevron.textContent = open ? '▾' : '▸';
    tally.textContent = open && open < visible.length ? `${open} of ${visible.length}` : '';
    el.hidden = !groups.some((g) => g.substantial); // hint-only groups alone don't keep the bar
  }

  // A group with Controls is shown while it shows something besides its label and hints: a group
  // whose Controls a Task hides leaves the bar, one that still shows readouts beside them stays. A
  // group without Controls (a note on how to read the Display) stays unless the Tool hides it.
  function update() {
    for (const g of groups) {
      g.substantial = !g.section.hidden && [...g.section.children]
        .some((child) => !child.matches('.fw-section-label, .fw-hint') && showsContent(child));
      g.shown = g.substantial || (!g.section.hidden && !g.section.querySelector('.fw-control'));
      if (!g.shown) g.open = false; // a group that leaves the bar closes
    }
    render();
  }
  new MutationObserver(update).observe(controls, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  update();
  return el;
}

/** Whether el shows anything: it isn't hidden, and it is a Control, holds text of its own or holds
 *  an element that shows something. Hints inside it don't count. */
function showsContent(el) {
  if (el.hidden || el.matches('.fw-hint')) return false;
  if (el.matches('.fw-control') || !el.children.length) return true;
  if ([...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim())) return true;
  return [...el.children].some(showsContent);
}
