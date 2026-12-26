// The Spectrometer Tool's steps, for the specs that look at each step's layout.

/** How far the Mode on show scrolls inside itself, in px, once it has been laid out; ≤ 0 means it fits. */
export const modeOverflow = (page) => page.locator(':is(.sp-focus, .sp-condenser):visible').evaluate((el) => new Promise((done) => {
  requestAnimationFrame(() => requestAnimationFrame(() => done(Math.max(el.scrollHeight - el.clientHeight, el.scrollWidth - el.clientWidth))));
}));

/** Puts every part of a Focus and align instance in focus, with the eye to one side: the longest words. Leaves other Modes alone. */
export const focusWithEyeAside = (page, index) => page.evaluate(async (i) => {
  const { drawStart } = await import('/tools/spectrometer/engine.js');
  const instance = Object.values((window.toolHost ?? window.activityHost).instances)[i], { mode, seed, start } = instance.state.snapshot();
  if (mode === 'focus') instance.restore({ ...instance.serialize(), ...drawStart(seed, start).focus, eye: 1 });
}, index);

/** Every step of every Part of the open Activity, locked or not -> [{ at, over }]. */
export async function partOverflows(page) {
  const tabs = page.getByRole('banner').getByRole('tab'), found = [];
  for (let part = 0; part < Math.max(1, await tabs.count()); part += 1) {
    if (await tabs.count()) await tabs.nth(part).click();
    await focusWithEyeAside(page, part);
    const steps = page.getByRole('group', { name: 'Step' }).getByRole('button');
    for (let step = 0; step < await steps.count(); step += 1) {
      await steps.nth(step).evaluate((button) => { // a Task may lock the step: only the layout is looked at
        const locked = button.disabled;
        button.disabled = false;
        button.click();
        button.disabled = locked;
      });
      found.push({ at: `Part ${part + 1}, ${await steps.nth(step).textContent()}`, chosen: await steps.nth(step).getAttribute('aria-pressed'), over: await modeOverflow(page) });
    }
  }
  return found;
}
