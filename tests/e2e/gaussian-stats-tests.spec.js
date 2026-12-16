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
  expect(ids.sort()).toEqual(['cut', 'nA', 'nB', 'newExperiment', 'offset', 'testType']);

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

for (const testType of ['one-sample', 'two-sample']) test(`at 1366×768 the ${testType} test fits without scrolling, and its Display text is at least 13 px`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await call(page, (i, t) => i.restore({ testType: t, nA: 20, nB: 20 }), testType);
  const small = await mode(page).locator('.fw-displays text, .fw-displays .fw-metric, .fw-displays .gs-formula').evaluateAll((els) =>
    els.filter((e) => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent));
  expect(small).toEqual([]);
  const overflow = await mode(page).locator('.fw-display').evaluateAll((els) => els.map((e) => e.scrollHeight - e.clientHeight));
  for (const o of overflow) expect(o).toBeLessThanOrEqual(1);
});

// ── The two-sample test (ticket 09) ──

test('switching the test type to group B shows B: its n, its timings, its g and the combined σ', async ({ page }) => {
  await open(page);
  const nB = mode(page).getByRole('spinbutton', { name: 'Timings n (group B)' });
  const offset = mode(page).getByRole('spinbutton', { name: /offset/i });
  await expect(nB).toBeHidden();
  await expect(offset).toBeHidden();

  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('two-sample');
  await expect(nB).toBeVisible();
  await expect(offset).toBeVisible();
  await expect(offset).toHaveValue('0.0');
  await nB.fill('8');
  await nB.press('Enter');

  const st = await state(page);
  expect(st).toMatchObject({ testType: 'two-sample', nA: 5, nB: 8, offset: 0 });
  const sigma = Math.hypot(st.sigmaA, st.sigmaB);
  expect(st.z).toBeCloseTo((st.gA - st.gB) / sigma, 9);

  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(13);
  await expect(mode(page).locator('[data-display="timings"] [data-group="B"] [data-dot]')).toHaveCount(8);
  await expect(mode(page).locator('[data-display="g"] [data-mark="gB"]')).toHaveCount(1);
  await expect(mode(page).locator('[data-display="g"] [data-mark="accepted"]')).toHaveCount(0);
  const unit = Number(await mode(page).locator('[data-display="g"] [data-mark="ruler"]').getAttribute('data-unit'));
  expect(unit).toBeCloseTo(sigma, 9);
  await expect(mode(page).getByRole('status', { name: 'g_B' })).toHaveText(/ m\/s²$/);
  await expect(mode(page).getByRole('status', { name: '√(σ_A² + σ_B²)' })).toHaveText(/^0\.0\d+ m\/s²$/);

  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('one-sample');
  await expect(nB).toBeHidden();
  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(5);
});

test('the offset Control runs 0 … 3 cm; moving it shifts only g_B, keeping the same random errors', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 42, testType: 'two-sample', nB: 5 }));
  const before = await state(page);
  const box = mode(page).getByRole('spinbutton', { name: /offset/i });
  await box.fill('1.5');
  await box.press('Enter');
  const after = await state(page);
  expect(after.offset).toBe(1.5);
  expect(after.gA).toBe(before.gA);
  expect(after.seed).toBe(before.seed);
  expect(after.gB - before.gB).toBeCloseTo(-0.1448, 3);
  await box.fill('5');
  await box.press('Enter');
  expect((await state(page)).offset).toBe(3);
});

test('a reload brings back the two-sample test with B\'s n and the offset', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ testType: 'two-sample', nB: 7, offset: 2 }));
  const before = await state(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
});

test('with the offset set by a Setup and its Control hidden, nothing on the page mentions it', async ({ page }) => {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  // What the Activity runner does: mount the Mode with the Part's Setup, then a Task hides the Control.
  const st = await page.evaluate(async () => {
    document.body.replaceChildren();
    const host = document.createElement('div');
    host.style.cssText = 'width: 1100px; height: 700px; display: flex;';
    document.body.append(host);
    const mode = await import('/tools/gaussian-stats/modes/tests.js');
    const inst = mode.mount(host, { testType: 'two-sample', nA: 5, nB: 5, offset: 1.5, seed: 42 });
    inst.controls.get('offset').hide();
    inst.controls.get('testType').hide();
    window.hiddenOffset = inst;
    return inst.state.snapshot();
  });
  expect(st).toMatchObject({ testType: 'two-sample', offset: 1.5 });
  expect(Math.abs(st.z)).toBeGreaterThan(2); // the offset is there: the groups disagree

  const root = page.locator('[data-mode="tests"]');
  await expect(root.locator('[data-display="g"] [data-mark="gB"]')).toHaveCount(1);
  const leak = /offset|longer|shorter|systematic|true length|mis-?measur|hidden|\bcm\b|1\.5|0\.015|1\.015/i;
  const visible = await root.innerText();
  expect(visible).not.toMatch(leak);
  expect(await root.ariaSnapshot()).not.toMatch(leak);
  const attrs = await root.evaluate((el) => [...el.querySelectorAll('*')]
    .filter((e) => e.getClientRects().length)
    .flatMap((e) => ['aria-label', 'title', 'aria-valuetext', 'placeholder'].map((a) => e.getAttribute(a)).filter(Boolean)));
  for (const a of attrs) expect(a).not.toMatch(leak);
  const svgText = await root.locator('svg text, svg title').allTextContents();
  for (const t of svgText) expect(t).not.toMatch(leak);
});
