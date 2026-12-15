// Gaussian Statistics, Convolution Mode: the σ triangle, a Revealable layer (ticket 05).
import { test, expect } from '@playwright/test';
import { installCanvasTextRecorder, displayTexts } from './helpers/display-text.js';

const PAGE = '/tools/gaussian-stats/';

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="convolution"]');
const triangle = (page) => mode(page).locator('[data-display="triangle"]');
const toggle = (page) => page.getByRole('checkbox', { name: 'Show σ triangle', exact: true });
const layer = (page, how) => page.evaluate((how) => window.toolHost.instances[0].controls.get('triangle')[how](), how);

test('the σ triangle is a Control, off in Standalone mode, with nothing of it drawn', async ({ page }) => {
  await open(page);
  const { LAYERS, ids } = await page.evaluate(async () => {
    const { LAYERS } = await import('/tools/gaussian-stats/layers.js');
    return { LAYERS, ids: window.toolHost.instances[0].controls.ids() };
  });
  expect(LAYERS.convolution).toEqual(['triangle']);
  for (const id of LAYERS.convolution) expect(ids, id).toContain(id);
  await expect(toggle(page)).toBeVisible();
  await expect(toggle(page)).not.toBeChecked();
  await expect(triangle(page)).toBeHidden();
  await expect(triangle(page).locator('[data-side]')).toHaveCount(0);
});

/** The drawn sides: { side: length in px }. */
const sides = (page) => triangle(page).locator('[data-side]').evaluateAll((els) =>
  Object.fromEntries(els.map((e) => [e.dataset.side, Number(e.dataset.length)])));
const readoutTexts = (page) => mode(page).locator('.gs-readouts [role="status"]').allTextContents();

test('ticking draws the legs to one scale, labelled with their values, and leaves the readouts as they were', async ({ page }) => {
  await open(page);
  const before = await readoutTexts(page);
  await toggle(page).check();
  await expect(triangle(page)).toBeVisible();
  const len = await sides(page);
  // Two dice: σ_X = σ_Y = √(35/12) = 1.708, so equal legs and a hypotenuse √2 times as long.
  expect(len.x).toBeGreaterThan(40);
  expect(len.y).toBeCloseTo(len.x, 1);
  expect(len.quad / len.x).toBeCloseTo(Math.SQRT2, 2);
  expect(len.sampled).toBeUndefined(); // no samples yet, nothing to measure
  await expect(triangle(page)).toContainText('σX = 1.71');
  await expect(triangle(page)).toContainText('σY = 1.71');
  await expect(triangle(page)).toContainText('= 2.42');
  expect(await readoutTexts(page)).toEqual(before);

  await toggle(page).uncheck();
  await expect(triangle(page)).toBeHidden();
  await expect(triangle(page).locator('[data-side]')).toHaveCount(0);
  expect(await readoutTexts(page)).toEqual(before);
});

test('the sampled σ is laid along the hypotenuse once there are samples, to the same scale', async ({ page }) => {
  await open(page);
  await toggle(page).check();
  await page.getByRole('button', { name: 'Draw 1', exact: true }).click();
  expect((await sides(page)).sampled).toBeUndefined(); // one sample has no σ
  await page.getByRole('button', { name: 'Draw 10 000' }).click();
  const st = await page.evaluate(() => window.toolHost.instances[0].state.snapshot());
  const len = await sides(page);
  expect(len.sampled / len.x).toBeCloseTo(st.sigmaSampled / st.sigmaX, 2);
  await expect(triangle(page)).toContainText(`sampled σ = ${st.sigmaSampled.toPrecision(3)}`);
  await page.getByRole('button', { name: 'Clear' }).click();
  expect((await sides(page)).sampled).toBeUndefined();
});

test('a hidden triangle Control leaves no trace in the Display while State keeps publishing; show brings it back', async ({ page }) => {
  await open(page);
  await toggle(page).check();
  await page.getByRole('button', { name: 'Draw 100' }).click();
  const before = await page.evaluate(() => window.toolHost.instances[0].state.snapshot());
  const readouts = await readoutTexts(page);

  await layer(page, 'hide');
  await expect(toggle(page)).toBeHidden();
  await expect(triangle(page)).toBeHidden();
  expect(await triangle(page).locator('svg *').count()).toBe(0);
  await expect(mode(page).locator('.fw-displays')).not.toContainText('σ triangle');
  expect(await readoutTexts(page)).toEqual(readouts);
  await page.getByRole('button', { name: 'Draw 100' }).click();
  const after = await page.evaluate(() => window.toolHost.instances[0].state.snapshot());
  expect(after).toMatchObject({ sigmaX: before.sigmaX, sigmaY: before.sigmaY, sigmaQuad: before.sigmaQuad, n: 200 });
  expect(after.sigmaSampled).toEqual(expect.any(Number));

  await layer(page, 'show');
  await expect(toggle(page)).toBeChecked();
  await expect(triangle(page)).toBeVisible();
  expect(Object.keys(await sides(page)).sort()).toEqual(['quad', 'sampled', 'x', 'y']);
});

test('a reload keeps the triangle ticked', async ({ page }) => {
  await open(page);
  await toggle(page).check();
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  await expect(toggle(page)).toBeChecked();
  await expect(triangle(page).locator('[data-side="x"]')).toHaveCount(1);
});

/** Resize the viewport so the Display area is `width` px wide, keeping the height. */
async function setDisplayWidth(page, width) {
  const vp = page.viewportSize();
  const now = await page.locator('.fw-displays:visible').evaluate((e) => e.getBoundingClientRect().width);
  await page.setViewportSize({ width: Math.round(vp.width - (now - width)), height: vp.height });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test('with the triangle shown the Display never scrolls and every label sits inside it at the text floor, down to the minimum Display width', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await installCanvasTextRecorder(page);
  await open(page);
  await toggle(page).check();
  await page.getByRole('button', { name: 'Draw 10 000' }).click();
  const min = await page.evaluate(() => window.toolHost.tool.minDisplayWidth);
  for (const width of [null, min]) {
    if (width) await setDisplayWidth(page, width);
    const where = width ? `${width} px Display` : '1366×768';
    expect(await mode(page).locator('.fw-displays').evaluate((e) => e.scrollHeight - e.clientHeight), where).toBeLessThanOrEqual(0);
    const outside = await triangle(page).evaluate((box) => {
      const b = box.getBoundingClientRect();
      return [...box.querySelectorAll('text')].filter((t) => {
        const r = t.getBoundingClientRect();
        return r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5;
      }).map((t) => t.textContent);
    });
    expect(outside, where).toEqual([]);
    const small = (await displayTexts(page)).filter((x) => x.px < 12).map((x) => `${x.px} px ${x.text}`);
    expect(small, where).toEqual([]);
    const len = await sides(page);
    expect(len.x, where).toBeGreaterThan(30);
    expect(len.sampled, where).toBeGreaterThan(0);
  }
});
