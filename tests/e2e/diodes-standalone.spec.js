import { test, expect } from '@playwright/test';

const PAGE = '/tools/diodes/';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

/** The State of the Mode at `index` (0 Load line, 1 Rectifier). */
const state = (page, index = 0) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), index);
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const slider = (page, name) => page.getByRole('slider', { name, exact: true });
const box = (page, name) => page.getByRole('spinbutton', { name, exact: true });
async function enter(page, name, value) {
  await box(page, name).fill(String(value));
  await box(page, name).press('Enter');
}

/** The I–V plot's client position of plot point (V_d in V, I in mA). */
const toScreen = (page, v, i) => page.evaluate(({ v, i }) =>
  window.toolHost.instances[0].displays.find((d) => d.id === 'iv').toScreen(v, i), { v, i });

/** The colour the I–V plot draws at plot point (V_d in V, I in mA), as [r, g, b]. */
const colourAt = (page, v, i) => page.evaluate(({ v, i }) => {
  const p = window.toolHost.instances[0].displays.find((d) => d.id === 'iv').toScreen(v, i);
  const cv = document.querySelector('[data-mode="loadline"] [data-display="iv"] canvas');
  const r = cv.getBoundingClientRect();
  const k = cv.width / r.width;
  const px = cv.getContext('2d').getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data;
  return [px[0], px[1], px[2]];
}, { v, i });
const near = (a, b) => a.every((c, k) => Math.abs(c - b[k]) <= 40);

test('the Standalone page loads both Mode tabs, opening on Load line', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Diode Circuit Behavior');
  await expect(page.getByRole('tab')).toHaveText(['Load line', 'Rectifier']);
  await expect(page.getByRole('tab', { name: 'Load line' })).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(['loadline', 'rectifier']);
  for (const name of ['Vin (V)', 'R (Ω)', 'Von (V)']) await expect(slider(page, name)).toBeVisible();

  await page.getByRole('tab', { name: 'Rectifier' }).click();
  await expect(page.getByRole('tab', { name: 'Rectifier' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-mode="rectifier"] .fw-display').first()).toBeVisible();
  expect(await state(page, 1)).toMatchObject({ mode: 'rectifier' });

  const ids = await page.evaluate(() => window.toolHost.instances.map((i) => i.displays.map((d) => d.id)));
  expect(ids).toEqual([['iv'], ['schematic']]);
  const shots = await page.evaluate(() => Promise.all(window.toolHost.instances.map((i) => i.displays[0].snapshot())));
  for (const png of shots) expect(png).toMatch(/^data:image\/png;base64,/);
});

test('Load line State publishes the Mode, model, V_on, V_in, R and the operating point, each described', async ({ page }) => {
  await open(page);
  const { s, info, ids } = await page.evaluate(() => {
    const i = window.toolHost.instances[0];
    return { s: i.state.snapshot(), info: i.state.describe(), ids: i.controls.ids() };
  });
  expect(ids.sort()).toEqual(['R', 'V_in', 'V_on', 'loadLine', 'opPoint']);
  expect(s).toMatchObject({ mode: 'loadline', model: 'ideal', V_on: 0.7, V_in: 2, R: 500 });
  expect(s.V_d).toBeCloseTo(0.7, 12);
  expect(s.I_d).toBeCloseTo(0.0026, 12);
  expect(s.I_d_mA).toBeCloseTo(2.6, 12);
  expect(s.V_R).toBeCloseTo(1.3, 12);
  expect(info.V_in.unit).toBe('V');
  expect(info.R.unit).toBe('Ω');
  expect(info.I_d.unit).toBe('A');
  expect(info.I_d_mA.unit).toBe('mA');
  for (const k of Object.keys(s)) expect(info[k], k).toBeTruthy();
});

test('the sliders move the operating point, and its read-outs follow', async ({ page }) => {
  await open(page);
  await settle(page);
  const readout = (name) => page.getByRole('status', { name, exact: true });
  await expect(readout('Vd')).toHaveText('0.700 V');
  await expect(readout('Id')).toHaveText('2.60 mA');
  await expect(readout('VR')).toHaveText('1.300 V');
  const ink = await colourAt(page, 0.7, 2.6);

  // V_in below the knee: the diode is off, I = 0 and V_d = V_in.
  await enter(page, 'Vin (V)', 0.4);
  await settle(page);
  expect(await state(page)).toMatchObject({ V_in: 0.4, V_d: 0.4, I_d: 0, V_R: 0 });
  await expect(readout('Id')).toHaveText('0.00 mA');
  await expect(readout('Vd')).toHaveText('0.400 V');
  expect(near(await colourAt(page, 0.4, 0), ink), 'operating point moved to (V_in, 0)').toBe(true);

  // R from the keyboard: the slider is operable without a mouse.
  await enter(page, 'Vin (V)', 3);
  await enter(page, 'R (Ω)', 100);
  await slider(page, 'R (Ω)').focus();
  await page.keyboard.press('End');
  let s = await state(page);
  expect(s.R).toBe(1000);
  expect(s.I_d_mA).toBeCloseTo(2.3, 9);
  await page.keyboard.press('Home');
  s = await state(page);
  expect(s.R).toBe(100);
  expect(s.I_d_mA).toBeCloseTo(23, 9);
  await settle(page);
  expect(near(await colourAt(page, 0.7, 23), ink), 'operating point at (V_on, 23 mA)').toBe(true);

  // V_on moves the knee, and the point with it.
  await enter(page, 'Von (V)', 0.3);
  s = await state(page);
  expect(s.V_d).toBeCloseTo(0.3, 12);
  expect(s.I_d_mA).toBeCloseTo(27, 9);
});

test('the I axis is fixed: changing R pivots the load line about V_in', async ({ page }) => {
  await open(page);
  await settle(page);
  const before = { origin: await toScreen(page, 0, 0), top: await toScreen(page, 0, 25), vin: await toScreen(page, 2, 0) };
  await enter(page, 'R (Ω)', 100);
  await settle(page);
  expect(await toScreen(page, 0, 0)).toEqual(before.origin);
  expect(await toScreen(page, 0, 25)).toEqual(before.top);
  // The load line still meets the V axis at V_in, and now meets the I axis at V_in/R = 20 mA.
  const red = await colourAt(page, 1.5, 5); // on the line I = (2 − V_d)/100 Ω at V_d = 1.5 V
  expect(near(await colourAt(page, 0, 20), red), 'load line through (0, V_in/R)').toBe(true);
  expect(near(await colourAt(page, 1.9, 1), red), 'load line near (V_in, 0)').toBe(true);
});

test('each Mode mounts several times on one page, each instance with its own State (ADR 0002)', async ({ page }) => {
  await open(page);
  const out = await page.evaluate(async () => {
    const { default: diodes } = await import('/tools/diodes/diodes.js');
    const res = {};
    for (const mode of ['loadline', 'rectifier']) {
      const a = diodes.mount(document.body.appendChild(document.createElement('div')), mode, { V_on: 0.3 });
      const b = diodes.mount(document.body.appendChild(document.createElement('div')), mode, { V_on: 0.3 });
      a.controls.get('V_on').set(0.9);
      res[mode] = [a.state.snapshot().V_on, b.state.snapshot().V_on];
      a.destroy(); b.destroy();
    }
    return res;
  });
  expect(out).toEqual({ loadline: [0.9, 0.3], rectifier: [0.9, 0.3] });
});

// ── Intercept handles (ticket 03) ──
const handle = (page, name) => page.getByRole('slider', { name, exact: true });
const V_HANDLE = 'V-axis intercept (Vin)';
const I_HANDLE = 'I-axis intercept (Vin/R)';
/** Drag the handle `name` to plot point (V_d in V, I in mA). */
async function drag(page, name, v, i) {
  const b = await handle(page, name).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  const to = await toScreen(page, v, i);
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
}

test('dragging the V-axis intercept handle sets V_in, and the V_in slider moves the handle', async ({ page }) => {
  await open(page);
  await settle(page);
  await drag(page, V_HANDLE, 1, 0);
  let s = await state(page);
  expect(s.V_in).toBeCloseTo(1, 1);
  expect(s.R).toBe(500);
  await expect(box(page, 'Vin (V)')).toHaveValue(s.V_in.toFixed(2));
  await expect(handle(page, V_HANDLE)).toHaveAttribute('aria-valuenow', String(s.V_in));

  await enter(page, 'Vin (V)', -1.5);
  await settle(page);
  await expect(handle(page, V_HANDLE)).toHaveAttribute('aria-valuenow', '-1.5');
  const at = await toScreen(page, -1.5, 0);
  const b = await handle(page, V_HANDLE).boundingBox();
  expect(Math.abs(b.x + b.width / 2 - at.x)).toBeLessThan(1.5);
  expect(Math.abs(b.y + b.height / 2 - at.y)).toBeLessThan(1.5);
});

test('dragging the I-axis intercept handle sets R through V_in/R, clamped to 100 Ω to 1 kΩ', async ({ page }) => {
  await open(page);
  await settle(page);
  // V_in = 2 V: an intercept of 10 mA is R = 200 Ω.
  await drag(page, I_HANDLE, 0, 10);
  let s = await state(page);
  expect(s.V_in).toBe(2);
  expect(s.R).toBeGreaterThan(190);
  expect(s.R).toBeLessThan(210);
  await expect(box(page, 'R (Ω)')).toHaveValue(s.R.toFixed(0));

  // Past the top of R's range: 2 V / 1 mA would be 2 kΩ, kept at 1 kΩ.
  await drag(page, I_HANDLE, 0, 1);
  expect((await state(page)).R).toBe(1000);
  // Past the bottom: 2 V / 28 mA would be 71 Ω, kept at 100 Ω.
  await drag(page, I_HANDLE, 0, 28);
  expect((await state(page)).R).toBe(100);

  // The R slider moves the handle to the new intercept.
  await enter(page, 'R (Ω)', 400);
  await settle(page);
  const at = await toScreen(page, 0, 5);
  const b = await handle(page, I_HANDLE).boundingBox();
  expect(Math.abs(b.x + b.width / 2 - at.x)).toBeLessThan(1.5);
  expect(Math.abs(b.y + b.height / 2 - at.y)).toBeLessThan(1.5);
});

test('the intercept handles are keyboard-operable', async ({ page }) => {
  await open(page);
  await handle(page, V_HANDLE).focus();
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).V_in).toBeCloseTo(2.01, 9);
  await page.keyboard.press('Shift+ArrowLeft');
  expect((await state(page)).V_in).toBeCloseTo(1.91, 9);
  await page.keyboard.press('End');
  expect((await state(page)).V_in).toBe(3);

  // Up raises the I-axis intercept, which lowers R.
  await handle(page, I_HANDLE).focus();
  await page.keyboard.press('ArrowUp');
  expect((await state(page)).R).toBe(499);
  await page.keyboard.press('Home');
  expect((await state(page)).R).toBe(100);
  await expect(handle(page, I_HANDLE)).toHaveAttribute('aria-valuetext', /R = 100 Ω/);
});

test('hiding or locking a circuit slider hides or locks its handle too, as a Task hide list does', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const c = window.toolHost.instances[0].controls;
    c.get('V_in').hide();
    c.get('R').lock();
  });
  await expect(handle(page, V_HANDLE)).toBeHidden();
  await expect(slider(page, 'Vin (V)')).toBeHidden();
  await handle(page, I_HANDLE).focus();
  await page.keyboard.press('ArrowUp');
  expect((await state(page)).R).toBe(500);

  await page.evaluate(() => {
    const c = window.toolHost.instances[0].controls;
    c.get('V_in').show();
    c.get('R').unlock();
  });
  await expect(handle(page, V_HANDLE)).toBeVisible();
  await handle(page, I_HANDLE).focus();
  await page.keyboard.press('ArrowUp');
  expect((await state(page)).R).toBe(499);
});

// ── Hideable layers: the Controls an Activity's Task hide/show lists act on ──
const layer = (page, id, how) => page.evaluate(({ id, how }) => {
  window.toolHost.instances[0].controls.get(id)[how]();
}, { id, how });
const readout = (page, name) => page.getByRole('status', { name, exact: true });

test('Load line registers a Control for each of its layers, shown by default in Standalone', async ({ page }) => {
  await open(page);
  const { LAYERS, ids } = await page.evaluate(async () => {
    const { LAYERS } = await import('/tools/diodes/layers.js');
    return { LAYERS, ids: window.toolHost.instances[0].controls.ids() };
  });
  expect(LAYERS.loadline.length).toBeGreaterThan(0);
  for (const id of LAYERS.loadline) expect(ids, id).toContain(id);
  for (const name of ['Show load line', 'Show operating point']) {
    await expect(page.getByRole('checkbox', { name, exact: true }), name).toBeChecked();
  }
  for (const name of ['Vd', 'Id', 'VR']) await expect(readout(page, name)).toBeVisible();
});

test('hiding the operating point hides its dot and read-outs; State keeps publishing them', async ({ page }) => {
  await open(page);
  await settle(page);
  const s = await state(page);
  const green = await colourAt(page, 0.7, 2.6);
  await layer(page, 'opPoint', 'hide');
  await settle(page);
  expect(near(await colourAt(page, 0.7, 2.6), green), 'dot hidden').toBe(false);
  for (const name of ['Vd', 'Id', 'VR']) await expect(readout(page, name)).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Show operating point', exact: true })).toBeHidden();
  const red = await colourAt(page, -1, 6); // the load line I = (2 − V_d)/500 Ω stays
  await enter(page, 'Vin (V)', 3);
  const t = await state(page);
  expect(t.V_d).toBeCloseTo(0.7, 12);
  expect(t.I_d_mA).toBeCloseTo(4.6, 9);
  expect(t.V_R).toBeCloseTo(2.3, 12);
  await enter(page, 'Vin (V)', s.V_in);
  await layer(page, 'opPoint', 'show');
  await settle(page);
  expect(near(await colourAt(page, 0.7, 2.6), green), 'dot back').toBe(true);
  expect(near(await colourAt(page, -1, 6), red), 'load line still drawn').toBe(true);
  await expect(readout(page, 'Id')).toHaveText('2.60 mA');
});

test('unticking a layer\'s toggle in Standalone hides it too', async ({ page }) => {
  await open(page);
  await settle(page);
  const green = await colourAt(page, 0.7, 2.6);
  await page.getByRole('checkbox', { name: 'Show operating point', exact: true }).uncheck();
  await settle(page);
  expect(near(await colourAt(page, 0.7, 2.6), green)).toBe(false);
  await expect(readout(page, 'Id')).toBeHidden();
  await page.getByRole('checkbox', { name: 'Show operating point', exact: true }).check();
  await expect(readout(page, 'Id')).toBeVisible();
});

test('hiding the load line leaves only the diode curve and its model Controls', async ({ page }) => {
  await open(page);
  await settle(page);
  const s = await state(page);
  const red = await colourAt(page, -1, 6);
  const green = await colourAt(page, 0.7, 2.6);
  const blue = await colourAt(page, -2, 0); // the diode curve's flat part
  await layer(page, 'loadLine', 'hide');
  await settle(page);
  expect(near(await colourAt(page, -1, 6), red), 'load line hidden').toBe(false);
  expect(near(await colourAt(page, 0.7, 2.6), green), 'operating point hidden with it').toBe(false);
  expect(near(await colourAt(page, -2, 0), blue), 'diode curve still drawn').toBe(true);
  for (const name of ['Vin (V)', 'R (Ω)']) await expect(slider(page, name), name).toBeHidden();
  for (const name of ['Vd', 'Id', 'VR']) await expect(readout(page, name)).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Show load line', exact: true })).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Show operating point', exact: true })).toBeHidden();
  await expect(slider(page, 'Von (V)')).toBeVisible();
  expect(await state(page)).toEqual(s); // State still publishes the circuit and the operating point
  // The intercept handles go with the line, and ignore the keyboard while hidden.
  for (const name of [V_HANDLE, I_HANDLE]) await expect(handle(page, name), name).toBeHidden();
  await page.evaluate(() => document.querySelector('[data-mode="loadline"] .fw-handle[aria-label^="V-axis"]').focus());
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).V_in).toBe(s.V_in);
  await layer(page, 'loadLine', 'show');
  await settle(page);
  expect(near(await colourAt(page, -1, 6), red), 'load line back').toBe(true);
  expect(near(await colourAt(page, 0.7, 2.6), green), 'operating point back').toBe(true);
  await expect(slider(page, 'Vin (V)')).toBeVisible();
  await expect(readout(page, 'Id')).toBeVisible();
  for (const name of [V_HANDLE, I_HANDLE]) await expect(handle(page, name), name).toBeVisible();
  // Unticking the toggle hides the handles too.
  await page.getByRole('checkbox', { name: 'Show load line', exact: true }).uncheck();
  for (const name of [V_HANDLE, I_HANDLE]) await expect(handle(page, name), name).toBeHidden();
  await page.getByRole('checkbox', { name: 'Show load line', exact: true }).check();
  await expect(handle(page, V_HANDLE)).toBeVisible();
});
