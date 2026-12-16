import { test, expect } from '@playwright/test';

// The CLT Mode (ticket 07): the standardized z beside Sum and Mean, the row of n and the width
// against n, with the √n rule as a Revealable layer on it.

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
/** Run a Control method (hide, show, lock, …) on the CLT instance's Control `id`. */
const control = async (page, id, method, ...args) => {
  const i = await cltIndex(page);
  return page.evaluate(([k, c, m, a]) => window.toolHost.instances[k].controls.get(c)[m](...a), [i, id, method, args]);
};
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="clt"]');
const histogram = (page) => mode(page).locator('[data-display="histogram"]');
const bars = (page) => histogram(page).locator('[data-bar="sampled"]');
const nBox = (page) => mode(page).getByRole('spinbutton', { name: 'n' });
const parentSelect = (page) => mode(page).getByRole('combobox', { name: 'Parent' });
const radio = (page, name) => mode(page).getByRole('radio', { name, exact: true });
const draw = (page, label) => mode(page).getByRole('button', { name: label, exact: true });
const axisRange = (page) => histogram(page).locator('[data-axis="x"]').evaluate((e) => [Number(e.dataset.lo), Number(e.dataset.hi)]);
const formula = (page) => mode(page).getByText('z = (S − nμ)/(σ√n)').filter({ visible: true });

const row = (page) => mode(page).locator('[data-display="row"]');
const frame = (page, n) => row(page).getByRole('button', { name: `n = ${n}`, exact: true });
/** The n of each filled frame of the row, in order. */
const filled = (page) => row(page).locator('[data-frame][data-filled="true"]').evaluateAll((els) => els.map((e) => Number(e.dataset.frame)));

const widthPlot = (page) => mode(page).locator('[data-display="width"]');
const ruleToggle = (page) => mode(page).getByRole('checkbox', { name: 'Show √n rule' });
/** The width plot's points as { n: σ }. */
const points = (page) => widthPlot(page).locator('[data-point]').evaluateAll((els) =>
  Object.fromEntries(els.map((e) => [e.dataset.n, Number(e.dataset.sigma)])));

async function reload(page) {
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'CLT' }).click();
}

async function setN(page, n) {
  await nBox(page).fill(String(n));
  await nBox(page).press('Enter');
}

test('z shows the same draws standardized: mean 0, σ = 1 at every n, no unit, a fixed axis, with its formula', async ({ page }) => {
  await openClt(page);
  await expect(formula(page)).toBeVisible();
  await parentSelect(page).selectOption('startDelay');
  await setN(page, 4);
  await draw(page, 'Draw 10 000').click();
  const sum = await state(page);
  const sumBars = await bars(page).count();
  await radio(page, 'z').check();
  const z = await state(page);
  expect(z).toMatchObject({ quantity: 'z', samples: 10000, n: 4 });
  expect(await bars(page).count()).toBe(sumBars);
  expect(z.sigmaExact).toBeCloseTo(1, 9);
  expect(z.sigmaSampled).toBeGreaterThan(0.97);
  expect(z.sigmaSampled).toBeLessThan(1.03);
  expect(z.sigmaSampled / z.sigmaExact).toBeCloseTo(sum.sigmaSampled / sum.sigmaExact, 2);
  await expect(mode(page).getByRole('status', { name: 'σ, exact' })).toBeHidden(); // shown with the √n rule
  await ruleToggle(page).check();
  await expect(mode(page).getByRole('status', { name: 'σ, exact' })).toHaveText('1.00');
  const i = await cltIndex(page);
  const info = await page.evaluate((k) => window.toolHost.instances[k].state.describe(), i);
  expect(info.sigmaExact.unit).toBe('');
  expect(info.sigmaSampled.unit).toBe('');
  expect(info.sigmaParent.unit).toBe('ms');
  await expect(histogram(page)).not.toContainText('ms');
  const range = await axisRange(page);
  expect(range[0]).toBeLessThan(-3.9);
  expect(range[1]).toBeGreaterThan(3.9);
  await setN(page, 30);
  expect(await axisRange(page)).toEqual(range);
  expect((await state(page)).sigmaExact).toBeCloseTo(1, 9);
  await parentSelect(page).selectOption('die');
  expect(await axisRange(page)).toEqual(range);
});

test('hiding the z Control removes the choice and its formula (and falls back to the sum); show brings them back', async ({ page }) => {
  await openClt(page);
  await radio(page, 'z').check();
  await control(page, 'zChoice', 'hide');
  await expect(radio(page, 'z')).toHaveCount(0);
  await expect(formula(page)).toHaveCount(0);
  expect((await state(page)).quantity).toBe('sum');
  await expect(radio(page, 'Sum')).toBeChecked();
  // With the √n rule hidden as well, nothing in the Mode gives √n away.
  await ruleToggle(page).check();
  await control(page, 'sqrtN', 'hide');
  await expect(mode(page).getByText(/√n/).filter({ visible: true })).toHaveCount(0);
  await expect(mode(page).getByRole('status', { name: 'σ, exact' })).toBeHidden(); // ticked, but the rule is hidden
  await expect(widthPlot(page).locator('[data-rule]')).toHaveCount(0);
  await control(page, 'zChoice', 'show');
  await expect(radio(page, 'z')).toBeVisible();
  await expect(formula(page)).toBeVisible();
  await radio(page, 'z').check();
  expect((await state(page)).quantity).toBe('z');
});

test('the row of n: numbered frames for 1, 2, 3, 5, 10, 30 fill as each n is set and stay; clicking one sets n; a new parent clears them', async ({ page }) => {
  await openClt(page);
  const ns = await row(page).locator('[data-frame]').evaluateAll((els) => els.map((e) => Number(e.dataset.frame)));
  expect(ns).toEqual([1, 2, 3, 5, 10, 30]);
  for (const n of ns) await expect(frame(page, n)).toContainText(`n = ${n}`);
  expect(await filled(page)).toEqual([1]); // n = 1 is set at the start
  await expect(row(page).locator('[data-frame="2"] [data-curve]')).toHaveCount(0);
  await setN(page, 3);
  await setN(page, 4); // not in the row
  await setN(page, 10);
  expect(await filled(page)).toEqual([1, 3, 10]);
  await expect(row(page).locator('[data-frame="3"] [data-curve="exact"]')).toHaveCount(1);
  await expect(row(page).locator('[data-frame="3"] [data-curve="gauss"]')).toHaveCount(1);
  // Clicking a frame, filled or empty, sets that n.
  await frame(page, 30).click();
  expect((await state(page)).n).toBe(30);
  await expect(nBox(page)).toHaveValue('30');
  await frame(page, 3).click();
  expect((await state(page)).n).toBe(3);
  expect(await filled(page)).toEqual([1, 3, 10, 30]);
  await reload(page);
  expect(await filled(page)).toEqual([1, 3, 10, 30]);
  // A new parent clears the row, all but the n on show.
  await parentSelect(page).selectOption('exponential');
  expect(await filled(page)).toEqual([3]);
  // While n is locked the frames do not set it.
  await control(page, 'n', 'lock');
  await expect(frame(page, 5)).toBeDisabled();
  await control(page, 'n', 'unlock');
  await frame(page, 5).click();
  expect((await state(page)).n).toBe(5);
});

test('the width against n gains a point for each n with 100 samples, keeps it across n, per quantity, and a new parent clears it', async ({ page }) => {
  await openClt(page);
  await expect(widthPlot(page).locator('[data-point]')).toHaveCount(0);
  await draw(page, 'Draw 1').click();
  for (let i = 0; i < 98; i += 1) await control(page, 'draw1', 'set');
  expect((await state(page)).samples).toBe(99);
  await expect(widthPlot(page).locator('[data-point]')).toHaveCount(0);
  await draw(page, 'Draw 1').click();
  const one = await state(page);
  expect(await points(page)).toEqual({ 1: one.sigmaSampled });
  await setN(page, 4);
  await draw(page, 'Draw 10 000').click();
  const four = await state(page);
  await setN(page, 16);
  await draw(page, 'Draw 10 000').click();
  const sixteen = await state(page);
  expect(await points(page)).toEqual({ 1: one.sigmaSampled, 4: four.sigmaSampled, 16: sixteen.sigmaSampled });
  // The sum's width grows as √n: four times n, twice the σ.
  expect(sixteen.sigmaSampled / four.sigmaSampled).toBeGreaterThan(1.94);
  expect(sixteen.sigmaSampled / four.sigmaSampled).toBeLessThan(2.06);
  await setN(page, 2); // no samples at n = 2 yet: the points stay
  expect(Object.keys(await points(page))).toEqual(['1', '4', '16']);

  // The mean has points of its own: the same draws, σ/√n.
  await radio(page, 'Mean').check();
  const mean = await points(page);
  expect(mean[16]).toBeCloseTo(sixteen.sigmaSampled / 16, 9);
  expect(mean[4]).toBeCloseTo(four.sigmaSampled / 4, 9);
  // And z: σ = 1 at every n.
  await radio(page, 'z').check();
  for (const v of Object.values(await points(page))) { expect(v).toBeGreaterThan(0.9); expect(v).toBeLessThan(1.1); }

  await reload(page);
  expect(Object.keys(await points(page))).toEqual(['1', '4', '16']);
  await parentSelect(page).selectOption('uniform');
  await expect(widthPlot(page).locator('[data-point]')).toHaveCount(0);
});

test('the √n rule is a Revealable layer on the width plot: √n·σ for the sum, σ/√n for the mean, 1 for z', async ({ page }) => {
  await openClt(page);
  await expect(ruleToggle(page)).not.toBeChecked();
  await expect(widthPlot(page).locator('[data-rule]')).toHaveCount(0);
  await ruleToggle(page).check();
  await expect(widthPlot(page).locator('[data-rule="sum"]')).toHaveCount(1);
  await expect(widthPlot(page)).toContainText('√n·σ');
  await radio(page, 'Mean').check();
  await expect(widthPlot(page).locator('[data-rule="mean"]')).toHaveCount(1);
  await expect(widthPlot(page)).toContainText('σ/√n');
  await radio(page, 'z').check();
  await expect(widthPlot(page).locator('[data-rule="z"]')).toHaveCount(1);
  await ruleToggle(page).uncheck();
  await expect(widthPlot(page).locator('[data-rule]')).toHaveCount(0);
  await expect(widthPlot(page)).not.toContainText('√n');
  await ruleToggle(page).check();
  await reload(page);
  await expect(ruleToggle(page)).toBeChecked();
  await expect(widthPlot(page).locator('[data-rule="z"]')).toHaveCount(1);
  const layers = (await page.evaluate(() => import('/tools/gaussian-stats/layers.js'))).LAYERS;
  expect(layers.clt).toEqual(['sqrtN', 'zChoice']);
});

/** Resize the viewport so the Display area is `width` px wide, keeping the height. */
async function setDisplayWidth(page, width) {
  const vp = page.viewportSize();
  const now = await page.locator('.fw-displays:visible').evaluate((e) => e.getBoundingClientRect().width);
  await page.setViewportSize({ width: Math.round(vp.width - (now - width)), height: vp.height });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test('with the row, the width plot and the rule shown, the Display never scrolls and every label sits inside its plot, down to the minimum width', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openClt(page);
  await ruleToggle(page).check();
  for (const n of [1, 2, 3, 5, 10, 30]) { await setN(page, n); await draw(page, 'Draw 100').click(); }
  const min = await page.evaluate(() => window.toolHost.tool.minDisplayWidth);
  for (const width of [null, min]) {
    if (width) await setDisplayWidth(page, width);
    const where = width ? `${width} px Display` : '1366×768';
    expect(await mode(page).locator('.fw-displays').evaluate((e) => e.scrollHeight - e.clientHeight), where).toBeLessThanOrEqual(0);
    expect(await mode(page).locator('.fw-displays').evaluate((e) => e.scrollWidth - e.clientWidth), where).toBeLessThanOrEqual(0);
    const outside = await mode(page).locator('.gs-clt-stage svg').evaluateAll((svgs) => svgs.flatMap((svg) => {
      const b = svg.getBoundingClientRect();
      return [...svg.querySelectorAll('text')].filter((t) => {
        const r = t.getBoundingClientRect();
        return r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5;
      }).map((t) => t.textContent);
    }));
    expect(outside, where).toEqual([]);
  }
});
