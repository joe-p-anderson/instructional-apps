import { test, expect } from '@playwright/test';

const PAGE = '/tools/gaussian-stats/';

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page) => page.evaluate(() => window.toolHost.instances[0].state.snapshot());
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="convolution"]');

test('the Standalone page opens on the Convolution Mode with the Dice grid, every Control shown and unlocked', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Gaussian Statistics');
  await expect(page.getByRole('tab', { name: 'Convolution' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('combobox', { name: 'Picture' })).toHaveValue('dice');
  await expect(mode(page).locator('[data-display="picture"] [data-cell]')).toHaveCount(36);
  const controls = await page.evaluate(() => {
    const i = window.toolHost.instances[0];
    return i.controls.ids().map((id) => ({ id, locked: i.controls.get(id).isLocked(), hidden: i.controls.get(id).isHidden() }));
  });
  expect(controls.map((c) => c.id).sort()).toEqual(['clear', 'draw1', 'draw100', 'draw10000', 'picture', 'shapeX', 'shapeY',
    'sigmaX', 'sigmaY', 'sum', 'triangle', 'z']);
  for (const c of controls) expect(c, c.id).toMatchObject({ locked: false, hidden: false });
});

/** The bars the sum histogram draws: { sum: ways } for 'counted' or 'sampled'. */
const bars = (page, kind) => mode(page).locator(`[data-display="sum"] [data-bar="${kind}"]`).evaluateAll((els) =>
  Object.fromEntries(els.map((e) => [Number(e.dataset.sum), Number(e.dataset.ways)])));
const litCells = (page) => mode(page).locator('[data-display="picture"] [data-lit]').evaluateAll((els) =>
  els.map((e) => e.dataset.cell).sort());
const sumBox = (page) => page.getByRole('spinbutton', { name: 'Sum s' });

test('picking a sum lights its anti-diagonal and fills its bar with the count of its cells; a bar appears only once picked', async ({ page }) => {
  await open(page);
  expect(await litCells(page)).toEqual(['1,6', '2,5', '3,4', '4,3', '5,2', '6,1']);
  expect(await bars(page, 'counted')).toEqual({ 7: 6 });
  expect(await state(page)).toMatchObject({ sum: 7, count: 6 });

  await sumBox(page).fill('4');
  await sumBox(page).press('Enter');
  expect(await litCells(page)).toEqual(['1,3', '2,2', '3,1']);
  expect(await bars(page, 'counted')).toEqual({ 4: 3, 7: 6 });
  expect(await state(page)).toMatchObject({ sum: 4, count: 3 });
});

test('the sum can be picked on the grid and on the histogram, by mouse and by keyboard', async ({ page }) => {
  await open(page);
  const at = (display, x, y) => page.evaluate(([d, a, b]) => window.toolHost.instances[0].displays.find((e) => e.id === d).toScreen(a, b), [display, x, y]);

  const cell = await at('picture', 5, 6); // x = 5, y = 6: the sum 11
  await page.mouse.click(cell.x, cell.y);
  expect(await state(page)).toMatchObject({ sum: 11, count: 2 });
  expect(await bars(page, 'counted')).toEqual({ 7: 6, 11: 2 });

  const column = await at('sum', 3, 0.5);
  await page.mouse.click(column.x, column.y);
  expect(await state(page)).toMatchObject({ sum: 3, count: 2 });

  const grid = page.getByRole('slider', { name: 'Sum s on the grid' });
  await grid.focus();
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).sum).toBe(4);
  await page.keyboard.press('End');
  expect(await state(page)).toMatchObject({ sum: 12, count: 1 });

  const hist = page.getByRole('slider', { name: 'Sum s on the histogram' });
  await hist.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowUp');
  expect(await state(page)).toMatchObject({ sum: 3 });
  expect(Object.keys(await bars(page, 'counted')).map(Number).sort((a, b) => a - b)).toEqual([2, 3, 4, 7, 11, 12]);
  await expect(hist).toHaveAttribute('aria-valuenow', '3');
});

test('locking the sum Control stops picking it on the grid and the histogram too', async ({ page }) => {
  await open(page);
  await page.evaluate(() => window.toolHost.instances[0].controls.get('sum').lock());
  const cell = await page.evaluate(() => window.toolHost.instances[0].displays[0].toScreen(1, 1));
  await page.mouse.click(cell.x, cell.y);
  const grid = page.getByRole('slider', { name: 'Sum s on the grid' });
  await expect(grid).toHaveAttribute('aria-disabled', 'true');
  await grid.focus();
  await page.keyboard.press('ArrowLeft');
  expect((await state(page)).sum).toBe(7);
  await expect(sumBox(page)).toBeDisabled();
});

const sampledTotal = async (page) => Object.values(await bars(page, 'sampled')).reduce((a, b) => a + b, 0);

test('each Draw button adds that many samples of X + Y, scaled to ways out of 36, and Clear empties the histogram', async ({ page }) => {
  await open(page);
  expect(await bars(page, 'sampled')).toEqual({});
  await page.getByRole('button', { name: 'Draw 1', exact: true }).click();
  expect((await state(page)).n).toBe(1);
  expect(Object.values(await bars(page, 'sampled'))).toEqual([36]); // one sample: all 36 ways on one sum

  await page.getByRole('button', { name: 'Draw 100', exact: true }).click();
  expect((await state(page)).n).toBe(101);
  await page.getByRole('button', { name: 'Draw 10 000', exact: true }).click();
  expect((await state(page)).n).toBe(10101);
  await expect(page.getByRole('status', { name: 'Samples' })).toHaveText('10 101 samples');
  // Scaled, the sampled bars add to 36 like the counts, and sit near them: 6 of 36 at s = 7.
  expect(await sampledTotal(page)).toBeCloseTo(36, 6);
  const sampled = await bars(page, 'sampled');
  expect(sampled[7]).toBeGreaterThan(5.5);
  expect(sampled[7]).toBeLessThan(6.5);
  expect(sampled[2]).toBeGreaterThan(0.7);
  expect(sampled[2]).toBeLessThan(1.3);

  await page.getByRole('button', { name: 'Clear' }).click();
  expect(await bars(page, 'sampled')).toEqual({});
  expect(await bars(page, 'counted')).toEqual({ 7: 6 }); // the counts stay
  expect(await state(page)).toMatchObject({ n: 0, sigmaSampled: null });
  await expect(page.getByRole('status', { name: 'σ of X + Y, sampled' })).toHaveText('—');
});

test('the σ readouts compare σ_X + σ_Y and √(σ_X² + σ_Y²) with the exact and sampled σ of X + Y', async ({ page }) => {
  await open(page);
  const readout = (name) => page.getByRole('status', { name, exact: true });
  await expect(readout('σ_X')).toHaveText('1.71');
  await expect(readout('σ_Y')).toHaveText('1.71');
  await expect(readout('σ of X + Y, exact')).toHaveText('2.42');
  await expect(readout('σ_X + σ_Y')).toHaveText('3.42');
  await expect(readout('√(σ_X² + σ_Y²)')).toHaveText('2.42');
  await page.getByRole('button', { name: 'Draw 10 000', exact: true }).click();
  const s = await state(page);
  expect(s.sigmaSampled).toBeGreaterThan(2.35);
  expect(s.sigmaSampled).toBeLessThan(2.48);
  await expect(readout('σ of X + Y, sampled')).toHaveText(/^2\.[34]\d$/);
  // No other measure of spread is read out.
  await expect(page.locator('[data-mode="convolution"] .fw-displays')).not.toContainText(/FWHM|range|deviation/i);
});

test('State publishes single values, each with a label and unit', async ({ page }) => {
  await open(page);
  const { s, info } = await page.evaluate(() => {
    const i = window.toolHost.instances[0];
    return { s: i.state.snapshot(), info: i.state.describe() };
  });
  expect(Object.keys(s).sort()).toEqual(['count', 'hz', 'mode', 'n', 'picture', 'seed', 'shapeX', 'shapeY', 'sigmaLinear', 'sigmaQuad',
    'sigmaSampled', 'sigmaSum', 'sigmaX', 'sigmaY', 'sum', 'z'].sort());
  expect(s).toMatchObject({ mode: 'convolution', picture: 'dice', sum: 7, count: 6, n: 0, sigmaSampled: null });
  expect(s.sigmaX).toBeCloseTo(Math.sqrt(35 / 12), 12);
  expect(s.sigmaSum).toBeCloseTo(Math.sqrt(35 / 6), 12);
  expect(s.sigmaQuad).toBeCloseTo(Math.sqrt(35 / 6), 12);
  expect(s.sigmaLinear).toBeCloseTo(2 * Math.sqrt(35 / 12), 12);
  expect(Number.isInteger(s.seed)).toBe(true);
  for (const [k, v] of Object.entries(s)) {
    expect(v === null || ['number', 'string', 'boolean'].includes(typeof v), k).toBe(true);
    expect(typeof info[k]?.label, k).toBe('string');
    expect(typeof info[k]?.unit, k).toBe('string');
  }
});

/** Mount the Tool into a fresh box on the page, as an Activity's Part does, and run fn on it. */
const mountExtra = (page, setup) => page.evaluate(async (st) => {
  const { default: tool } = await import('/tools/gaussian-stats/gaussian-stats.js');
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;display:flex';
  document.body.append(box);
  window.extra = (window.extra ?? []);
  window.extra.push(tool.mount(box, 'convolution', st));
  return window.extra.length - 1;
}, setup);

test('a Setup can fix the seed, place the sum and choose the Picture; two mounts with one seed draw the same samples', async ({ page }) => {
  await open(page);
  const a = await mountExtra(page, { seed: 4120, sum: 9, picture: 'dice' });
  const b = await mountExtra(page, { seed: 4120 });
  const c = await mountExtra(page, {});
  const run = (i) => page.evaluate((k) => {
    const inst = window.extra[k];
    inst.controls.get('draw100').set();
    return { s: inst.state.snapshot(), saved: inst.serialize() };
  }, i);
  const [ra, rb, rc] = [await run(a), await run(b), await run(c)];
  expect(ra.s).toMatchObject({ seed: 4120, sum: 9, count: 4, picture: 'dice', n: 100 });
  expect(rb.s.seed).toBe(4120);
  expect(rb.s.sigmaSampled).toBe(ra.s.sigmaSampled);
  expect(rc.s.seed).not.toBe(4120);
  // The Standalone instance on the page was untouched by the others.
  expect((await state(page)).n).toBe(0);
});

test('the seed and the draws survive a reload: the same histogram comes back, and later draws carry on', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Draw 100', exact: true }).click();
  await sumBox(page).fill('10');
  await sumBox(page).press('Enter');
  const before = await state(page);
  const barsBefore = await bars(page, 'sampled');
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
  expect(await bars(page, 'sampled')).toEqual(barsBefore);
  expect(await bars(page, 'counted')).toEqual({ 7: 6, 10: 3 });
  const saved = await page.evaluate(() => window.toolHost.instances[0].serialize());
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('button', { name: 'Draw 100', exact: true }).click();
  expect(await bars(page, 'sampled')).not.toEqual(barsBefore); // fresh draws, not the first 100 again
  expect(await page.evaluate(() => window.toolHost.instances[0].serialize().drawn)).toBe(saved.drawn + 100);
});

test('Picture is a Control a Task can set and lock; an unknown Picture is refused', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const picture = window.toolHost.instances[0].controls.get('picture');
    picture.set('nowhere');
    picture.set('dice');
    picture.lock();
  });
  expect((await state(page)).picture).toBe('dice');
  await expect(page.getByRole('combobox', { name: 'Picture' })).toBeDisabled();
  await expect(page.getByRole('option', { name: 'Dice grid' })).toHaveCount(1);
});
