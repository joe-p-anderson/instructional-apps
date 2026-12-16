import { test, expect } from '@playwright/test';

// The CLT Mode (ticket 06): the sum or mean of n draws of a parent, sampled, with the exact
// n-fold convolution and the matching Gaussian over the histogram.

const PAGE = '/tools/gaussian-stats/';

async function openClt(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'CLT' }).click();
  await expect(mode(page)).toBeVisible();
}

const cltIndex = (page) => page.evaluate(() => window.toolHost.modes.findIndex((m) => m.id === 'clt'));
const state = async (page) => {
  const i = await cltIndex(page);
  return page.evaluate((k) => window.toolHost.instances[k].state.snapshot(), i);
};
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="clt"]');
const histogram = (page) => mode(page).locator('[data-display="histogram"]');
const parentPlot = (page) => mode(page).locator('[data-display="parent"]');
const bars = (page) => histogram(page).locator('[data-bar="sampled"]');
const nBox = (page) => mode(page).getByRole('spinbutton', { name: 'n' });
const parentSelect = (page) => mode(page).getByRole('combobox', { name: 'Parent' });
const radio = (page, name) => mode(page).getByRole('radio', { name });
const draw = (page, label) => mode(page).getByRole('button', { name: label, exact: true });
/** The x range the histogram's axis spans, [lo, hi]. */
const axisRange = (page) => histogram(page).locator('[data-axis="x"]').evaluate((e) => [Number(e.dataset.lo), Number(e.dataset.hi)]);
const path = (page, which) => histogram(page).locator(`[data-curve="${which}"]`).getAttribute('d');

async function setN(page, n) {
  await nBox(page).fill(String(n));
  await nBox(page).press('Enter');
}

test('the CLT tab opens on one die, n = 1, the sum, with every Control shown and unlocked and State published', async ({ page }) => {
  await openClt(page);
  await expect(parentSelect(page)).toHaveValue('die');
  await expect(nBox(page)).toHaveValue('1');
  await expect(radio(page, 'Sum')).toBeChecked();
  const i = await cltIndex(page);
  const controls = await page.evaluate((k) => {
    const inst = window.toolHost.instances[k];
    return inst.controls.ids().map((id) => ({ id, locked: inst.controls.get(id).isLocked(), hidden: inst.controls.get(id).isHidden() }));
  }, i);
  expect(controls.map((c) => c.id).sort()).toEqual(['clear', 'draw1', 'draw100', 'draw10000', 'n', 'parent', 'quantity', 'sqrtN', 'zChoice']);
  for (const c of controls) expect(c, c.id).toMatchObject({ locked: false, hidden: false });

  const st = await state(page);
  expect(st).toMatchObject({ mode: 'clt', parent: 'die', n: 1, quantity: 'sum', samples: 0, sigmaSampled: null });
  expect(st.sigmaParent).toBeCloseTo(Math.sqrt(35 / 12), 9);
  expect(st.sigmaExact).toBeCloseTo(Math.sqrt(35 / 12), 6);
  expect(Number.isInteger(st.seed)).toBe(true);
  const info = await page.evaluate((k) => window.toolHost.instances[k].state.describe(), i);
  for (const key of Object.keys(st)) expect(info[key], key).toMatchObject({ label: expect.any(String), unit: expect.any(String) });
});

test('Draw buttons fill the histogram under the exact distribution and its Gaussian; Clear empties it', async ({ page }) => {
  await openClt(page);
  await expect(histogram(page).locator('[data-curve="exact"]')).toHaveCount(1);
  await expect(histogram(page).locator('[data-curve="gauss"]')).toHaveCount(1);
  await expect(bars(page)).toHaveCount(0);
  await draw(page, 'Draw 100').click();
  expect((await state(page)).samples).toBe(100);
  await expect(bars(page)).not.toHaveCount(0);
  await draw(page, 'Draw 10 000').click();
  const st = await state(page);
  expect(st.samples).toBe(10100);
  expect(st.sigmaSampled).toBeGreaterThan(0.95 * st.sigmaExact);
  expect(st.sigmaSampled).toBeLessThan(1.05 * st.sigmaExact);
  await expect(mode(page).getByRole('status', { name: 'σ, sampled' })).toHaveText(/^\d\.\d\d$/);
  await draw(page, 'Clear').click();
  expect((await state(page)).samples).toBe(0);
  await expect(bars(page)).toHaveCount(0);
});

test('changing n empties the histogram, widens the sum by √n and reshapes the curve; σ·√n, σ/√n and the exact σ are in State but not shown until the √n rule is', async ({ page }) => {
  await openClt(page);
  await draw(page, 'Draw 100').click();
  const exact1 = await path(page, 'exact');
  const range1 = await axisRange(page);
  await setN(page, 4);
  const st = await state(page);
  expect(st).toMatchObject({ n: 4, samples: 0 });
  await expect(bars(page)).toHaveCount(0);
  expect(st.sigmaExact).toBeCloseTo(2 * Math.sqrt(35 / 12), 6);
  expect(st.sigmaSqrtN).toBeCloseTo(2 * st.sigmaParent, 9);
  expect(st.sigmaOverSqrtN).toBeCloseTo(st.sigmaParent / 2, 9);
  expect(await path(page, 'exact')).not.toBe(exact1);
  const range4 = await axisRange(page);
  expect(range4[1] - range4[0]).toBeGreaterThan(2 * (range1[1] - range1[0]));
  // The √n rule is for students to find: no readout shows it (the z formula and the rule's
  // layer, which do, are Controls a Task can hide: gaussian-stats-clt-z.spec.js).
  await expect(mode(page).locator('.gs-clt-readouts')).not.toContainText('√n');
  // The exact σ of the sum or mean is σ·√n or σ/√n, so it is read out only once the √n rule is shown.
  const exactReadout = mode(page).getByRole('status', { name: 'σ, exact' });
  await expect(exactReadout).toBeHidden();
  await expect(mode(page).locator('.gs-clt-readouts')).not.toContainText('exact', { useInnerText: true });
  await mode(page).getByRole('checkbox', { name: 'Show √n rule' }).check();
  await expect(exactReadout).toBeVisible();
  await expect(exactReadout).toHaveText('3.42');
  await radio(page, 'Mean').check();
  await expect(exactReadout).toHaveText('0.854');
  await mode(page).getByRole('checkbox', { name: 'Show √n rule' }).uncheck();
  await expect(exactReadout).toBeHidden();
  expect((await state(page)).sigmaExact).toBeCloseTo(Math.sqrt(35 / 12) / 2, 6); // State still publishes it

  // The slider moves n too, one step per arrow key.
  await mode(page).getByRole('slider', { name: 'n' }).focus();
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).n).toBe(5);
});

test('Sum / Mean shows the same draws: the histogram stays, the mean axis stays at the parent range and its σ is σ/√n', async ({ page }) => {
  await openClt(page);
  const parentRange = await axisRange(page);
  await setN(page, 9);
  await draw(page, 'Draw 10 000').click();
  const sum = await state(page);
  const sumBars = await bars(page).count();
  await radio(page, 'Mean').check();
  const mean = await state(page);
  expect(mean).toMatchObject({ quantity: 'mean', samples: 10000, n: 9 });
  expect(await bars(page).count()).toBe(sumBars);
  expect(mean.sigmaExact).toBeCloseTo(sum.sigmaExact / 9, 9);
  expect(mean.sigmaSampled).toBeCloseTo(sum.sigmaSampled / 9, 9);
  expect(mean.sigmaExact).toBeCloseTo(mean.sigmaOverSqrtN, 6);
  expect(await axisRange(page)).toEqual(parentRange);
  await expect(histogram(page)).toContainText('Mean of 9 dice');
  await setN(page, 30);
  expect(await axisRange(page)).toEqual(parentRange);
  await radio(page, 'Sum').check();
  await expect(histogram(page)).toContainText('Sum of 30 dice');
  const sumRange = await axisRange(page);
  expect(sumRange[0]).toBeGreaterThan(parentRange[1]);
});

test('the parent Control changes both plots and empties the histogram; the reaction delay is in ms', async ({ page }) => {
  await openClt(page);
  await draw(page, 'Draw 100').click();
  const parentPath = await parentPlot(page).locator('[data-curve="exact"]').getAttribute('d');
  await parentSelect(page).selectOption('startDelay');
  const st = await state(page);
  expect(st).toMatchObject({ parent: 'startDelay', samples: 0 });
  expect(st.sigmaParent).toBe(36);
  await expect(bars(page)).toHaveCount(0);
  expect(await parentPlot(page).locator('[data-curve="exact"]').getAttribute('d')).not.toBe(parentPath);
  await expect(mode(page).getByRole('status', { name: 'σ of the parent' })).toHaveText('36.0 ms');
  await expect(histogram(page)).toContainText('Density (ms⁻¹)');
  const i = await cltIndex(page);
  const info = await page.evaluate((k) => window.toolHost.instances[k].state.describe(), i);
  expect(info.sigmaExact.unit).toBe('ms');
  // Every parent offered: the die, the Error sources and the abstract shapes.
  const options = await parentSelect(page).locator('option').evaluateAll((els) => els.map((e) => e.value));
  expect(options).toEqual(['die', 'startDelay', 'stopDelay', 'timingError', 'resolution',
    'uniform', 'triangular', 'exponential', 'bimodal', 'gaussian']);
});

test('after Draw 1 the parent plot marks the n values drawn; Draw 100 and Clear take the marks away', async ({ page }) => {
  await openClt(page);
  await setN(page, 5);
  const marks = parentPlot(page).locator('[data-mark]');
  await expect(marks).toHaveCount(0);
  await draw(page, 'Draw 1').click();
  await expect(marks).toHaveCount(5);
  const values = await marks.evaluateAll((els) => els.map((e) => Number(e.dataset.value)));
  for (const v of values) expect([1, 2, 3, 4, 5, 6]).toContain(v);
  // The one sample is their sum, as its bar shows.
  const [bar] = await bars(page).evaluateAll((els) => els.map((e) => (Number(e.dataset.lo) + Number(e.dataset.hi)) / 2));
  expect(bar).toBe(values.reduce((a, b) => a + b, 0));
  await draw(page, 'Draw 100').click();
  await expect(marks).toHaveCount(0);
  await draw(page, 'Draw 1').click();
  await expect(marks).toHaveCount(5);
  await draw(page, 'Clear').click();
  await expect(marks).toHaveCount(0);
});

test('a reload brings the same parent, n, quantity and histogram back from the seed', async ({ page }) => {
  await openClt(page);
  await parentSelect(page).selectOption('exponential');
  await setN(page, 3);
  await radio(page, 'Mean').check();
  await draw(page, 'Draw 100').click();
  const before = await state(page);
  const barsBefore = await bars(page).evaluateAll((els) => els.map((e) => e.dataset.density));
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'CLT' }).click();
  expect(await state(page)).toEqual(before);
  expect(await bars(page).evaluateAll((els) => els.map((e) => e.dataset.density))).toEqual(barsBefore);
  await expect(radio(page, 'Mean')).toBeChecked();
});

test('a Setup chooses the parent, n, quantity and seed; the same seed gives the same draws', async ({ page }) => {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  const run = () => page.evaluate(async () => {
    const tool = (await import('/tools/gaussian-stats/gaussian-stats.js')).default;
    const box = document.createElement('div');
    box.style.cssText = 'width:900px;height:500px;position:absolute;left:-2000px';
    document.body.append(box);
    const inst = tool.mount(box, 'clt', { parent: 'timingError', n: 10, quantity: 'mean', seed: 42 });
    inst.controls.get('draw100').set();
    const st = inst.state.snapshot();
    inst.destroy();
    box.remove();
    return st;
  });
  const a = await run();
  expect(a).toMatchObject({ parent: 'timingError', n: 10, quantity: 'mean', seed: 42, samples: 100 });
  expect(await run()).toEqual(a);
});
