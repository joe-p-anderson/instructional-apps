import { test, expect } from '@playwright/test';
import { installCanvasTextRecorder, displayTexts, canvasTextBoxes } from './helpers/display-text.js';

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
    await expect(page.locator(`[data-mode="${mode}"] .fw-display`).first()).toBeVisible();
  }
  const ids = await page.evaluate(() => window.toolHost.instances.map((i) => i.displays.map((d) => d.id)));
  expect(ids).toEqual([['atoms'], ['bulk', 'row'], ['junction', 'row', 'rho', 'field']]);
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
  expect(ids.sort()).toEqual(['Eg', 'N', 'T', 'doping', 'material', 'pause', 'tilt', 'view']);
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
    // Count animation frames requested once both are gone (the page's own Bulk is paused, and the
    // Junction's tab is hidden, so its loop is stopped).
    a.destroy(); b.destroy(); box.remove();
    let frames = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => { frames += 1; return raf(fn); };
    await new Promise((res) => setTimeout(res, 200));
    window.requestAnimationFrame = raf;
    out.frames = frames;
    return out;
  }, BULK);
  expect(r.saved).toEqual({ material: 'metal', Eg: 2, T: 100, doping: 'none', N: 1e-7, tilt: 0, view: 'textbook', paused: true });
  expect(r.s).toMatchObject({ material: 'metal', Eg: 2, T: 100, view: 'textbook', paused: true });
  expect(r.a).toMatchObject({ material: 'metal', T: 50, view: 'water', paused: false });
  expect(r.b).toMatchObject({ material: 'filled', Eg: 4, T: 600, view: 'textbook', paused: true });
  expect(r.frames).toBe(0);
});

// ── Bulk doping and the real-space row ──

const dopingType = (page) => bulk(page).getByRole('combobox', { name: 'Doping', exact: true });
const concentration = (page) => bulk(page).getByRole('slider', { name: 'Concentration N', exact: true });
const row = (page) => page.evaluate((i) => window.toolHost.instances[i].displays[1].geometry(), BULK);
const rowShot = (page) => page.evaluate((i) => window.toolHost.instances[i].displays[1].snapshot(), BULK);

test('Bulk: doping n or p moves E_F toward its band, the minority shrinks with np = n_i², and the net charge reads 0', async ({ page }) => {
  await openBulk(page);
  const plain = await state(page, BULK);
  expect(plain).toMatchObject({ doping: 'none', N: 0, netCharge: 0 });
  await expect(concentration(page)).toBeHidden();
  const info = await page.evaluate((i) => window.toolHost.instances[i].state.describe(), BULK);
  for (const k of ['doping', 'N', 'netCharge']) expect(info[k], k).toBeTruthy();

  await dopingType(page).selectOption('n');
  await expect(concentration(page)).toBeVisible();
  const light = await state(page, BULK);
  expect(light.doping).toBe('n');
  expect(light.N).toBeGreaterThan(0);
  expect(light.EF).toBeGreaterThan(plain.EF);
  await concentration(page).focus();
  await page.keyboard.press('End');
  const heavy = await state(page, BULK);
  expect(heavy.N).toBeGreaterThan(light.N);
  expect(heavy.EF).toBeGreaterThan(light.EF);
  expect(heavy.EF).toBeLessThan(heavy.Ec);
  expect(heavy.n).toBeGreaterThan(light.n);
  expect(heavy.p).toBeLessThan(light.p);
  expect(Math.abs(heavy.n * heavy.p / (plain.n * plain.p) - 1)).toBeLessThan(0.01);
  expect(heavy.netCharge).toBe(0);
  await expect(bulk(page).getByRole('status', { name: 'Net charge' })).toHaveText('0');
  const np = await bulk(page).getByRole('status', { name: 'n times p' }).textContent();
  expect(np).toBe(await bulk(page).getByRole('status', { name: 'n_i squared' }).textContent());

  await dopingType(page).selectOption('p');
  const p = await state(page, BULK);
  expect(p.EF).toBeLessThan(plain.EF);
  expect(p.EF).toBeGreaterThan(p.Ev);
  expect(p.p).toBeGreaterThan(p.n);
  expect(p.netCharge).toBe(0);
});

test('Bulk: doping is at room temperature, and a metal has no doping', async ({ page }) => {
  await openBulk(page);
  await temperature(page).focus();
  await page.keyboard.press('Home');
  await dopingType(page).selectOption('n');
  await expect(temperature(page)).toBeHidden();
  expect((await state(page, BULK)).T).toBe(300);
  await dopingType(page).selectOption('none');
  await expect(temperature(page)).toBeVisible();
  expect((await state(page, BULK)).T).toBe(0);

  await dopingType(page).selectOption('n');
  await material(page).selectOption('metal');
  await expect(dopingType(page)).toBeHidden();
  expect(await state(page, BULK)).toMatchObject({ doping: 'none', N: 0, netCharge: 0 });
});

test('Bulk: the dopant level is a dashed line in the gap, near its band', async ({ page }) => {
  await openBulk(page);
  expect((await geometry(page)).dopant).toBeNull();
  await dopingType(page).selectOption('n');
  const n = await geometry(page);
  expect(n.dopant).toBeGreaterThan(n.Ec);
  expect(n.dopant - n.Ec).toBeLessThan((n.Ev - n.Ec) / 8);
  await dopingType(page).selectOption('p');
  const p = await geometry(page);
  expect(p.dopant).toBeLessThan(p.Ev);
  expect(p.Ev - p.dopant).toBeLessThan((p.Ev - p.Ec) / 8);
});

test('Bulk: the real-space row under the slab shows the lattice, the ions and a carrier wash, tracking the densities', async ({ page }) => {
  await openBulk(page);
  const slab = await geometry(page);
  const plain = await row(page);
  expect(plain.rect.L).toBe(slab.slab.L); // the slab's x-axis, shared
  expect(plain.rect.R).toBe(slab.slab.R);
  const boxes = await page.evaluate(() => ['bulk', 'row'].map((d) => document.querySelector(`[data-mode="bulk"] [data-display="${d}"]`).getBoundingClientRect().top));
  expect(boxes[1]).toBeGreaterThan(boxes[0]); // under the slab
  expect(plain.counts).toMatchObject({ donors: 0, acceptors: 0 });
  expect(plain.counts.hosts).toBeGreaterThan(20);
  const wash = (g) => g.wash[Math.floor(g.wash.length / 2)];
  expect(wash(plain).electron).toBeGreaterThan(0);
  expect(wash(plain).electron).toBe(wash(plain).hole);

  const before = await rowShot(page);
  await dopingType(page).selectOption('n');
  await concentration(page).focus();
  await page.keyboard.press('End');
  const n = await row(page);
  expect(n.counts.donors).toBeGreaterThan(0);
  expect(n.counts.acceptors).toBe(0);
  expect(wash(n).electron).toBeGreaterThan(wash(plain).electron);
  expect(wash(n).hole).toBeLessThan(wash(plain).hole / 3);
  expect(await rowShot(page)).not.toBe(before);
  await dopingType(page).selectOption('p');
  const p = await row(page);
  expect(p.counts.acceptors).toBe(n.counts.donors);
  expect(wash(p).hole).toBe(wash(n).electron);
  // The same row in both views.
  await bulk(page).getByRole('radio', { name: 'Textbook' }).check();
  expect(await row(page)).toEqual(p);
  await expect(bulk(page).getByRole('status', { name: 'Net charge' })).toHaveText('0');
});

test('Bulk: the real-space row draws no carrier marks, only the ions and the wash, in both views', async ({ page }) => {
  await openBulk(page);
  await dopingType(page).selectOption('n');
  for (const view of ['Water', 'Textbook']) {
    await bulk(page).getByRole('radio', { name: view }).check();
    const g = await row(page);
    expect(g.electrons, view).toBeUndefined();
    expect(g.holes, view).toBeUndefined();
    expect(Object.keys(g.counts).sort()).toEqual(['acceptors', 'donors', 'hosts']);
    expect(g.wash.length).toBeGreaterThan(10);
    expect(g.wash[0].L).toBe(g.rect.L);
    expect(g.wash.at(-1).R).toBe(g.rect.R);
    // The key names the washes, not marks.
    const texts = (await displayTexts(page)).map((t) => t.text);
    for (const t of ['electrons', 'holes']) expect(texts, t).toContain(t);
    for (const t of ['electron', 'hole']) expect(texts, t).not.toContain(t);
  }
});

test('Bulk: serialize and restore round-trip the doping', async ({ page }) => {
  await openBulk(page);
  const r = await page.evaluate((i) => {
    const m = window.toolHost.instances[i];
    m.restore({ doping: 'p', N: 1e-5 });
    const saved = m.serialize();
    m.restore({ doping: 'bogus', N: 'x' });
    return { saved, s: m.state.snapshot() };
  }, BULK);
  expect(r.saved).toMatchObject({ doping: 'p', N: 1e-5 });
  expect(r.s).toMatchObject({ doping: 'p', N: 1e-5 });
});

// ── Bulk: the tilt ──

const tiltSlider = (page) => bulk(page).getByRole('slider', { name: 'Applied voltage (V)', exact: true });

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

test('Bulk: a battery across the slab drives the tilt; its + terminal is where the bands are lower, and it flips across 0', async ({ page }) => {
  await openBulk(page);
  const battery = async () => (await row(page)).battery;
  expect(await battery()).toMatchObject({ on: false, plus: null, V: 0 });
  expect((await state(page, BULK)).V).toBe(0);
  const info = await page.evaluate((i) => window.toolHost.instances[i].state.describe(), BULK);
  expect(info.V.unit).toBe('V');

  await tiltSlider(page).focus();
  await page.keyboard.press('End');
  const s = await state(page, BULK);
  expect(s.tilt).toBe(1);
  expect(s.V).toBeGreaterThan(0);
  const on = await battery();
  expect(on).toMatchObject({ on: true, plus: 'left', V: s.V });
  expect(on.contacts.map((c) => c.sign)).toEqual(['+', '−']);
  // The + contact is at the slab's left end, where the bands are lower (further down the canvas).
  const g = await geometry(page);
  const c = g.bands.find((b) => b.id === 'conduction');
  expect(c.top).toBeGreaterThan(c.topRight);
  expect(on.contacts[0].x1).toBeLessThanOrEqual(g.slab.L);
  expect(on.contacts[1].x0).toBeGreaterThanOrEqual(g.slab.R);
  expect((await displayTexts(page)).map((t) => t.text)).toContain(on.label.text);

  await page.keyboard.press('Home');
  expect((await state(page, BULK)).V).toBeLessThan(0);
  const flipped = await battery();
  expect(flipped).toMatchObject({ on: true, plus: 'right' });
  expect(flipped.contacts.map((x) => x.sign)).toEqual(['−', '+']);
  const cr = (await geometry(page)).bands.find((b) => b.id === 'conduction');
  expect(cr.topRight).toBeGreaterThan(cr.top);

  // Back through 0: off again.
  await page.evaluate((i) => window.toolHost.instances[i].controls.get('tilt').set(0), BULK);
  expect(await battery()).toMatchObject({ on: false, plus: null });
});

// ── Bulk on a narrow screen ──
// Below 730 px the Controls move into the Controls bar (ticket 16), so the Display takes the whole
// width less its padding; the Controls are set through the bar, then closed again. Phone widths are
// not polished: the drawing degrades, the f(E) strip narrows to a floor, the labels de-collide, and
// nothing leaves its canvas. At 390 px the drawing only stays tidy.

// Overlapping by more than a pixel: a symbol's subscript may kiss its letter's ink.
const overlaps = (a, b) => a.L < b.R - 1 && b.L < a.R - 1 && a.T < b.B - 1 && b.T < a.B - 1;
const overlapping = (boxes) => boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => overlaps(a, b))
  .map((b) => `${a.text ?? a.id} / ${b.text ?? b.id}`));
const outside = ({ boxes, W, H }) => boxes.filter((b) => b.L < -0.5 || b.T < -0.5 || b.R > W + 0.5 || b.B > H + 0.5)
  .map((b) => `${b.text} [${Math.round(b.L)}, ${Math.round(b.R)}] in ${Math.round(W)}`);

/** n-doped near the top of the slider (E_F just under E_c) with a battery across the slab. */
async function heavyNWithBattery(page) {
  const bar = page.getByRole('group', { name: 'Controls', exact: true });
  const stacked = await bar.isVisible();
  if (stacked) await bar.getByRole('button', { name: /^Controls/ }).click(); // open every group
  await dopingType(page).selectOption('n');
  await concentration(page).focus();
  await page.keyboard.press('End');
  await tiltSlider(page).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  if (stacked) await page.keyboard.press('Escape'); // close the groups off the Display
  expect((await state(page, BULK)).V).toBeGreaterThan(0);
  await settle(page);
}

for (const [w, hgt, minShare] of [[1366, 768, 0.6], [560, 880, 0.4], [390, 844, 0]]) {
  test(`Bulk at ${w}×${hgt}: the slab keeps its width, E_c, E_F and E_v don't overlap, no text collides or leaves its canvas, and no Display scrolls`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: hgt });
    await openBulk(page);
    await heavyNWithBattery(page);
    const g = await geometry(page);
    const W = await bulk(page).locator('[data-display="bulk"] canvas').evaluate((c) => c.getBoundingClientRect().width);
    // The slab is drawn inside the canvas, and gets a fair share of it wherever there is room.
    expect(g.slab.L).toBeGreaterThanOrEqual(0);
    expect(g.slab.R).toBeGreaterThan(g.slab.L);
    expect(g.slab.R - g.slab.L, `slab width in a ${Math.round(W)} px canvas`).toBeGreaterThanOrEqual(minShare * W);
    if (g.strip) expect(g.strip.R).toBeLessThanOrEqual(W);

    // The band-edge labels: one box each, apart, between the slab and the strip.
    const boxes = Object.entries(g.labelBoxes).map(([id, b]) => ({ id, L: b.x, R: b.x + b.w, T: b.y, B: b.y + b.h }));
    expect(boxes.map((b) => b.id).sort()).toEqual(['E_F', 'E_c', 'E_v']);
    expect(overlapping(boxes)).toEqual([]);
    for (const b of boxes) {
      expect(b.L).toBeGreaterThanOrEqual(g.slab.R);
      if (g.strip) expect(b.R).toBeLessThanOrEqual(g.strip.L);
    }

    // Every piece of canvas text, in both Displays, stays clear of the others and inside its canvas.
    for (const d of ['bulk', 'row']) {
      const t = await canvasTextBoxes(page, `[data-mode="bulk"] [data-display="${d}"] canvas`);
      expect(t.boxes.length, d).toBeGreaterThan(0);
      expect(overlapping(t.boxes), `${d}: overlapping text`).toEqual([]);
      expect(outside(t), `${d}: text outside the canvas`).toEqual([]);
    }
    // The battery's label stays off its wires and contacts.
    const { battery } = await row(page);
    const label = (await canvasTextBoxes(page, '[data-mode="bulk"] [data-display="row"] canvas')).boxes
      .find((b) => b.text === battery.label.text);
    for (const c of battery.contacts) {
      const x = (c.x0 + c.x1) / 2;
      expect(label.L > c.x1 || label.R < c.x0 || label.B < c.B || label.T > battery.wireY, `label clear of the ${c.side} contact`).toBe(true);
      expect(label.L > x || label.R < x || label.T > battery.wireY || label.B < c.B, `label clear of the ${c.side} wire`).toBe(true);
    }

    expect(await page.locator('.fw-displays:visible').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
  });
}

test('Atoms at 560×880: no text collides or leaves its canvas, and no Display scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 560, height: 880 });
  await open(page);
  await settle(page);
  for (const c of await page.locator('[data-mode="atoms"] .fw-displays canvas').all()) {
    const t = await c.evaluate((el) => el.closest('[data-display]').dataset.display);
    const boxes = await canvasTextBoxes(page, `[data-mode="atoms"] [data-display="${t}"] canvas`);
    expect(overlapping(boxes.boxes), `${t}: overlapping text`).toEqual([]);
    expect(outside(boxes), `${t}: text outside the canvas`).toEqual([]);
  }
  expect(await page.locator('.fw-displays:visible').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
});

// ── Junction Mode: the equilibrium stack ──

const JUNCTION = 2;
const junction = (page) => page.locator('[data-mode="junction"]');
async function openJunction(page) {
  await open(page);
  await page.getByRole('tab', { name: 'Junction' }).click();
  await settle(page);
}
const jGeometry = (page, d = 0) => page.evaluate(([i, k]) => window.toolHost.instances[i].displays[k].geometry(), [JUNCTION, d]);
const jShot = (page, d = 0) => page.evaluate(([i, k]) => window.toolHost.instances[i].displays[k].snapshot(), [JUNCTION, d]);
const jAll = (page) => page.evaluate((i) => window.toolHost.instances[i].displays.map((d) => d.geometry()), JUNCTION);

test('Junction State publishes the depletion width and edges, the barrier and the climber, roller and net flows, each described', async ({ page }) => {
  await openJunction(page);
  const { s, info, ids } = await page.evaluate((i) => {
    const m = window.toolHost.instances[i];
    return { s: m.state.snapshot(), info: m.state.describe(), ids: m.controls.ids() };
  }, JUNCTION);
  expect(s).toMatchObject({ mode: 'junction', view: 'water', paused: false });
  for (const k of ['depletionWidth', 'depletionLeft', 'depletionRight', 'barrier', 'climber', 'roller', 'netFlow']) {
    expect(typeof s[k], k).toBe('number');
    expect(info[k]?.label, k).toBeTruthy();
  }
  expect(s.depletionLeft).toBeLessThan(0.5);
  expect(s.depletionRight).toBeGreaterThan(0.5);
  expect(s.depletionWidth).toBeCloseTo(s.depletionRight - s.depletionLeft, 9);
  expect(s.barrier).toBeGreaterThan(0);
  expect(s.climber).toBeGreaterThan(0);
  expect(s.climber).toBe(s.roller);
  expect(s.netFlow).toBe(0);
  // The shared Controls, with Bulk's ids.
  const bulkIds = await page.evaluate((i) => window.toolHost.instances[i].controls.ids(), BULK);
  expect(ids.slice(0, 2)).toEqual(['view', 'pause']);
  for (const id of ['view', 'pause']) expect(bulkIds).toContain(id);
});

test('Junction: the band diagram, real-space row, ρ(x) and E(x) stack on one x-axis with depletion-edge guides', async ({ page }) => {
  await openJunction(page);
  const [band, row, rho, field] = await jAll(page);
  const tops = await page.evaluate(() => ['junction', 'row', 'rho', 'field']
    .map((d) => document.querySelector(`[data-mode="junction"] [data-display="${d}"]`).getBoundingClientRect().top));
  expect([...tops].sort((a, b) => a - b)).toEqual(tops); // top to bottom in that order
  for (const [name, g] of [['row', row.rect], ['rho', rho.rect], ['field', field.rect]]) {
    expect(g.L, name).toBe(band.plot.L);
    expect(g.R, name).toBe(band.plot.R);
  }
  for (const g of [row, rho, field]) expect(g.edges).toEqual(band.edges);
  // One connected film: the electron film thins up the hill and carries on over the p side as a
  // thin minority film; the missing layer mirrors it. No seam at the depletion edges.
  const by = (id) => band.slab.bands.find((b) => b.id === id);
  const depthAt = (id, x) => by(id).profile.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)).depth;
  expect([by('conduction').mode, by('valence').mode]).toEqual(['film', 'holes']);
  expect(depthAt('conduction', band.plot.L)).toBeGreaterThan(depthAt('conduction', band.junction));
  expect(depthAt('conduction', band.junction)).toBeGreaterThan(depthAt('conduction', band.plot.R));
  expect(depthAt('conduction', band.plot.R)).toBeGreaterThan(0);
  expect(depthAt('valence', band.plot.L)).toBeGreaterThan(0);
  for (const e of band.edges) expect(Math.abs(depthAt('conduction', e - 3) - depthAt('conduction', e + 3))).toBeLessThan(1);
  // The real-space row: ions all along; the wash fades into the depletion region from each edge,
  // with none worth seeing behind the ions in its middle.
  const inside = (x) => x > band.edges[0] + 2 && x < band.edges[1] - 2;
  const ions = row.sites.filter((s) => s.kind !== 'host' && inside(s.x));
  expect(ions.some((s) => s.kind === 'donor') && ions.some((s) => s.kind === 'acceptor')).toBe(true);
  const q = (band.edges[1] - band.edges[0]) / 4;
  const deep = row.wash.filter((w) => w.L >= band.edges[0] + q && w.R <= band.edges[1] - q);
  expect(deep.length).toBeGreaterThan(0);
  for (const w of deep) expect(Math.max(w.electron, w.hole)).toBeLessThan(0.03); // under ~1% opacity
  expect(row.wash[0].electron).toBeGreaterThan(0);
  expect(row.wash.at(-1).hole).toBeGreaterThan(0);
  // ρ: + on the n side, − on the p side; E peaks at the junction.
  // (Self-consistently the carriers are scarcest at the junction itself, so each extreme sits
  // at the junction's own side of the step: the minus one may be the junction's pixel.)
  expect(rho.peakPlus.x).toBeLessThan(band.junction);
  expect(rho.peakMinus.x).toBeGreaterThanOrEqual(band.junction);
  expect(rho.peakPlus.y).toBeLessThan(rho.zero);
  expect(rho.peakMinus.y).toBeGreaterThan(rho.zero);
  expect(Math.abs(field.peak.x - band.junction)).toBeLessThanOrEqual(3);
  // The note: the band edge is the potential, so no V(x).
  await expect(junction(page).getByText(/bent band edge .*is.* the potential/i)).toBeVisible();
});

test('Junction: two opposing flow arrows of equal width cross the junction', async ({ page }) => {
  await openJunction(page);
  const { flows, junction: at, labels } = await jGeometry(page);
  expect(flows.climber.dir).toBe(1);
  expect(flows.roller.dir).toBe(-1);
  expect(flows.climber.width).toBeGreaterThan(0);
  expect(flows.climber.width).toBe(flows.roller.width);
  for (const f of [flows.climber, flows.roller]) expect(f.x0 < at && at < f.x1).toBe(true);
  expect(labels.map((l) => l.text).sort()).toEqual(['climbers', 'rollers']);
});

test('Junction: the Water/Textbook toggle changes the styling but leaves every Display\'s geometry identical', async ({ page }) => {
  await openJunction(page);
  await junction(page).getByRole('button', { name: 'Pause' }).click();
  const water = { g: await jAll(page), png: await jShot(page) };
  await junction(page).getByRole('radio', { name: 'Textbook' }).check();
  expect((await state(page, JUNCTION)).view).toBe('textbook');
  const book = { g: await jAll(page), png: await jShot(page) };
  expect(book.g).toEqual(water.g);
  expect(book.png).not.toBe(water.png);
});

test('Junction: the n-side film shimmers, and pause freezes it', async ({ page }) => {
  await openJunction(page);
  const a = await jShot(page);
  await wait(250);
  expect(await jShot(page)).not.toBe(a);
  await junction(page).getByRole('button', { name: 'Pause' }).click();
  const c = await jShot(page);
  await wait(250);
  expect(await jShot(page)).toBe(c);
});

test('Junction: serialize and restore round-trip the view and pause; it mounts twice independently', async ({ page }) => {
  await openJunction(page);
  const r = await page.evaluate(async (i) => {
    const m = window.toolHost.instances[i];
    m.restore({ view: 'textbook', paused: true });
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    const box = document.createElement('div');
    box.style.cssText = 'width:600px;height:500px';
    document.body.append(box);
    const a = tool.mount(box, 'junction', { view: 'textbook' });
    const b = tool.mount(box, 'junction', {});
    const out = { saved: m.serialize(), a: a.state.snapshot(), b: b.state.snapshot() };
    a.destroy(); b.destroy(); box.remove();
    // Once both are gone, the page's own Junction is paused and Bulk's tab is hidden, no frames
    // are requested.
    let frames = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => { frames += 1; return raf(fn); };
    await new Promise((res) => setTimeout(res, 200));
    window.requestAnimationFrame = raf;
    out.frames = frames;
    return out;
  }, JUNCTION);
  expect(r.frames).toBe(0);
  expect(r.saved).toMatchObject({ view: 'textbook', paused: true });
  expect(r.a).toMatchObject({ view: 'textbook' });
  expect(r.b).toMatchObject({ view: 'water' });
});

test('the ambient loops request no animation frames while their tab or the page is hidden', async ({ page }) => {
  await open(page); // on Atoms: Bulk's and Junction's tabs are hidden
  const frames = () => page.evaluate(async () => {
    let n = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => { n += 1; return raf(fn); };
    await new Promise((res) => setTimeout(res, 250));
    window.requestAnimationFrame = raf;
    return n;
  });
  await settle(page);
  expect(await frames(), 'both animated tabs hidden').toBe(0);
  await page.getByRole('tab', { name: 'Junction' }).click();
  await settle(page);
  expect(await frames(), 'the Junction shown').toBeGreaterThan(0);
  // The page itself hidden (another browser tab in front).
  const setHidden = (on) => page.evaluate((hidden) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') });
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
    document.dispatchEvent(new Event('visibilitychange'));
  }, on);
  await setHidden(true);
  await settle(page).catch(() => {});
  expect(await frames(), 'the page hidden').toBe(0);
  await setHidden(false);
  expect(await frames(), 'the page shown again').toBeGreaterThan(0);
  await page.getByRole('tab', { name: 'Bulk' }).click();
  await settle(page);
  expect(await frames(), 'Bulk shown').toBeGreaterThan(0);
  expect((await state(page, JUNCTION)).paused, 'hiding is not pausing').toBe(false);
});

for (const [w, hgt] of [[1366, 768], [560, 880]]) {
  test(`Junction at ${w}×${hgt}: the stack fits without scrolling, and no text collides or leaves its canvas`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: hgt });
    await openJunction(page);
    const band = await jGeometry(page);
    const W = await junction(page).locator('[data-display="junction"] canvas').evaluate((c) => c.getBoundingClientRect().width);
    expect(band.plot.R - band.plot.L, `plot width in a ${Math.round(W)} px canvas`).toBeGreaterThanOrEqual(0.5 * W);
    expect(band.edges[1] - band.edges[0]).toBeGreaterThan(20);
    expect(band.labels.map((l) => l.text).sort(), 'both flow arrows stay labelled').toEqual(['climbers', 'rollers']);
    for (const d of ['junction', 'row', 'rho', 'field']) {
      const t = await canvasTextBoxes(page, `[data-mode="junction"] [data-display="${d}"] canvas`);
      expect(t.boxes.length, d).toBeGreaterThan(0);
      expect(overlapping(t.boxes), `${d}: overlapping text`).toEqual([]);
      expect(outside(t), `${d}: text outside the canvas`).toEqual([]);
      const h = await junction(page).locator(`[data-display="${d}"]`).evaluate((e) => e.getBoundingClientRect().height);
      expect(h, `${d} height`).toBeGreaterThan(40);
    }
    expect(await page.locator('.fw-displays:visible').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
  });
}
