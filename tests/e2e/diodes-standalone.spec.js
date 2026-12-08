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
  for (const name of ['Vin (V)', 'RL (Ω)', 'Von (V)']) await expect(slider(page, name)).toBeVisible();

  await page.getByRole('tab', { name: 'Rectifier' }).click();
  await expect(page.getByRole('tab', { name: 'Rectifier' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-mode="rectifier"] .fw-display').first()).toBeVisible();
  expect(await state(page, 1)).toMatchObject({ mode: 'rectifier' });

  const ids = await page.evaluate(() => window.toolHost.instances.map((i) => i.displays.map((d) => d.id)));
  expect(ids).toEqual([['circuit', 'iv', 'transfer'], ['schematic', 'vout']]);
  const shots = await page.evaluate(() => Promise.all(window.toolHost.instances.map((i) => i.displays[0].snapshot())));
  for (const png of shots) expect(png).toMatch(/^data:image\/png;base64,/);
});

test('Load line State publishes the Mode, model, V_on, V_in, R and the operating point, each described', async ({ page }) => {
  await open(page);
  const { s, info, ids } = await page.evaluate(() => {
    const i = window.toolHost.instances[0];
    return { s: i.state.snapshot(), info: i.state.describe(), ids: i.controls.ids() };
  });
  expect(ids.sort()).toEqual(['I0', 'R', 'T', 'V_in', 'V_on', 'clearDots', 'fullCurve', 'loadLine', 'model', 'n', 'opPoint']);
  expect(s).toMatchObject({ mode: 'loadline', model: 'ideal', V_on: 0.7, n: 1, I0: 1e-14, T: 25, V_in: 2, R: 500 });
  expect(s.V_T).toBeCloseTo(0.025693, 6);
  expect(info.V_T.unit).toBe('V');
  expect(info.I0.unit).toBe('A');
  expect(info.T.unit).toBe('°C');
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
  await enter(page, 'RL (Ω)', 100);
  await slider(page, 'RL (Ω)').focus();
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
  await enter(page, 'RL (Ω)', 100);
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

const model = (page) => page.getByRole('combobox', { name: 'Diode model', exact: true });

test('the model and Shockley Controls have the same ids in both Modes, and their State is published', async ({ page }) => {
  await open(page);
  const out = await page.evaluate(() => window.toolHost.instances.map((i) => ({ ids: i.controls.ids(), s: i.state.snapshot() })));
  for (const { ids, s } of out) {
    for (const k of ['model', 'V_on', 'n', 'I0', 'T']) expect(ids, k).toContain(k);
    expect(s).toMatchObject({ model: 'ideal', n: 1, I0: 1e-14, T: 25 });
    expect(s.V_T).toBeCloseTo(0.025693, 6);
  }
  const modes = await page.evaluate(() => window.toolHost.modes.map((m) => m.setupKeys));
  for (const keys of modes) for (const k of ['model', 'V_on', 'n', 'I0', 'T']) expect(keys, k).toContain(k);
});

test('the Shockley sliders: n, I₀ by decade, T in °C with K beside, and the V_T read-out in mV', async ({ page }) => {
  await open(page);
  const panel = page.locator('[data-mode="loadline"]');
  await model(page).selectOption('shockley');
  await expect(panel.getByRole('status', { name: 'VT', exact: true })).toHaveText('25.7 mV');
  await expect(panel.getByRole('status', { name: 'T in kelvin', exact: true })).toHaveText('298.15 K');

  await enter(page, 'T (°C)', 100);
  let s = await state(page);
  expect(s.T).toBe(100);
  expect(s.V_T).toBeCloseTo(0.0321556, 6);
  await expect(panel.getByRole('status', { name: 'VT', exact: true })).toHaveText('32.2 mV');
  await expect(panel.getByRole('status', { name: 'T in kelvin', exact: true })).toHaveText('373.15 K');

  // I₀ moves a decade at a time, from 10⁻¹⁵ to 10⁻⁹ A.
  const i0 = slider(page, 'I0 (A)');
  await expect(i0).toHaveAttribute('aria-valuetext', '1e-14 A');
  await i0.focus();
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).I0).toBeCloseTo(1e-13, 25);
  await expect(i0).toHaveAttribute('aria-valuetext', '1e-13 A');
  await page.keyboard.press('End');
  expect((await state(page)).I0).toBeCloseTo(1e-9, 21);
  await page.keyboard.press('Home');
  expect((await state(page)).I0).toBeCloseTo(1e-15, 27);

  await enter(page, 'n', 2);
  expect((await state(page)).n).toBe(2);
});

test("the inactive model's sliders grey out", async ({ page }) => {
  await open(page);
  await expect(slider(page, 'Von (V)')).toBeEnabled();
  for (const name of ['n', 'I0 (A)', 'T (°C)']) await expect(slider(page, name)).toBeDisabled();
  await model(page).selectOption('shockley');
  await expect(slider(page, 'Von (V)')).toBeDisabled();
  for (const name of ['n', 'I0 (A)', 'T (°C)']) await expect(slider(page, name)).toBeEnabled();
  // A Control the Activity locked stays locked when its model becomes active.
  await model(page).selectOption('ideal');
  await page.evaluate(() => window.toolHost.instances[0].controls.get('n').lock());
  await model(page).selectOption('shockley');
  await expect(slider(page, 'n')).toBeDisabled();
  await expect(slider(page, 'T (°C)')).toBeEnabled();
});

test("switching the model leaves the load line's endpoints unchanged and moves the operating point", async ({ page }) => {
  await open(page);
  await enter(page, 'Von (V)', 0.3);
  await settle(page);
  const red = await colourAt(page, 1, 2); // on I = (2 − V_d)/500 Ω
  const blue = await colourAt(page, 0.3, 20); // the ideal curve's vertical at V_on
  const ideal = await state(page);
  const dot = await colourAt(page, ideal.V_d, ideal.I_d_mA);
  const ends = async () => [await colourAt(page, 0.02, 3.96), await colourAt(page, 1.95, 0.1)];
  const before = await ends();
  for (const c of before) expect(near(c, red), 'load line endpoint').toBe(true);

  await model(page).selectOption('shockley');
  await settle(page);
  const shock = await state(page);
  expect(shock.model).toBe('shockley');
  // The load line is the circuit's: same intercepts.
  for (const c of await ends()) expect(near(c, red), 'load line endpoint after the switch').toBe(true);
  expect(shock.V_in).toBe(ideal.V_in);
  expect(shock.R).toBe(ideal.R);
  // The operating point moved, and still sits on the load line.
  expect(Math.abs(shock.V_d - ideal.V_d)).toBeGreaterThan(0.2);
  expect(shock.I_d).toBeCloseTo((shock.V_in - shock.V_d) / shock.R, 12);
  await expect(page.getByRole('status', { name: 'Vd', exact: true })).toHaveText(`${shock.V_d.toFixed(3)} V`);
  // A pure switch: the ideal curve is gone.
  expect(near(await colourAt(page, 0.3, 20), blue), 'no ghost of the ideal curve').toBe(false);
  expect(near(await colourAt(page, shock.V_d, shock.I_d_mA), dot), 'the point is drawn where it moved').toBe(true);
});

// ── Intercept handles (ticket 03) ──
const handle = (page, name) => page.getByRole('slider', { name, exact: true });
const V_HANDLE = 'V-axis intercept (Vin)';
const I_HANDLE = 'I-axis intercept (Vin/RL)';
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
  await expect(box(page, 'RL (Ω)')).toHaveValue(s.R.toFixed(0));

  // Past the top of R's range: 2 V / 1 mA would be 2 kΩ, kept at 1 kΩ.
  await drag(page, I_HANDLE, 0, 1);
  expect((await state(page)).R).toBe(1000);
  // Past the bottom: 2 V / 28 mA would be 71 Ω, kept at 100 Ω.
  await drag(page, I_HANDLE, 0, 28);
  expect((await state(page)).R).toBe(100);

  // The R slider moves the handle to the new intercept.
  await enter(page, 'RL (Ω)', 400);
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
  await expect(handle(page, I_HANDLE)).toHaveAttribute('aria-valuetext', /RL = 100 Ω/);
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
  const red = await colourAt(page, 1, 2); // the load line I = (2 − V_d)/500 Ω, between its intercepts, stays
  await enter(page, 'Vin (V)', 3);
  const t = await state(page);
  expect(t.V_d).toBeCloseTo(0.7, 12);
  expect(t.I_d_mA).toBeCloseTo(4.6, 9);
  expect(t.V_R).toBeCloseTo(2.3, 12);
  await enter(page, 'Vin (V)', s.V_in);
  await layer(page, 'opPoint', 'show');
  await settle(page);
  expect(near(await colourAt(page, 0.7, 2.6), green), 'dot back').toBe(true);
  expect(near(await colourAt(page, 1, 2), red), 'load line still drawn').toBe(true);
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
  const red = await colourAt(page, 1, 2);
  const green = await colourAt(page, 0.7, 2.6);
  const blue = await colourAt(page, -2, 0); // the diode curve's flat part
  await layer(page, 'loadLine', 'hide');
  await settle(page);
  expect(near(await colourAt(page, 1, 2), red), 'load line hidden').toBe(false);
  expect(near(await colourAt(page, 0.7, 2.6), green), 'operating point hidden with it').toBe(false);
  expect(near(await colourAt(page, -2, 0), blue), 'diode curve still drawn').toBe(true);
  for (const name of ['Vin (V)', 'RL (Ω)']) await expect(slider(page, name), name).toBeHidden();
  for (const name of ['Vd', 'Id', 'VR']) await expect(readout(page, name)).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Show load line', exact: true })).toBeHidden();
  await expect(page.getByRole('checkbox', { name: 'Show operating point', exact: true })).toBeHidden();
  await expect(slider(page, 'Von (V)')).toBeVisible();
  await expect(model(page)).toBeVisible();
  for (const name of ['n', 'I0 (A)', 'T (°C)']) await expect(slider(page, name), name).toBeVisible();
  expect(await state(page)).toEqual(s); // State still publishes the circuit and the operating point
  // The intercept handles go with the line, and ignore the keyboard while hidden.
  for (const name of [V_HANDLE, I_HANDLE]) await expect(handle(page, name), name).toBeHidden();
  await page.evaluate(() => document.querySelector('[data-mode="loadline"] .fw-handle[aria-label^="V-axis"]').focus());
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).V_in).toBe(s.V_in);
  await layer(page, 'loadLine', 'show');
  await settle(page);
  expect(near(await colourAt(page, 1, 2), red), 'load line back').toBe(true);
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

test('the layers work with the Shockley model too', async ({ page }) => {
  await open(page);
  await model(page).selectOption('shockley');
  await settle(page);
  const s = await state(page);
  const green = await colourAt(page, s.V_d, s.I_d_mA);
  await layer(page, 'opPoint', 'hide');
  await settle(page);
  expect(near(await colourAt(page, s.V_d, s.I_d_mA), green), 'dot hidden').toBe(false);
  for (const name of ['Vd', 'Id', 'VR']) await expect(readout(page, name)).toBeHidden();
  expect(await state(page)).toEqual(s);
  await layer(page, 'opPoint', 'show');
  await layer(page, 'loadLine', 'hide');
  await settle(page);
  await expect(model(page)).toBeVisible();
  await expect(slider(page, 'n')).toBeEnabled();
  expect(near(await colourAt(page, s.V_d, s.I_d_mA), green), 'point hidden with the line').toBe(false);
  await layer(page, 'loadLine', 'show');
  await settle(page);
  expect(near(await colourAt(page, s.V_d, s.I_d_mA), green), 'point back').toBe(true);
});

test('with the Shockley model the handles still set the circuit: the load line follows them, the operating point follows the model', async ({ page }) => {
  await open(page);
  await model(page).selectOption('shockley');
  await settle(page);
  const before = await state(page);
  await drag(page, V_HANDLE, 1, 0);
  let s = await state(page);
  expect(s.V_in).toBeCloseTo(1, 1);
  expect(s.model).toBe('shockley');
  expect(s.I_d).toBeCloseTo((s.V_in - s.V_d) / s.R, 12);
  expect(s.V_d).not.toBeCloseTo(before.V_d, 3);
  await drag(page, I_HANDLE, 0, 10 * s.V_in / 2); // R ≈ 200 Ω
  s = await state(page);
  expect(s.R).toBeGreaterThan(190);
  expect(s.R).toBeLessThan(210);
  expect(s.I_d).toBeCloseTo((s.V_in - s.V_d) / s.R, 12);
  // Switching the model moves neither handle.
  const at = async () => Promise.all([V_HANDLE, I_HANDLE].map((n) => handle(page, n).boundingBox()));
  const boxes = await at();
  await model(page).selectOption('ideal');
  await settle(page);
  expect(await at()).toEqual(boxes);
  expect((await state(page)).V_d).not.toBeCloseTo(s.V_d, 3);
});

// ── Transfer plot (ticket 05) ──

/** The colour the transfer plot draws at plot point (V_in in V, V_R in V), as [r, g, b]. */
const transferColourAt = (page, vin, vr) => page.evaluate(({ vin, vr }) => {
  const p = window.toolHost.instances[0].displays.find((d) => d.id === 'transfer').toScreen(vin, vr);
  const cv = document.querySelector('[data-mode="loadline"] [data-display="transfer"] canvas');
  const r = cv.getBoundingClientRect();
  const k = cv.width / r.width;
  const px = cv.getContext('2d').getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data;
  return [px[0], px[1], px[2]];
}, { vin, vr });
const dots = async (page) => (await state(page)).transfer_dots;
/** Sets V_in by its number box and waits for the dot it leaves once it has settled. */
async function visit(page, vin, expected) {
  await enter(page, 'Vin (V)', vin);
  await expect.poll(() => dots(page)).toBe(expected);
}

test('the transfer plot sits beside the I–V plot and its State key counts the dots', async ({ page }) => {
  await open(page);
  const { ids, info, s, controls } = await page.evaluate(() => {
    const i = window.toolHost.instances[0];
    return { ids: i.displays.map((d) => d.id), info: i.state.describe(), s: i.state.snapshot(), controls: i.controls.ids() };
  });
  expect(ids).toEqual(['circuit', 'iv', 'transfer']);
  expect(s.transfer_dots).toBe(0); // the starting V_in is not a visit
  expect(info.transfer_dots.unit).toBe('');
  expect(controls).toEqual(expect.arrayContaining(['fullCurve', 'clearDots']));
  await expect(page.getByRole('checkbox', { name: 'Show full curve', exact: true })).not.toBeChecked();
  const iv = await page.locator('[data-mode="loadline"] [data-display="iv"]').boundingBox();
  const tr = await page.locator('[data-mode="loadline"] [data-display="transfer"]').boundingBox();
  expect(tr.width).toBeGreaterThan(200);
  expect(tr.height).toBeGreaterThan(200);
  expect(Math.abs(tr.y - iv.y) < 2 || tr.y >= iv.y + iv.height - 1, 'beside or below, never overlapping').toBe(true);
});

test('visiting several V_in values leaves a dot at each (V_in, V_R); revisiting adds none', async ({ page }) => {
  await open(page);
  await settle(page);
  const bg = await transferColourAt(page, 1.25, 2.25); // empty plot, off the grid lines
  await visit(page, 1.5, 1);
  await visit(page, -2, 2);
  await visit(page, 0.4, 3);
  await visit(page, 2.5, 4);
  await visit(page, 1.5, 4); // already a dot there
  await settle(page);
  // Ideal model, V_on = 0.7: V_R = V_in − 0.7 above the knee, 0 below.
  for (const [vin, vr] of [[1.5, 0.8], [-2, 0], [0.4, 0], [2.5, 1.8]]) {
    expect(near(await transferColourAt(page, vin, vr), bg), `dot at (${vin}, ${vr})`).toBe(false);
  }
  expect(near(await transferColourAt(page, 1.25, 2.25), bg), 'no dot where none was visited').toBe(true);
});

test('changing R, the model or a model parameter clears the dots, and so does the clear button', async ({ page }) => {
  await open(page);
  await visit(page, 1.5, 1);
  await visit(page, 2.5, 2);
  await enter(page, 'RL (Ω)', 300);
  expect(await dots(page)).toBe(0);

  await visit(page, 1, 1);
  await enter(page, 'Von (V)', 0.5);
  expect(await dots(page)).toBe(0);

  await visit(page, 2, 1);
  await page.getByRole('combobox', { name: 'Diode model' }).selectOption('shockley');
  expect(await dots(page)).toBe(0);

  await visit(page, 1.2, 1);
  await visit(page, 2.2, 2);
  await page.getByRole('button', { name: 'Clear dots', exact: true }).click();
  expect(await dots(page)).toBe(0);
  await settle(page);
  const bg = await transferColourAt(page, 1.25, 2.25);
  expect(near(await transferColourAt(page, 2.2, (await state(page)).V_R), bg), 'the dot is gone').toBe(true);
});

test('a drag of the V-axis handle leaves one dot, where it settles, not one per step', async ({ page }) => {
  await open(page);
  await settle(page);
  const b = await handle(page, V_HANDLE).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  for (const v of [1.5, 1, 0.5, 0, -0.5, -1]) {
    const to = await toScreen(page, v, 0);
    await page.mouse.move(to.x, to.y, { steps: 3 });
  }
  await page.waitForTimeout(700); // the pointer rests, still held: no dot until it is let go
  expect(await dots(page)).toBe(0);
  await page.mouse.up();
  await expect.poll(() => dots(page)).toBe(1);
  expect((await state(page)).V_in).toBeCloseTo(-1, 1);
});

test('the full-curve toggle draws the complete transfer curve', async ({ page }) => {
  await open(page);
  await settle(page);
  const bg = await transferColourAt(page, 1.25, 2.25);
  const before = await transferColourAt(page, 2.5, 1.8);
  const curve = page.getByRole('checkbox', { name: 'Show full curve', exact: true });
  await curve.check();
  await settle(page);
  // Ideal, V_on = 0.7: through (2.5, 1.8) and flat along V_R = 0 in the dead zone.
  const ink = await transferColourAt(page, 2.5, 1.8);
  expect(near(ink, before)).toBe(false);
  expect(near(await transferColourAt(page, -1.5, 0), ink)).toBe(true);
  expect(near(await transferColourAt(page, 1.25, 2.25), bg), 'nothing off the curve').toBe(true);
  expect(await dots(page), 'the curve is not dots').toBe(0);
  await curve.uncheck();
  await settle(page);
  expect(await transferColourAt(page, 2.5, 1.8)).toEqual(before);
});

test('the dots survive serialize/restore without a new visit, and the transfer plot hides with the load line', async ({ page }) => {
  await open(page);
  await visit(page, 1.5, 1);
  await visit(page, 2.5, 2);
  const saved = await page.evaluate(() => window.toolHost.instances[0].serialize());
  expect(saved.dots).toEqual([1.5, 2.5]);
  await page.evaluate((s) => window.toolHost.instances[0].restore({ ...s, V_in: -1, dots: [0.5, 2] }), saved);
  await page.waitForTimeout(700);
  expect(await dots(page), 'restored dots only; the restored V_in is no visit').toBe(2);

  await page.getByRole('checkbox', { name: 'Show load line', exact: true }).uncheck();
  await expect(page.locator('[data-mode="loadline"] [data-display="transfer"]')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Clear dots', exact: true })).toBeHidden();
  await page.getByRole('checkbox', { name: 'Show load line', exact: true }).check();
  await expect(page.locator('[data-mode="loadline"] [data-display="transfer"]')).toBeVisible();
  expect(await dots(page)).toBe(2);
});

// ── The circuit Display and the square plots ──

/** How many non-transparent pixels the Load line circuit's current-dot overlay has. */
const llFlowInk = (page) => page.evaluate(() => {
  const cv = document.querySelector('[data-mode="loadline"] [data-display="circuit"] canvas.dd-overlay');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let k = 3; k < d.length; k += 4) if (d[k] > 0) n++;
  return n;
});

test('the circuit sits in a row with the two plots, whose plot areas are square', async ({ page }) => {
  await open(page);
  await settle(page);
  const box = (d) => page.locator(`[data-mode="loadline"] [data-display="${d}"]`).boundingBox();
  const [ck, iv, tr] = [await box('circuit'), await box('iv'), await box('transfer')];
  expect(Math.abs(ck.y - iv.y) < 2 && Math.abs(iv.y - tr.y) < 2, 'one row at a laptop width').toBe(true);
  expect(ck.x + ck.width).toBeLessThanOrEqual(iv.x + 1);
  for (const d of ['iv', 'transfer']) {
    const corners = await page.evaluate((d) => {
      const t = window.toolHost.instances[0].displays.find((x) => x.id === d);
      return d === 'iv' ? [t.toScreen(-3, -5), t.toScreen(3, 30)] : [t.toScreen(-3, -0.5), t.toScreen(3, 3)];
    }, d);
    const w = corners[1].x - corners[0].x; const h = corners[0].y - corners[1].y;
    expect(Math.abs(w - h), `${d}: plot area ${w} × ${h}`).toBeLessThanOrEqual(2);
  }
});

test('the circuit\'s current dots follow I_d, and hide with the operating point; the circuit hides with the load line', async ({ page }) => {
  await open(page);
  await settle(page);
  expect(await llFlowInk(page), 'I_d = 2.6 mA: dots').toBeGreaterThan(50);
  await page.getByRole('checkbox', { name: 'Show operating point', exact: true }).uncheck();
  await settle(page);
  expect(await llFlowInk(page), 'the dots would give I_d away').toBe(0);
  await page.getByRole('checkbox', { name: 'Show operating point', exact: true }).check();
  await enter(page, 'Vin (V)', 0.5); // below V_on: no current
  await settle(page);
  expect(await llFlowInk(page)).toBe(0);
  await page.getByRole('checkbox', { name: 'Show load line', exact: true }).uncheck();
  await expect(page.locator('[data-mode="loadline"] [data-display="circuit"]')).toBeHidden();
});
