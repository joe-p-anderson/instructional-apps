import { test, expect } from '@playwright/test';
import { installCanvasTextRecorder, displayTexts } from './helpers/display-text.js';

// The Convolution Mode's Joint plane Picture (ticket 04): sampled (x, y) points with the band
// x + y = z, one histogram bin wide, beside the binned sum histogram.

const PAGE = '/tools/gaussian-stats/';

const state = (page) => page.evaluate(() => window.toolHost.instances[0].state.snapshot());
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="convolution"]');
const picture = (page) => page.getByRole('combobox', { name: 'Picture' });
const joint = (page) => mode(page).locator('[data-display="picture"][data-picture="joint"]');
const binned = (page) => mode(page).locator('[data-display="sum"][data-histogram="binned"]');
const zHandle = (page) => page.getByRole('slider', { name: 'z', exact: true });
const draw = (page, label) => page.getByRole('button', { name: label, exact: true }).click();

/** What the plane says about its band, and the histogram's highlighted bar. */
async function band(page) {
  const plane = await joint(page).evaluate((e) => ({
    count: Number(e.dataset.bandCount), lo: Number(e.dataset.bandLo), hi: Number(e.dataset.bandHi), points: Number(e.dataset.points),
    marked: e.querySelectorAll('[data-points="band"]').length }));
  const bar = await binned(page).locator('[data-band-bar]').evaluateAll((els) =>
    els.map((e) => ({ lo: Number(e.dataset.lo), hi: Number(e.dataset.hi), count: Number(e.dataset.count) })));
  return { ...plane, bar };
}

async function openJoint(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await picture(page).selectOption('joint');
  await expect(joint(page)).toBeVisible();
}

test('the Joint plane sits beside the binned histogram, with the exact convolution drawn whole, and asks for samples', async ({ page }) => {
  await openJoint(page);
  await expect(mode(page).locator('.gs-stage')).toHaveAttribute('data-arrange', 'side');
  await expect(binned(page)).toBeVisible();
  const pic = await joint(page).boundingBox();
  const hist = await binned(page).boundingBox();
  expect(pic.x + pic.width).toBeLessThanOrEqual(hist.x + 1); // side by side
  expect((await state(page)).picture).toBe('joint');
  await expect(page.getByRole('combobox', { name: 'Shape of X' })).toBeVisible();
  // The whole curve of the sum, not only where z has been.
  const trace = await binned(page).locator('[data-trace="h"]').evaluateAll((els) => els.map((e) => [Number(e.dataset.from), Number(e.dataset.to)]));
  expect(trace).toHaveLength(1);
  expect(trace[0][1] - trace[0][0]).toBeGreaterThan(50);
  // No samples yet: the plane says to draw some.
  await expect(joint(page)).toContainText(/Draw/);
  expect((await band(page)).points).toBe(0);
});

test('drawing fills the plane with the Mode’s own samples; the points in the band match the bar at z', async ({ page }) => {
  await openJoint(page);
  await draw(page, 'Draw 10 000');
  const s = await state(page);
  expect(s.n).toBe(10000);
  await expect(joint(page)).not.toContainText(/Draw/);
  const b = await band(page);
  expect(b.points).toBe(10000);
  expect(b.hi - b.lo).toBeGreaterThan(0);
  expect(b.lo).toBeLessThanOrEqual(s.z);
  expect(b.hi).toBeGreaterThan(s.z);
  expect(b.marked).toBe(1);
  // One highlighted bar, the bin of z, with the same count and width as the band.
  expect(b.bar).toEqual([{ lo: b.lo, hi: b.hi, count: b.count }]);
  // The width of every bar is the band's.
  const widths = await binned(page).locator('[data-bar="sampled"]').evaluateAll((els) => els.map((e) => Number(e.dataset.hi) - Number(e.dataset.lo)));
  for (const w of widths) expect(w).toBeCloseTo(b.hi - b.lo, 9);
  await expect(joint(page)).toContainText(new RegExp(`${b.count}`));
});

test('arrow keys on the z handle move the band, and its count follows the bar at z', async ({ page }) => {
  await openJoint(page);
  await draw(page, 'Draw 10 000');
  // Start at the low tail, where the band is nearly empty.
  await page.evaluate(() => window.toolHost.instances[0].controls.get('z').set(-1e6));
  const b0 = await band(page);
  await zHandle(page).focus();
  for (let i = 0; i < 4; i += 1) await page.keyboard.press('Shift+ArrowRight');
  const b1 = await band(page);
  expect(b1.lo).toBeGreaterThan(b0.lo);
  expect(b1.count).toBeGreaterThan(b0.count);
  expect(b1.bar).toEqual([{ lo: b1.lo, hi: b1.hi, count: b1.count }]);
});

test('dragging the z handle moves the band and changes the count', async ({ page }) => {
  await openJoint(page);
  await draw(page, 'Draw 10 000');
  await page.evaluate(() => window.toolHost.instances[0].controls.get('z').set(-1e6));
  const b0 = await band(page);
  const box = await zHandle(page).boundingBox();
  const hist = await binned(page).boundingBox();
  const x0 = box.x + box.width / 2;
  const y0 = box.y + box.height / 2;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + hist.width * 0.4, y0, { steps: 5 });
  await page.mouse.up();
  const b1 = await band(page);
  expect(b1.lo).toBeGreaterThan(b0.lo);
  expect(b1.count).not.toBe(b0.count);
  expect(b1.bar).toEqual([{ lo: b1.lo, hi: b1.hi, count: b1.count }]);
});

test('Clear empties the plane again; the Joint plane survives a reload', async ({ page }) => {
  await openJoint(page);
  await draw(page, 'Draw 100');
  await page.evaluate(() => window.toolHost.instances[0].controls.get('z').set(10));
  const before = await state(page);
  const b = await band(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
  expect(await band(page)).toEqual(b);
  await draw(page, 'Clear');
  expect((await band(page)).points).toBe(0);
  await expect(joint(page)).toContainText(/Draw/);
});

/** Resize the viewport so the visible Display area is `width` px wide, keeping the height. */
async function setDisplayWidth(page, width) {
  const vp = page.viewportSize();
  const now = await page.locator('.fw-displays:visible').evaluate((e) => e.getBoundingClientRect().width);
  await page.setViewportSize({ width: Math.round(vp.width - (now - width)), height: vp.height });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test('with tens of thousands of points the band still moves promptly, and everything fits at the text floor', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await installCanvasTextRecorder(page);
  await openJoint(page);
  for (let i = 0; i < 5; i += 1) await draw(page, 'Draw 10 000');
  expect((await band(page)).points).toBe(50000);
  await zHandle(page).focus();
  const ms = await page.evaluate(async () => {
    const t0 = performance.now();
    for (let i = 0; i < 10; i += 1) {
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    }
    return (performance.now() - t0) / 10;
  });
  expect(ms, 'ms per band move').toBeLessThan(150);
  const b = await band(page);
  expect(b.bar).toEqual([{ lo: b.lo, hi: b.hi, count: b.count }]);

  const min = await page.evaluate(() => window.toolHost.tool.minDisplayWidth);
  for (const width of [null, min]) {
    if (width) await setDisplayWidth(page, width);
    const where = width ? `${width} px Display` : '1366×768';
    expect(await mode(page).locator('.fw-displays').evaluate((e) => e.scrollHeight - e.clientHeight), where).toBeLessThanOrEqual(0);
    for (const display of [joint(page), binned(page)]) {
      const outside = await display.evaluate((box) => {
        const r0 = box.getBoundingClientRect();
        return [...box.querySelectorAll('text')].filter((t) => {
          const r = t.getBoundingClientRect();
          return r.left < r0.left - 0.5 || r.right > r0.right + 0.5 || r.top < r0.top - 0.5 || r.bottom > r0.bottom + 0.5;
        }).map((t) => t.textContent);
      });
      expect(outside, where).toEqual([]);
    }
    const small = (await displayTexts(page)).filter((x) => x.px < 12).map((x) => `${x.px} px ${x.text}`);
    expect(small, where).toEqual([]);
  }
});
