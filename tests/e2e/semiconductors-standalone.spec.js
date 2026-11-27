import { test, expect } from '@playwright/test';
import { installCanvasTextRecorder, displayTexts } from './helpers/display-text.js';

const PAGE = '/tools/semiconductors/';

async function open(page) {
  await installCanvasTextRecorder(page);
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

/** The State of the Mode at `index` (0 Atoms, 1 Bulk, 2 Junction). */
const state = (page, index = 0) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), index);
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const atomCount = (page) => page.getByRole('slider', { name: 'Number of atoms', exact: true });
const spacing = (page) => page.getByRole('slider', { name: 'Spacing a (Å)', exact: true });

test('the Standalone page loads all three Mode tabs, opening on Atoms', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Bands and Junctions');
  const tabs = page.getByRole('tab');
  await expect(tabs).toHaveText(['Atoms', 'Bulk', 'Junction']);
  await expect(page.getByRole('tab', { name: 'Atoms' })).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.tool.layout)).toBe('side');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(['atoms', 'bulk', 'junction']);
  await expect(atomCount(page)).toBeVisible();
  await expect(spacing(page)).toBeVisible();

  for (const [name, mode] of [['Bulk', 'bulk'], ['Junction', 'junction']]) {
    await page.getByRole('tab', { name }).click();
    await expect(page.getByRole('tab', { name })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`[data-mode="${mode}"] .fw-display`)).toBeVisible();
  }
  const ids = await page.evaluate(() => window.toolHost.instances.map((i) => i.displays.map((d) => d.id)));
  expect(ids).toEqual([['atoms'], ['bulk'], ['junction']]);
  const shots = await page.evaluate(() => Promise.all(window.toolHost.instances.map((i) => i.displays[0].snapshot())));
  for (const png of shots) expect(png).toMatch(/^data:image\/png;base64,/);
  expect(await state(page, 1)).toMatchObject({ mode: 'bulk' });
  expect(await state(page, 2)).toMatchObject({ mode: 'junction' });
});

test('Atoms State publishes the Mode, N, the spacing, the band width and the gap, each described', async ({ page }) => {
  await open(page);
  const { s, info, ids } = await page.evaluate(() => {
    const i = window.toolHost.instances[0];
    return { s: i.state.snapshot(), info: i.state.describe(), ids: i.controls.ids() };
  });
  expect(ids.sort()).toEqual(['N', 'spacing']);
  expect(s).toMatchObject({ mode: 'atoms', N: 2, many: false, spacing: 2.35 });
  for (const k of ['bandWidth', 'upperBandWidth', 'gap']) expect(typeof s[k], k).toBe('number');
  expect(s.bandWidth).toBeGreaterThan(0);
  expect(info.spacing.unit).toBe('Å');
  expect(info.bandWidth.unit).toBe('eV');
  expect(info.gap.unit).toBe('eV');
  for (const k of Object.keys(s)) expect(info[k], k).toBeTruthy();
});

test('the atom-count slider steps 1, 2, 4, 8, 16, many from the keyboard', async ({ page }) => {
  await open(page);
  const slider = atomCount(page);
  await slider.focus();
  await page.keyboard.press('Home');
  expect((await state(page)).N).toBe(1);
  await expect(slider).toHaveAttribute('aria-valuetext', '1 atom');
  const seen = [];
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('ArrowRight');
    seen.push((await state(page)).N);
  }
  expect(seen.slice(0, 4)).toEqual([2, 4, 8, 16]);
  const s = await state(page);
  expect(s.many).toBe(true);
  await expect(slider).toHaveAttribute('aria-valuetext', 'many atoms');
  await expect(page.getByRole('status', { name: 'Atoms' })).toHaveText('many');
});

test('one atom has no splitting; more atoms and closer spacing spread the levels', async ({ page }) => {
  await open(page);
  await atomCount(page).focus();
  await page.keyboard.press('Home');
  const one = await state(page);
  expect(one.bandWidth).toBe(0);
  expect(one.upperBandWidth).toBe(0);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const four = await state(page);
  expect(four.N).toBe(4);
  expect(four.bandWidth).toBeGreaterThan(0);

  await spacing(page).focus();
  await page.keyboard.press('End');
  const far = await state(page);
  expect(far.spacing).toBe(6);
  await page.keyboard.press('Home');
  const near = await state(page);
  expect(near.bandWidth).toBeGreaterThan(far.bandWidth);
  expect(near.gap).toBeLessThan(far.gap);
});

test('at "many" the bands keep a gap, which closes in as the spacing shrinks', async ({ page }) => {
  await open(page);
  await atomCount(page).focus();
  await page.keyboard.press('End');
  const atCrystal = await state(page);
  expect(atCrystal.many).toBe(true);
  expect(atCrystal.gap).toBeGreaterThan(0);
  await spacing(page).focus();
  await page.keyboard.press('Home');
  const close = await state(page);
  expect(close.gap).toBeGreaterThan(0);
  expect(close.gap).toBeLessThan(atCrystal.gap);
  expect(close.bandWidth).toBeGreaterThan(atCrystal.bandWidth);
});

test('the Display draws the wells, the levels and the crystal-spacing marker, and redraws on change', async ({ page }) => {
  await open(page);
  await settle(page);
  const drawn = async () => (await displayTexts(page)).map((t) => t.text);
  expect(await drawn()).toContain('crystal');
  const before = await page.evaluate(() => window.toolHost.instances[0].displays[0].snapshot());
  await atomCount(page).focus();
  await page.keyboard.press('End');
  await settle(page);
  const after = await page.evaluate(() => window.toolHost.instances[0].displays[0].snapshot());
  expect(after).not.toBe(before);
  expect(await drawn()).toContain('gap');
  // toScreen maps a point on the row of wells to a point inside the canvas.
  const inside = await page.evaluate(() => {
    const d = window.toolHost.instances[0].displays[0];
    const p = d.toScreen(0, -8);
    const r = document.querySelector('[data-mode="atoms"] [data-display="atoms"] canvas').getBoundingClientRect();
    return p && p.x >= r.left && p.x <= r.right && p.y >= r.top && p.y <= r.bottom;
  });
  expect(inside).toBe(true);
});

test('serialize and restore round-trip N and the spacing, and the Mode mounts twice independently', async ({ page }) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const i = window.toolHost.instances[0];
    i.restore({ N: 1000, spacing: 3 });
    const saved = i.serialize();
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    const box = document.createElement('div');
    document.body.append(box);
    const a = tool.mount(box, 'atoms', { N: 1 });
    const b = tool.mount(box, 'atoms', { N: 8, spacing: 4 });
    a.controls.get('spacing').set(5);
    const out = { saved, s: i.state.snapshot(), a: a.state.snapshot(), b: b.state.snapshot() };
    a.destroy(); b.destroy(); box.remove();
    return out;
  });
  expect(r.saved).toEqual({ N: 1000, spacing: 3 });
  expect(r.s).toMatchObject({ N: 1000, many: true, spacing: 3 });
  expect(r.a).toMatchObject({ N: 1, spacing: 5 });
  expect(r.b).toMatchObject({ N: 8, spacing: 4 });
});
