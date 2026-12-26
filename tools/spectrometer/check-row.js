// Spectrometer Tool: a step's goal, and the button Check with its answer in words (DOM). Both Modes put
// them in their head row (.sp-head).
//
//   checkRow({ step, check }) -> { control, els, showStep(), clear() }
//     step()     the step shown, { goal, why, verdict }; without a verdict it has no Check
//     check()    -> { ok, text }, the answer now
//     control    the Control 'check'. While the page hides it, its answer's line goes too
//     els        [goal, button, answer], in reading order
//     showStep() call it when the step changes: the goal's words, and no answer
//     clear()    call it when what was judged has changed

import { button, h } from '../../framework/v1/ui-kit.js';

export function checkRow({ step, check }) {
  const goal = h('p', { class: 'sp-goal' });
  const answer = h('p', { class: 'sp-answer', role: 'status', 'aria-label': 'Check' });
  const control = button({ id: 'check', name: 'Check', onHide: () => { clear(); showRow(); },
    onClick: () => {
      if (!step().verdict) return;
      const { ok, text } = check();
      answer.textContent = text;
      answer.toggleAttribute('data-ok', ok);
    } });
  const holder = h('div', {}, control.el); // hidden by the step; the Control's own hide is the page's
  function clear() { answer.textContent = ''; }
  function showRow() { holder.hidden = answer.hidden = !step().verdict || control.isHidden(); }
  function showStep() {
    const { goal: aim, why } = step();
    goal.replaceChildren(h('b', {}, 'Goal: '), `${aim} `, h('span', {}, why));
    clear();
    showRow();
  }
  return { control, els: [goal, holder, answer], showStep, clear };
}
