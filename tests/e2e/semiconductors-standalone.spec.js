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

// ── Bulk Mode ──

const BULK = 1;
const bulk = (page) => page.locator('[data-mode="bulk"]');
async function openBulk(page) {
  await open(page);
  await page.getByRole('tab', { name: 'Bulk' }).click();
  await settle(page);
}
const material = (page) => bulk(page).getByRole('combobox', { name: 'Material', exact: true });
const gapSlider = (page) => bulk(page).getByRole('slider', { name: 'Gap Eg (eV)', exact: true });
const temperature = (page) => bulk(page).getByRole('slider', { name: 'Temperature T (K)', exact: true });
const bulkShot = (page) => page.evaluate((i) => window.toolHost.instances[i].displays[0].snapshot(), BULK);
const geometry = (page) => page.evaluate((i) => window.toolHost.instances[i].displays[0].geometry(), BULK);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('Bulk State publishes the material, E_g, T, the view, paused, E_F and both carrier densities, each described', async ({ page }) => {
  await openBulk(page);
  const { s, info, ids } = await page.evaluate((i) => {
    const m = window.toolHost.instances[i];
    return { s: m.state.snapshot(), info: m.state.describe(), ids: m.controls.ids() };
  }, BULK);
  expect(ids.sort()).toEqual(['Eg', 'T', 'material', 'pause', 'tilt', 'view']);
  expect(s).toMatchObject({ mode: 'bulk', material: 'filled', Eg: 1.1, T: 300, view: 'water', paused: false });
  for (const k of ['EF', 'n', 'p', 'Ec', 'Ev']) expect(typeof s[k], k).toBe('number');
  expect(info.Eg.unit).toBe('eV');
  expect(info.T.unit).toBe('K');
  expect(info.EF.unit).toBe('eV');
  for (const k of Object.keys(s)) expect(info[k], k).toBeTruthy();
});

test('Bulk: a metal\'s E_F lies in its band; a cold filled band has no carriers, and warming it adds them with E_F mid-gap', async ({ page }) => {
  await openBulk(page);
  await material(page).selectOption('metal');
  const metal = await state(page, BULK);
  expect(metal.material).toBe('metal');
  expect(metal.EF).toBeGreaterThan(metal.Ec);
  await expect(gapSlider(page)).toBeHidden();

  await material(page).selectOption('filled');
  await expect(gapSlider(page)).toBeVisible();
  await temperature(page).focus();
  await page.keyboard.press('Home');
  const cold = await state(page, BULK);
  expect(cold.T).toBe(0);
  expect(cold.n).toBe(0);
  expect(cold.p).toBe(0);
  await page.keyboard.press('End');
  const hot = await state(page, BULK);
  expect(hot.n).toBeGreaterThan(0);
  expect(hot.EF).toBeCloseTo((hot.Ec + hot.Ev) / 2, 6);

  // A wider gap at the same temperature holds fewer carriers.
  await gapSlider(page).focus();
  await page.keyboard.press('End');
  const wide = await state(page, BULK);
  expect(wide.Eg).toBe(6);
  expect(wide.n).toBeLessThan(hot.n);
});

test('Bulk: the gap slider marks a semiconductor region and an insulator region, and names the current one', async ({ page }) => {
  await openBulk(page);
  const regions = bulk(page).locator('.sc-gap-regions');
  await expect(regions).toContainText('semiconductor');
  await expect(regions).toContainText('insulator');
  const cls = bulk(page).getByRole('status', { name: 'Gap class' });
  await expect(cls).toContainText('semiconductor');
  await gapSlider(page).focus();
  await page.keyboard.press('End');
  await expect(cls).toContainText('insulator');
  expect((await state(page, BULK)).gapClass).toBe('insulator');
});

test('Bulk: the Display draws the slab, the f(E) strip and the labelled E_c, E_v and E_F lines', async ({ page }) => {
  await openBulk(page);
  const drawn = (await displayTexts(page)).map((t) => t.text);
  for (const label of ['f(E)', 'E', 'c', 'v', 'F']) expect(drawn, label).toContain(label);
  const g = await geometry(page);
  expect(Object.keys(g.labels).sort()).toEqual(['E_F', 'E_c', 'E_v']);
  // E_c above E_F above E_v (energy up), and the strip sits to the slab's right.
  expect(g.Ec).toBeLessThan(g.EF);
  expect(g.EF).toBeLessThan(g.Ev);
  expect(g.strip.L).toBeGreaterThan(g.slab.R);
  expect(g.strip.T).toBe(g.slab.T);
  expect(g.strip.B).toBe(g.slab.B);
});

test('Bulk: the Water/Textbook toggle changes the styling but not the band-edge geometry', async ({ page }) => {
  await openBulk(page);
  await bulk(page).getByRole('button', { name: 'Pause' }).click();
  expect((await state(page, BULK)).paused).toBe(true);
  const water = { g: await geometry(page), png: await bulkShot(page) };
  expect(water.g.Ec).toBeLessThan(water.g.Ev); // energy points up: E_c is drawn above E_v
  await bulk(page).getByRole('radio', { name: 'Textbook' }).check();
  expect((await state(page, BULK)).view).toBe('textbook');
  const book = { g: await geometry(page), png: await bulkShot(page) };
  expect(book.g).toEqual(water.g);
  expect(book.png).not.toBe(water.png);
  // The toggle is keyboard-operable: arrow back to Water.
  await bulk(page).getByRole('radio', { name: 'Textbook' }).focus();
  await page.keyboard.press('ArrowLeft');
  expect((await state(page, BULK)).view).toBe('water');
});

test('Bulk: the ripples animate, and pause stops them', async ({ page }) => {
  await openBulk(page);
  await material(page).selectOption('metal');
  const a = await bulkShot(page);
  await wait(250);
  const b = await bulkShot(page);
  expect(b).not.toBe(a);
  await bulk(page).getByRole('button', { name: 'Pause' }).click();
  await expect(bulk(page).getByRole('button', { name: 'Pause' })).toHaveAttribute('aria-pressed', 'true');
  const c = await bulkShot(page);
  await wait(250);
  expect(await bulkShot(page)).toBe(c);
  await page.evaluate((i) => window.toolHost.instances[i].controls.get('pause').set(false), BULK);
  expect((await state(page, BULK)).paused).toBe(false);
});

test('Bulk: under prefers-reduced-motion nothing animates, and surfaces are still drawn', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openBulk(page);
  await material(page).selectOption('metal');
  const a = await bulkShot(page);
  await wait(250);
  expect(await bulkShot(page)).toBe(a);
  expect((await geometry(page)).ripples.some((r) => r > 0)).toBe(true);
});

test('Bulk: ripples only where a band has carriers and headroom', async ({ page }) => {
  await openBulk(page);
  await temperature(page).focus();
  await page.keyboard.press('Home');
  expect((await geometry(page)).ripples).toEqual([0, 0]); // a cold filled band: full below, empty above
  await material(page).selectOption('metal');
  const metal = (await geometry(page)).ripples;
  expect(metal[0]).toBe(0);
  expect(metal[1]).toBeGreaterThan(0);
});

test('Bulk: carriers are drawn as liquid: a thin film above E_c and missing liquid under E_v, none when cold or insulating', async ({ page }) => {
  await openBulk(page);
  const liquid = async () => {
    const g = await geometry(page);
    const c = g.bands.find((b) => b.id === 'conduction'); const v = g.bands.find((b) => b.id === 'valence');
    return { film: c.bottom - c.surface, gap: v.surface - v.top, height: c.bottom - c.top };
  };
  const room = await liquid();
  expect(room.film).toBeGreaterThanOrEqual(2);
  expect(room.film).toBeLessThan(room.height / 4);
  expect(room.gap).toBeCloseTo(room.film, 6);
  await temperature(page).focus();
  await page.keyboard.press('End');
  expect((await liquid()).film).toBeGreaterThan(room.film);
  await page.keyboard.press('Home');
  expect(await liquid()).toMatchObject({ film: 0, gap: 0 });
  await page.evaluate((i) => window.toolHost.instances[i].restore({ T: 300, Eg: 5 }), BULK);
  expect(await liquid()).toMatchObject({ film: 0, gap: 0 });
});

test('Bulk: serialize and restore round-trip its Controls; the loop stops on destroy; it mounts twice independently', async ({ page }) => {
  await openBulk(page);
  const r = await page.evaluate(async (i) => {
    const m = window.toolHost.instances[i];
    m.controls.get('pause').set(true);
    m.restore({ material: 'metal', Eg: 2, T: 100, view: 'textbook', paused: true });
    const saved = m.serialize();
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    const box = document.createElement('div');
    box.style.cssText = 'width:600px;height:400px';
    document.body.append(box);
    const a = tool.mount(box, 'bulk', { material: 'metal' });
    const b = tool.mount(box, 'bulk', { Eg: 4, T: 600, view: 'textbook' });
    b.controls.get('pause').set(true);
    a.controls.get('T').set(50);
    const out = { saved, s: m.state.snapshot(), a: a.state.snapshot(), b: b.state.snapshot() };
    // Count animation frames requested once both are gone.
    a.destroy(); b.destroy(); box.remove();
    let frames = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => { frames += 1; return raf(fn); };
    await new Promise((res) => setTimeout(res, 200));
    window.requestAnimationFrame = raf;
    out.frames = frames;
    return out;
  }, BULK);
  expect(r.saved).toEqual({ material: 'metal', Eg: 2, T: 100, tilt: 0, view: 'textbook', paused: true });
  expect(r.s).toMatchObject({ material: 'metal', Eg: 2, T: 100, view: 'textbook', paused: true });
  expect(r.a).toMatchObject({ material: 'metal', T: 50, view: 'water', paused: false });
  expect(r.b).toMatchObject({ material: 'filled', Eg: 4, T: 600, view: 'textbook', paused: true });
  expect(r.frames).toBe(0);
});

// ── Bulk: the tilt ──

const tiltSlider = (page) => bulk(page).getByRole('slider', { name: 'Tilt (applied field)', exact: true });

test('Bulk: the tilt publishes the field, a "tilt applied" flag, the electron and hole drift and the current, each described', async ({ page }) => {
  await openBulk(page);
  const flat = await state(page, BULK);
  expect(flat).toMatchObject({ tilt: 0, tiltApplied: false, electronDrift: 0, holeDrift: 0, current: 0 });
  await tiltSlider(page).focus();
  await page.keyboard.press('End');
  const s = await state(page, BULK);
  expect(s.tilt).toBe(1);
  expect(s.tiltApplied).toBe(true);
  // A warm semiconductor: electrons and holes drift opposite ways, and both carry current along the field.
  expect(s.electronDrift).toBeLessThan(0);
  expect(s.holeDrift).toBeGreaterThan(0);
  expect(s.electronCurrent).toBeGreaterThan(0);
  expect(s.holeCurrent).toBeGreaterThan(0);
  expect(s.current).toBeGreaterThan(0);
  const info = await page.evaluate((i) => window.toolHost.instances[i].state.describe(), BULK);
  for (const k of ['tilt', 'tiltApplied', 'electronDrift', 'holeDrift', 'electronCurrent', 'holeCurrent', 'current']) {
    expect(info[k], k).toBeTruthy();
  }
  // The bands slope (rising rightward on screen for a positive field); the indicator agrees on the current.
  const g = await geometry(page);
  const c = g.bands.find((b) => b.id === 'conduction');
  expect(c.topRight).toBeLessThan(c.top);
  expect(g.currents.map((x) => [x.carriers, x.carrier, x.current])).toEqual([['holes', 1, 1], ['electrons', -1, 1]]);
  await expect(bulk(page).getByRole('status', { name: 'Current' })).toContainText('→');
  await page.keyboard.press('Home');
  expect((await state(page, BULK)).current).toBeLessThan(0);
  await expect(bulk(page).getByRole('status', { name: 'Current' })).toContainText('←');
});

test('Bulk: a tilted full band does not move, a tilted metal does, in both views', async ({ page }) => {
  await openBulk(page);
  await tiltSlider(page).focus();
  await page.keyboard.press('End');
  await temperature(page).focus();
  await page.keyboard.press('Home'); // cold filled band
  for (const view of ['Water', 'Textbook']) {
    await bulk(page).getByRole('radio', { name: view }).check();
    const s = await state(page, BULK);
    expect(s).toMatchObject({ tiltApplied: true, electronDrift: 0, holeDrift: 0, current: 0 });
    expect((await geometry(page)).currents).toEqual([]);
    const a = await bulkShot(page);
    await wait(250);
    expect(await bulkShot(page), `${view}: still`).toBe(a);
  }
  await material(page).selectOption('metal'); // cold metal: no shimmer, so any motion is the drift
  for (const view of ['Water', 'Textbook']) {
    await bulk(page).getByRole('radio', { name: view }).check();
    expect((await geometry(page)).currents.map((x) => x.id)).toEqual(['conduction']);
    const a = await bulkShot(page);
    await wait(250);
    expect(await bulkShot(page), `${view}: drifting`).not.toBe(a);
  }
});

test('Bulk: the tilt round-trips through serialize and restore', async ({ page }) => {
  await openBulk(page);
  const r = await page.evaluate((i) => {
    const m = window.toolHost.instances[i];
    m.restore({ tilt: -0.5 });
    const saved = m.serialize();
    m.restore({ tilt: 'junk' });
    return { saved, s: m.state.snapshot() };
  }, BULK);
  expect(r.saved.tilt).toBe(-0.5);
  expect(r.s.tilt).toBe(-0.5);
});
