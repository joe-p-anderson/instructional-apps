import { test, expect } from '@playwright/test';
import { installCanvasTextRecorder, displayTexts } from './helpers/display-text.js';

// The Convolution Mode's Flip and slide Picture and its continuous shapes (ticket 03).

const PAGE = '/tools/gaussian-stats/';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page) => page.evaluate(() => window.toolHost.instances[0].state.snapshot());
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="convolution"]');
const picture = (page) => page.getByRole('combobox', { name: 'Picture' });
const slidePic = (page) => mode(page).locator('[data-display="picture"][data-picture="slide"]');
const binned = (page) => mode(page).locator('[data-display="sum"][data-histogram="binned"]');
const zHandle = (page) => page.getByRole('slider', { name: 'z', exact: true });
const curve = (page, which) => slidePic(page).locator(`[data-curve="${which}"]`).getAttribute('d');
/** The stretches of z the h(z) trace covers: [[from, to], …]. */
const trace = (page) => binned(page).locator('[data-trace="h"]').evaluateAll((els) =>
  els.map((e) => [Number(e.dataset.from), Number(e.dataset.to)]));

async function openSlide(page) {
  await open(page);
  await picture(page).selectOption('slide');
  await expect(slidePic(page)).toBeVisible();
}

test('the Picture Control switches between the Dice grid and Flip and slide, stacked over the binned histogram', async ({ page }) => {
  await open(page);
  const stage = mode(page).locator('.gs-stage');
  await expect(stage).toHaveAttribute('data-arrange', 'side');
  await expect(slidePic(page)).toBeHidden();
  await expect(binned(page)).toBeHidden();

  await picture(page).selectOption('slide');
  await expect(stage).toHaveAttribute('data-arrange', 'stack');
  await expect(slidePic(page)).toBeVisible();
  await expect(binned(page)).toBeVisible();
  await expect(mode(page).locator('[data-picture="dice"]')).toBeHidden();
  const picBox = await slidePic(page).boundingBox();
  const histBox = await binned(page).boundingBox();
  expect(picBox.y + picBox.height).toBeLessThanOrEqual(histBox.y + 1); // the Picture sits above
  expect((await state(page)).picture).toBe('slide');
  // The dice sum is the Dice grid's; the shapes are Flip and slide's.
  await expect(page.getByRole('spinbutton', { name: 'Sum s' })).toBeHidden();
  await expect(page.getByRole('combobox', { name: 'Shape of X' })).toBeVisible();

  await picture(page).selectOption('dice');
  await expect(stage).toHaveAttribute('data-arrange', 'side');
  await expect(mode(page).locator('[data-picture="dice"] [data-cell]')).toHaveCount(36);
  await expect(page.getByRole('combobox', { name: 'Shape of X' })).toBeHidden();
  expect(await state(page)).toMatchObject({ picture: 'dice', shapeX: 'die', shapeY: 'die' });
});

test('the product f·g has its own strip, with its axis in ms⁻²', async ({ page }) => {
  await openSlide(page);
  await expect(slidePic(page).locator('[data-strip="product"]')).toContainText('ms⁻²');
  for (const which of ['f', 'g', 'product']) expect(await curve(page, which), which).toMatch(/^M/);
});

test('arrow keys on the z handle slide g(z − x) and extend the h(z) trace; z and h(z) are in State', async ({ page }) => {
  await openSlide(page);
  const s0 = await state(page);
  const g0 = await curve(page, 'g');
  const p0 = await curve(page, 'product');
  expect(await trace(page)).toEqual([[s0.z, s0.z]]);

  await zHandle(page).focus();
  for (let i = 0; i < 5; i += 1) await page.keyboard.press('ArrowRight');
  const s1 = await state(page);
  expect(s1.z).toBeGreaterThan(s0.z);
  expect(await curve(page, 'g')).not.toBe(g0);
  expect(await curve(page, 'product')).not.toBe(p0);
  const [[from, to]] = await trace(page);
  expect(from).toBeCloseTo(s0.z, 6);
  expect(to).toBeCloseTo(s1.z, 6);
  expect(s1.hz).toBeGreaterThan(0);
  await expect(zHandle(page)).toHaveAttribute('aria-valuetext', new RegExp(`z = −?${Math.round(Math.abs(s1.z))} ms`));

  // Going back over visited z adds nothing; the trace only grows.
  await page.keyboard.press('ArrowLeft');
  expect(await trace(page)).toEqual([[from, to]]);
});

test('dragging the z handle moves the slide and sweeps the trace over every z it passes', async ({ page }) => {
  await openSlide(page);
  const s0 = await state(page);
  const box = await zHandle(page).boundingBox();
  const hist = await binned(page).boundingBox();
  const x0 = box.x + box.width / 2;
  const y0 = box.y + box.height / 2;
  await page.mouse.move(x0, y0);
  await page.mouse.down();
  await page.mouse.move(x0 + hist.width * 0.2, y0, { steps: 4 });
  await page.mouse.move(x0 + hist.width * 0.4, y0, { steps: 4 });
  await page.mouse.up();
  const s1 = await state(page);
  expect(s1.z).toBeGreaterThan(s0.z);
  const tr = await trace(page);
  expect(tr).toHaveLength(1);
  expect(tr[0][0]).toBeCloseTo(s0.z, 6);
  expect(tr[0][1]).toBeCloseTo(s1.z, 6);
});

test('the shape Controls group the Error sources apart from the abstract shapes; Start delay, subtracted is for Y only', async ({ page }) => {
  await openSlide(page);
  const groups = (name) => page.getByRole('combobox', { name }).evaluate((sel) =>
    [...sel.querySelectorAll('optgroup')].map((g) => ({ label: g.label, options: [...g.children].map((o) => o.textContent) })));
  const x = await groups('Shape of X');
  const y = await groups('Shape of Y');
  expect(x.map((g) => g.label)).toEqual(['Error sources', 'Abstract shapes']);
  expect(x[1].options).toEqual(['Uniform', 'Triangular', 'Exponential', 'Bimodal', 'Gaussian']);
  expect(x[0].options).not.toContain('Start delay, subtracted');
  expect(y[0].options).toContain('Start delay, subtracted');
  // There is no X − Y Control: the difference is built from a mirrored shape.
  await expect(mode(page).getByText(/X\s*[−-]\s*Y/)).toHaveCount(0);
});

test('each shape Control changes the Display, and clears the trace and the samples', async ({ page }) => {
  await openSlide(page);
  await zHandle(page).focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Draw 100', exact: true }).click();
  expect((await state(page)).n).toBe(100);

  const changes = [
    ['f', () => page.getByRole('combobox', { name: 'Shape of X' }).selectOption('uniform'), { shapeX: 'uniform', sigmaX: 20 }],
    ['g', () => page.getByRole('combobox', { name: 'Shape of Y' }).selectOption('bimodal'), { shapeY: 'bimodal', sigmaY: 20 }],
    ['f', async () => { const b = page.getByRole('spinbutton', { name: 'σ_X (ms)' }); await b.fill('45'); await b.press('Enter'); }, { sigmaX: 45 }],
    ['g', async () => { const b = page.getByRole('spinbutton', { name: 'σ_Y (ms)' }); await b.fill('8'); await b.press('Enter'); }, { sigmaY: 8 }],
  ];
  for (const [which, act, expected] of changes) {
    const before = await curve(page, which);
    await act();
    expect(await curve(page, which), JSON.stringify(expected)).not.toBe(before);
    const s = await state(page);
    expect(s).toMatchObject({ ...expected, n: 0 });
    expect(await trace(page)).toEqual([[s.z, s.z]]);
    await expect(binned(page).locator('[data-bar="sampled"]')).toHaveCount(0);
  }
});

test('Draw fills the binned histogram for any pair of shapes, and the sampled σ comes out near the quadrature sum', async ({ page }) => {
  await openSlide(page);
  const pairs = [['stopDelay', 'startDelaySubtracted'], ['exponential', 'uniform'], ['bimodal', 'resolution']];
  for (const [x, y] of pairs) {
    await page.getByRole('combobox', { name: 'Shape of X' }).selectOption(x);
    await page.getByRole('combobox', { name: 'Shape of Y' }).selectOption(y);
    await page.getByRole('button', { name: 'Draw 10 000', exact: true }).click();
    const s = await state(page);
    expect(s.n).toBe(10000);
    expect(s.sigmaQuad).toBeCloseTo(Math.hypot(s.sigmaX, s.sigmaY), 9);
    expect(s.sigmaSum / s.sigmaQuad).toBeCloseTo(1, 2);
    expect(Math.abs(s.sigmaSampled / s.sigmaQuad - 1), `${x} + ${y}`).toBeLessThan(0.04);
    // The bars are densities: they add to 1 when each is multiplied by its width.
    const area = await binned(page).locator('[data-bar="sampled"]').evaluateAll((els) =>
      els.reduce((a, e) => a + Number(e.dataset.density) * (Number(e.dataset.hi) - Number(e.dataset.lo)), 0));
    expect(area).toBeCloseTo(1, 6);
    await expect(page.getByRole('status', { name: 'σ of X + Y, sampled' })).toHaveText(/ms$/);
  }
});

test('with Y the start delay, subtracted, two skewed delays add to a nearly symmetric error with mean about 0', async ({ page }) => {
  await openSlide(page);
  await page.getByRole('combobox', { name: 'Shape of X' }).selectOption('stopDelay');
  await page.getByRole('combobox', { name: 'Shape of Y' }).selectOption('startDelaySubtracted');
  const s = await state(page);
  expect(s.sigmaSum).toBeCloseTo(36 * Math.SQRT2, 0);
  // h is even: h(z) = h(−z).
  const hAt = async (z) => {
    await page.evaluate((v) => window.toolHost.instances[0].controls.get('z').set(v), z);
    return (await state(page)).hz;
  };
  const a = await hAt(-30);
  const b = await hAt(30);
  expect(a).toBeGreaterThan(0);
  expect(b / a).toBeCloseTo(1, 6);
});

test('State adds the shapes, z and h(z), each with a label and unit; a Setup can place the shapes, σ’s and z', async ({ page }) => {
  await open(page);
  const out = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/gaussian-stats/gaussian-stats.js');
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;display:flex';
    document.body.append(box);
    const inst = tool.mount(box, 'convolution', { picture: 'slide', shapeX: 'exponential', sigmaX: 12, shapeY: 'gaussian', sigmaY: 5, z: 15, seed: 7 });
    const res = { s: inst.state.snapshot(), info: inst.state.describe(), ids: inst.controls.ids() };
    inst.destroy();
    box.remove();
    return res;
  });
  expect(out.s).toMatchObject({ picture: 'slide', shapeX: 'exponential', shapeY: 'gaussian', sigmaX: 12, sigmaY: 5, z: 15, seed: 7 });
  expect(out.s.hz).toBeGreaterThan(0);
  for (const k of ['shapeX', 'shapeY', 'z', 'hz']) {
    expect(typeof out.info[k]?.label, k).toBe('string');
    expect(typeof out.info[k]?.unit, k).toBe('string');
  }
  expect(out.info.z.unit).toBe('ms');
  expect(out.info.hz.unit).toBe('ms⁻¹');
  expect(out.ids).toEqual(expect.arrayContaining(['shapeX', 'shapeY', 'sigmaX', 'sigmaY', 'z']));
});

test('Flip and slide survives a reload: shapes, σ’s, z, the trace and the draws come back', async ({ page }) => {
  await openSlide(page);
  await page.getByRole('combobox', { name: 'Shape of X' }).selectOption('triangular');
  await zHandle(page).focus();
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowRight');
  await page.getByRole('button', { name: 'Draw 100', exact: true }).click();
  const before = await state(page);
  const traceBefore = await trace(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
  expect(await trace(page)).toEqual(traceBefore);
});

test('locking z stops the handle', async ({ page }) => {
  await openSlide(page);
  const z0 = (await state(page)).z;
  await page.evaluate(() => window.toolHost.instances[0].controls.get('z').lock());
  await expect(zHandle(page)).toHaveAttribute('aria-disabled', 'true');
  await zHandle(page).focus();
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).z).toBe(z0);
});

/** Resize the viewport so the visible Display area is `width` px wide, keeping the height. */
async function setDisplayWidth(page, width) {
  const vp = page.viewportSize();
  const now = await page.locator('.fw-displays:visible').evaluate((e) => e.getBoundingClientRect().width);
  await page.setViewportSize({ width: Math.round(vp.width - (now - width)), height: vp.height });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}

test('stacked, Flip and slide and the histogram fit without scrolling, every label inside its Display at the text floor', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await installCanvasTextRecorder(page);
  await openSlide(page);
  await page.getByRole('checkbox', { name: 'Show σ triangle', exact: true }).check();
  await page.getByRole('button', { name: 'Draw 10 000', exact: true }).click();
  await page.evaluate(() => window.toolHost.instances[0].controls.get('z').set(30));
  const min = await page.evaluate(() => window.toolHost.tool.minDisplayWidth);
  for (const width of [null, min]) {
    if (width) await setDisplayWidth(page, width);
    const where = width ? `${width} px Display` : '1366×768';
    expect(await mode(page).locator('.fw-displays').evaluate((e) => e.scrollHeight - e.clientHeight), where).toBeLessThanOrEqual(0);
    for (const display of [slidePic(page), binned(page)]) {
      const outside = await display.evaluate((box) => {
        const b = box.getBoundingClientRect();
        return [...box.querySelectorAll('text')].filter((t) => {
          const r = t.getBoundingClientRect();
          return r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.top < b.top - 0.5 || r.bottom > b.bottom + 0.5;
        }).map((t) => t.textContent);
      });
      expect(outside, where).toEqual([]);
    }
    const small = (await displayTexts(page)).filter((x) => x.px < 12).map((x) => `${x.px} px ${x.text}`);
    expect(small, where).toEqual([]);
  }
});
