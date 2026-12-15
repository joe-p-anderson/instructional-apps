import { test, expect } from '@playwright/test';

const PAGE = '/tools/gaussian-stats/';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Tests' }).click();
}

/** The Tests Mode's instance, wherever its tab sits. */
const call = (page, fn, arg) => page.evaluate(([src, a]) => {
  const host = window.toolHost;
  const inst = host.instances[host.modes.findIndex((m) => m.id === 'tests')];
  return new Function('i', 'a', `return (${src})(i, a);`)(inst, a);
}, [fn.toString(), arg]);
const state = (page) => call(page, (i) => i.state.snapshot());
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="tests"]');
const decision = (page) => mode(page).getByRole('status', { name: 'Decision' });

test('the Tests Mode tab opens on a one-sample test of 5 timings at a 2σ Cut, with every Display drawn', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('tab', { name: 'Tests' })).toHaveAttribute('aria-selected', 'true');
  const st = await state(page);
  expect(st).toMatchObject({ mode: 'tests', testType: 'one-sample', cut: 2, nA: 5 });
  expect(st.alpha).toBeCloseTo(0.0455, 4);
  expect(Number.isInteger(st.seed)).toBe(true);
  expect(Math.abs(st.gA - 9.8)).toBeLessThan(0.2);
  expect(st.z).toBeCloseTo((st.gA - 9.8) / st.sigmaA, 9);
  expect([0, 1]).toContain(st.reject);

  const info = await call(page, (i) => i.state.describe());
  for (const key of Object.keys(st)) expect(info[key], key).toMatchObject({ label: expect.any(String), unit: expect.any(String) });

  const ids = await call(page, (i) => i.controls.ids());
  expect(ids.sort()).toEqual(['cut', 'nA', 'newExperiment']);

  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(5);
  await expect(mode(page).locator('[data-display="g"] [data-mark="accepted"]')).toHaveCount(1);
  await expect(mode(page).locator('[data-display="g"] [data-mark="g"]')).toHaveCount(1);
  await expect(mode(page).locator('[data-display="gaussian"] [data-tail]')).toHaveCount(2);
  await expect(mode(page).locator('[data-display="gaussian"] [data-cut]')).toHaveCount(2);
  await expect(mode(page).getByRole('status', { name: 'Disagreement' })).toHaveText(/^disagrees by \d[\d.]*σ$/);
  await expect(mode(page).getByRole('status', { name: 'p (two-tailed)' })).toHaveText(/^p = /);
  await expect(mode(page).locator('.gs-formula')).toContainText('σg = 2g·σT̄ / T̄ = ');
});

test('the ruler between g and 9.80 is marked in units of σ_g, one mark per whole σ', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 170, nA: 5 })); // z ≈ +2.46
  const marks = await mode(page).locator('[data-display="g"] [data-ruler-mark]').evaluateAll((els) => els.map((e) => e.dataset.rulerMark));
  expect(marks).toEqual(['1', '2']);
  await expect(mode(page).getByRole('status', { name: 'Disagreement' })).toHaveText('disagrees by 2.5σ');
});

test('New experiment times a fresh set: the seed moves on by one and g changes', async ({ page }) => {
  await open(page);
  const before = await state(page);
  await mode(page).getByRole('button', { name: 'New experiment' }).click();
  const after = await state(page);
  expect(after.seed).toBe(before.seed % 2147483647 + 1);
  expect(after.gA).not.toBe(before.gA);
});

test('n sets the number of timings, 2 … 20, and the dots follow', async ({ page }) => {
  await open(page);
  const box = mode(page).getByRole('spinbutton', { name: 'Timings n' });
  await box.fill('12');
  await box.press('Enter');
  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(12);
  expect((await state(page)).nA).toBe(12);
  await box.fill('1');
  await box.press('Enter');
  expect((await state(page)).nA).toBe(2);
});

test('changing the Cut changes α, the Cut lines and the decision', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 120, nA: 5 })); // z ≈ −2.33
  await expect(decision(page)).toHaveText('Reject H₀ at 2σ');
  expect((await state(page)).reject).toBe(1);

  const cut = mode(page).getByRole('combobox', { name: 'Cut' });
  await cut.selectOption('3');
  await expect(decision(page)).toHaveText('Don’t reject H₀ at 3σ');
  const st = await state(page);
  expect(st).toMatchObject({ cut: 3, reject: 0 });
  expect(st.alpha).toBeCloseTo(0.0027, 4);
  await expect(mode(page).locator('[data-display="gaussian"] [data-cut="3"]')).toHaveCount(2);
  await expect(cut.locator('option')).toHaveText(['2σ (α = 0.0455)', '3σ (α = 0.00270)', '5σ (α = 5.73 × 10⁻⁷)']);
});

test('a reload brings back the same experiment, Cut and n', async ({ page }) => {
  await open(page);
  await mode(page).getByRole('combobox', { name: 'Cut' }).selectOption('5');
  await mode(page).getByRole('button', { name: 'New experiment' }).click();
  const before = await state(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
});

test('at 1366×768 the Tests Mode fits without scrolling, and its Display text is at least 13 px', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  const small = await mode(page).locator('.fw-displays text, .fw-displays .fw-metric, .fw-displays .gs-formula').evaluateAll((els) =>
    els.filter((e) => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent));
  expect(small).toEqual([]);
  const overflow = await mode(page).locator('.fw-display').evaluateAll((els) => els.map((e) => e.scrollHeight - e.clientHeight));
  for (const o of overflow) expect(o).toBeLessThanOrEqual(1);
});
