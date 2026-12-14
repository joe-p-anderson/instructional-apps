// Framework v1 UI kit Controls in a real browser: lock and unlock act on the Control's element
// itself when it is operable (a button() is its own element), not only on its descendants.
import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/framework/v1/authoring/encode-keys.html');
  await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.presses = 0;
    window.btn = kit.button({ id: 'go', name: 'Go', onClick: () => { window.presses += 1; } });
    document.body.append(window.btn.el);
  });
});

test('a locked button() is disabled and neither a click nor set() presses it', async ({ page }) => {
  const go = page.getByRole('button', { name: 'Go', exact: true });
  await go.click();
  expect(await page.evaluate(() => window.presses)).toBe(1);

  await page.evaluate(() => window.btn.lock());
  await expect(go).toBeDisabled();
  await go.dispatchEvent('click');
  await page.evaluate(() => window.btn.set());
  expect(await page.evaluate(() => [window.presses, window.btn.get()])).toEqual([1, 1]);

  await page.evaluate(() => window.btn.unlock());
  await expect(go).toBeEnabled();
  await go.click();
  expect(await page.evaluate(() => [window.presses, window.btn.get()])).toEqual([2, 2]);
});

test('button() and toggle() pass onLock and onHide through', async ({ page }) => {
  const seen = await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    const log = [];
    const b = kit.button({ id: 'b', onLock: (l) => log.push(`b lock ${l}`), onHide: (x) => log.push(`b hide ${x}`) });
    const t = kit.toggle({ id: 't', onLock: (l) => log.push(`t lock ${l}`), onHide: (x) => log.push(`t hide ${x}`) });
    b.lock(); b.hide(); t.lock(); t.show(); t.hide();
    return log;
  });
  expect(seen).toEqual(['b lock true', 'b hide true', 't lock true', 't hide true']);
});

// slider(): "Label (unit)", accessible names from the label, icon-only reset (shell-revision 07).
async function addSlider(page, opts) {
  await page.evaluate(async (o) => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.sl = kit.slider({ min: 0, max: 3, step: 0.01, ...o });
    document.body.append(window.sl.el);
  }, opts);
}

test('a slider shows its unit in parentheses and names its inputs from the label', async ({ page }) => {
  await addSlider(page, { id: 'amp', name: 'Va', label: 'V<sub>a</sub>', unit: 'V', value: 1 });
  await expect(page.locator('.fw-control-name')).toHaveText('Va (V)');
  await expect(page.getByRole('slider', { name: 'Va (V)', exact: true })).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Va (V)', exact: true })).toBeVisible();
});

test('a slider with only an HTML label takes its accessible name from the label, not the id', async ({ page }) => {
  await addSlider(page, { id: 'v', label: '<i>v</i>/<i>c</i>', value: 0 });
  await expect(page.getByRole('slider', { name: 'v/c', exact: true })).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'v/c', exact: true })).toBeVisible();
});

test('the reset is an icon named "Reset to <default> <unit>", disabled at the default', async ({ page }) => {
  await addSlider(page, { id: 'amp', name: 'Va', unit: 'V', value: 1, reset: 0.25 });
  const reset = page.getByRole('button', { name: 'Reset to 0.25 V', exact: true });
  const box = page.getByRole('spinbutton', { name: 'Va (V)', exact: true });
  await expect(reset).toHaveText('↻');
  await expect(reset).toHaveAttribute('title', 'Reset to 0.25 V');
  await expect(reset).toBeEnabled();

  await reset.click();
  await expect(box).toHaveValue('0.25');
  await expect(reset).toBeDisabled();

  await box.fill('2');
  await box.press('Enter');
  await expect(reset).toBeEnabled();
  await page.evaluate(() => window.sl.set(0.25));
  await expect(reset).toBeDisabled();
});

test('unlocking a slider at its default leaves the reset disabled', async ({ page }) => {
  await addSlider(page, { id: 'amp', name: 'Va', unit: 'V', value: 0.25, reset: 0.25 });
  const reset = page.getByRole('button', { name: 'Reset to 0.25 V', exact: true });
  await page.evaluate(() => { window.sl.lock(); window.sl.unlock(); });
  await expect(page.getByRole('slider', { name: 'Va (V)', exact: true })).toBeEnabled();
  await expect(reset).toBeDisabled();
  await page.evaluate(() => window.sl.set(1));
  await expect(reset).toBeEnabled();
});

test('a slider is a group named like its inputs, so its reset can be found by role', async ({ page }) => {
  await addSlider(page, { id: 'amp', name: 'Va', unit: 'V', value: 1, reset: 0.25 });
  await expect(page.getByRole('group', { name: 'Va (V)', exact: true })
    .getByRole('button', { name: 'Reset to 0.25 V', exact: true })).toBeEnabled();
});

test('a slider with valueText names a special position: the box and the range read that text there', async ({ page }) => {
  await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.sl = kit.slider({ id: 'N', name: 'N', min: 0, max: 4, step: 1, decimals: 0, value: 3,
      valueText: (v) => (v === 4 ? '∞' : undefined) });
    document.body.append(window.sl.el);
  });
  const range = page.getByRole('slider', { name: 'N', exact: true });
  const box = page.getByRole('spinbutton', { name: 'N', exact: true });
  await expect(box).toHaveValue('3');
  await expect(range).not.toHaveAttribute('aria-valuetext');

  await range.focus();
  await range.press('ArrowRight');
  expect(await page.evaluate(() => window.sl.get())).toBe(4);
  await expect(range).toHaveAttribute('aria-valuetext', '∞');
  await expect(box).toHaveAttribute('aria-valuetext', '∞');
  await expect(box).toHaveAttribute('placeholder', '∞');
  await expect(box).toHaveValue('');

  await box.fill('2');
  await box.press('Enter');
  expect(await page.evaluate(() => window.sl.get())).toBe(2);
  await expect(range).not.toHaveAttribute('aria-valuetext');
  await expect(box).not.toHaveAttribute('aria-valuetext');
  await expect(box).toHaveValue('2');
});

// resetButton() and numberBox(): the slider's parts, for a Tool's own composite Controls.
test('resetButton() is an icon-only ↻ named "Reset to <text>", disabled at the default and while locked', async ({ page }) => {
  await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.st = { value: 1, locked: false, resets: 0 };
    window.rb = kit.resetButton({ text: '0 V', atDefault: () => window.st.value === 0,
      isLocked: () => window.st.locked, onReset: () => { window.st.resets += 1; } });
    document.body.append(window.rb.el);
    window.rb.sync();
  });
  const reset = page.getByRole('button', { name: 'Reset to 0 V', exact: true });
  await expect(reset).toHaveText('↻');
  await expect(reset).toHaveAttribute('title', 'Reset to 0 V');
  await expect(reset).toBeEnabled();
  await reset.click();
  expect(await page.evaluate(() => window.st.resets)).toBe(1);

  await page.evaluate(() => { window.st.value = 0; window.rb.sync(); });
  await expect(reset).toBeDisabled();
  await page.evaluate(() => { window.st.value = 2; window.st.locked = true; window.rb.sync(); });
  await expect(reset).toBeDisabled();
  await page.evaluate(() => { window.st.locked = false; window.rb.sync(); });
  await expect(reset).toBeEnabled();
});

test('numberBox() commits a typed number on Enter, marks a non-number invalid, and never commits its own rounding', async ({ page }) => {
  await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.commits = [];
    window.nb = kit.numberBox({ name: 'f (Hz)', min: 0, max: 100, step: 'any', onCommit: (n) => window.commits.push(n) });
    document.body.append(window.nb.el);
    window.nb.show('12.35');
  });
  const box = page.getByRole('spinbutton', { name: 'f (Hz)', exact: true });
  await expect(box).toHaveValue('12.35');
  await box.press('Enter');
  expect(await page.evaluate(() => window.commits)).toEqual([]);

  await box.fill('40');
  await box.press('Enter');
  expect(await page.evaluate(() => window.commits)).toEqual([40]);

  await box.fill('');
  await box.press('Enter');
  await expect(box).toHaveAttribute('aria-invalid', 'true');
  await page.evaluate(() => window.nb.show('40.00'));
  await expect(box).not.toHaveAttribute('aria-invalid', 'true');
  expect(await page.evaluate(() => window.commits)).toEqual([40]);
});

// displayTabs(): tabs inside one Display (not Controls). The WAI-ARIA tabs keyboard contract.
async function addDisplayTabs(page) {
  await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.shown = [];
    const pane = (t) => kit.h('div', {}, t);
    window.dt = kit.displayTabs({ name: 'Views', onShow: (id) => window.shown.push(id), panes: [
      { id: 'a', label: 'Alpha', el: pane('A body') },
      { id: 'b', label: 'Beta', el: pane('B body') },
      { id: 'c', label: 'Gamma', el: pane('C body') },
    ] });
    const box = kit.h('div', { style: 'height: 200px; width: 300px; display: flex' }, window.dt.el);
    document.body.prepend(box);
  });
}

test('a Display tab row is one tab stop; arrows wrap, Home and End go to the ends', async ({ page }) => {
  await addDisplayTabs(page);
  const list = page.getByRole('tablist', { name: 'Views' });
  const tab = (n) => list.getByRole('tab', { name: n, exact: true });
  await expect(tab('Alpha')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Alpha' })).toBeVisible();

  // Only the chosen tab is a tab stop.
  expect(await list.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.tabIndex))).toEqual([0, -1, -1]);
  await tab('Alpha').focus();
  await page.keyboard.press('ArrowLeft');
  await expect(tab('Gamma')).toBeFocused();
  await expect(tab('Gamma')).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowRight');
  await expect(tab('Alpha')).toBeFocused();
  await page.keyboard.press('End');
  await expect(tab('Gamma')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(tab('Alpha')).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(tab('Beta')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tabpanel', { name: 'Beta' })).toBeVisible();
  expect(await list.getByRole('tab').evaluateAll((ts) => ts.map((t) => t.tabIndex))).toEqual([-1, 0, -1]);
  // A visible focus outline.
  expect(await tab('Beta').evaluate((t) => getComputedStyle(t).outlineStyle)).not.toBe('none');
  expect(await page.evaluate(() => [window.dt.current(), window.shown])).toEqual(['b', ['c', 'a', 'c', 'a', 'b']]); // not at build
});

test('a hidden Display pane is invisible and inert but keeps its size', async ({ page }) => {
  await addDisplayTabs(page);
  const sizes = () => page.evaluate(() => [...document.querySelectorAll('[role=tabpanel]')]
    .map((p) => [p.getBoundingClientRect().width, p.getBoundingClientRect().height]));
  const before = await sizes();
  expect(before[0][1]).toBeGreaterThan(100);
  expect(before[1]).toEqual(before[0]);
  const b = page.getByRole('tabpanel', { name: 'Beta', includeHidden: true });
  await expect(b).toBeHidden();
  expect(await b.evaluate((p) => [p.inert, getComputedStyle(p).visibility])).toEqual([true, 'hidden']);
  await page.evaluate(() => window.dt.show('b'));
  await page.evaluate(() => window.dt.show('nope'));
  expect(await page.evaluate(() => window.dt.current())).toBe('b');
  await expect(b).toBeVisible();
  expect(await sizes()).toEqual(before);
});

test('label() replaces a Display tab label with text or nodes', async ({ page }) => {
  await addDisplayTabs(page);
  await page.evaluate(async () => {
    const kit = await import('/framework/v1/ui-kit.js');
    window.dt.label('b', 'Beta (3)');
    window.dt.label('c', [kit.h('span', {}, 'Gamma'), kit.h('b', {}, ' 🔒')]);
  });
  await expect(page.getByRole('tab', { name: 'Beta (3)', exact: true })).toBeVisible();
  await expect(page.getByRole('tab', { name: 'Gamma 🔒', exact: true })).toBeVisible();
  // The panel's name follows its tab.
  await expect(page.getByRole('tabpanel', { name: 'Beta (3)', includeHidden: true })).toHaveCount(1);
});
