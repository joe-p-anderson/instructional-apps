import { test, expect } from '@playwright/test';
import { canvasTextBoxes, installCanvasTextRecorder } from './helpers/display-text.js';

// The Diodes Tool's Rectifier Mode (half-wave and full-wave bridge): the student chooses an instant
// on v_in, clicks each diode to predict it ON or OFF, and presses Check: the circuit says whether
// the prediction holds.

const PAGE = '/tools/diodes/';
const RECT = 1; // the Rectifier Mode's instance on the Standalone page
const CANVAS = '[data-mode="rectifier"] [data-display="schematic"] canvas:not(.dd-overlay)';

async function open(page) {
  await installCanvasTextRecorder(page);
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Rectifier' }).click();
  await settle(page);
}

const state = (page) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), RECT);
const settle = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const box = (page, name) => page.locator('[data-mode="rectifier"]').getByRole('spinbutton', { name, exact: true });
async function enter(page, name, value) {
  await box(page, name).fill(String(value));
  await box(page, name).press('Enter');
  await settle(page);
}
const diode = (page, d = 'D1') => page.getByRole('button', { name: new RegExp(`^Diode ${d}`) });
const readout = (page, name) => page.locator('[data-mode="rectifier"]').getByRole('status', { name, exact: true });
const checkButton = (page) => page.locator('[data-mode="rectifier"]').getByRole('button', { name: 'Check', exact: true });
async function check(page) {
  await checkButton(page).click();
  await settle(page);
}

/** The colour the schematic draws at one of its marks (schematic.js MARKS), as [r, g, b]. */
const colourAt = (page, mark, circuit = 'half') => page.evaluate(async ({ i, mark, sel, circuit }) => {
  const { MARKS } = await import('/tools/diodes/schematic.js');
  const { x, y } = MARKS[circuit][mark];
  const p = window.toolHost.instances[i].displays.find((d) => d.id === 'schematic').toScreen(x, y);
  const cv = document.querySelector(sel);
  const r = cv.getBoundingClientRect();
  const k = cv.width / r.width;
  const px = cv.getContext('2d').getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data;
  return [px[0], px[1], px[2]];
}, { i: RECT, mark, sel: CANVAS, circuit });
const near = (a, b) => a.every((c, k) => Math.abs(c - b[k]) <= 40);
const RED = [0xb8, 0x1c, 0x1c]; // --fw-red
const ORANGE = [0xe8, 0x72, 0x0c]; // --fw-plot-trace-3: the current path

/** The text now drawn on the schematic. */
/** The schematic's labels: subscripted text is drawn a run at a time ('V', 'out', ' = 2.30 V'), so
 *  runs drawn one after another on the same line are joined back into one label ('Vout = 2.30 V'). */
async function labelBoxes(page) {
  const { boxes, W, H } = await canvasTextBoxes(page, CANVAS);
  const labels = [];
  for (const b of boxes) {
    const a = labels.at(-1);
    if (a && b.L - a.R > -2 && b.L - a.R < 10 && b.T < a.B && a.T < b.B) {
      Object.assign(a, { text: a.text + b.text, R: b.R, T: Math.min(a.T, b.T), B: Math.max(a.B, b.B) });
    } else labels.push({ ...b });
  }
  return { boxes: labels, W, H };
}
const drawnText = async (page) => (await labelBoxes(page)).boxes.map((b) => b.text).join(' | ');

test('Rectifier State publishes the circuit, the source, each diode\'s assumption and the true state, each described', async ({ page }) => {
  await open(page);
  const { s, info, ids } = await page.evaluate((i) => {
    const t = window.toolHost.instances[i];
    return { s: t.state.snapshot(), info: t.state.describe(), ids: t.controls.ids() };
  }, RECT);
  expect(ids.sort()).toEqual(['D1', 'D2', 'D3', 'D4', 'I0', 'R', 'T', 'V_on', 'V_p', 'check', 'circuit', 'model', 'n', 'phase', 'values', 'waveform'].sort());
  expect(s).toMatchObject({ mode: 'rectifier', model: 'ideal', V_on: 0.7, n: 1, I0: 1e-14, T: 25, circuit: 'half', V_p: 3, R: 1000, phase: 90,
    D1: 'unset', checked: false, assumption: 'incomplete', complete: false, consistent: false, contradiction: false,
    true_D1: 'on', v_out: null, I_D1: null, V_D1: null });
  expect(s.v_in).toBeCloseTo(3, 12);
  expect(s.V_T).toBeCloseTo(0.025693, 5);
  for (const k of Object.keys(s)) expect(info[k], k).toBeTruthy();
  await expect(diode(page)).toHaveAccessibleName('Diode D1: unset');
});

test('a prediction shows nothing until Check: a wrong one turns red with no values; the right one draws the path and the values', async ({ page }) => {
  await open(page);
  const ink = await colourAt(page, 'wire');
  await check(page); // nothing to check yet
  expect(await state(page)).toMatchObject({ checked: false, assumption: 'incomplete' });

  // At θ = 90°, v_in = 3 V: OFF is wrong (V_d would be 3 V, above V_on). Unchecked, it is just a prediction.
  await diode(page).click();
  await diode(page).click();
  await settle(page);
  await expect(diode(page)).toHaveAccessibleName('Diode D1: OFF');
  expect(await state(page)).toMatchObject({ D1: 'off', checked: false, assumption: 'unchecked', complete: true, consistent: false, contradiction: false });
  await expect(readout(page, 'Assumption')).toHaveText('Press Check');
  expect(near(await colourAt(page, 'D1'), RED), 'not red before Check').toBe(false);
  await check(page);
  await expect(diode(page)).toHaveAccessibleName('Diode D1: OFF, contradicts its rule');
  expect(await state(page)).toMatchObject({ D1: 'off', checked: true, assumption: 'contradiction', complete: true, consistent: false,
    contradiction: true, v_out: null, I_D1: null, V_D1: null });
  expect(near(await colourAt(page, 'D1'), RED), 'the diode is red').toBe(true);
  expect(near(await colourAt(page, 'wire'), ink), 'no current path').toBe(true);
  await expect(readout(page, 'vout')).toHaveText('—');
  await expect(readout(page, 'D1')).toHaveText('—');
  expect(await drawnText(page)).not.toMatch(/mA|Vout =/);

  // ON is right: the path is drawn, and the diode's current and v_out appear.
  await diode(page).click(); // OFF → unset
  await diode(page).click(); // unset → ON
  await settle(page);
  expect(await state(page)).toMatchObject({ D1: 'on', checked: false, assumption: 'unchecked', v_out: null });
  expect(near(await colourAt(page, 'D1'), RED), 'a new prediction clears the red').toBe(false);
  expect(near(await colourAt(page, 'wire'), ink), 'no path before Check').toBe(true);
  await check(page);
  await expect(diode(page)).toHaveAccessibleName('Diode D1: ON, consistent');
  const s = await state(page);
  expect(s).toMatchObject({ D1: 'on', assumption: 'consistent', consistent: true, contradiction: false });
  expect(s.v_out).toBeCloseTo(2.3, 9);
  expect(s.I_D1).toBeCloseTo(2.3e-3, 12);
  expect(s.V_D1).toBeCloseTo(0.7, 12);
  expect(near(await colourAt(page, 'wire'), ORANGE), 'the current path').toBe(true);
  expect(near(await colourAt(page, 'D1'), RED), 'no longer red').toBe(false);
  await expect(readout(page, 'vout')).toHaveText('2.30 V');
  await expect(readout(page, 'D1')).toHaveText('I = 2.30 mA');
  expect(await drawnText(page)).toMatch(/2\.30 mA/);
  expect(await drawnText(page)).toMatch(/Vout = 2\.30 V/);
});

test('in the dead zone and in reverse, OFF is the consistent assumption and v_out = 0', async ({ page }) => {
  await open(page);
  await enter(page, 'θ (°)', 8); // v_in ≈ 0.42 V: positive, but below V_on
  await diode(page).click(); // ON
  await check(page);
  expect(await state(page)).toMatchObject({ assumption: 'contradiction', true_D1: 'off' });
  await diode(page).click(); // OFF
  await check(page);
  let s = await state(page);
  expect(s).toMatchObject({ assumption: 'consistent', v_out: 0, I_D1: 0 });
  expect(s.V_D1).toBeCloseTo(3 * Math.sin((8 * Math.PI) / 180), 9);
  await expect(readout(page, 'D1')).toHaveText('Vd = 0.42 V');
  expect(near(await colourAt(page, 'wire'), ORANGE), 'no current, so no path').toBe(false);

  await enter(page, 'θ (°)', 270); // a new instant: the prediction starts again
  expect(await state(page)).toMatchObject({ D1: 'unset', checked: false, assumption: 'incomplete' });
  await diode(page).click(); await diode(page).click(); // OFF: reverse biased
  await check(page);
  s = await state(page);
  expect(s).toMatchObject({ D1: 'off', assumption: 'consistent', v_out: 0, true_D1: 'off' });
  await expect(readout(page, 'D1')).toHaveText('Vd = −3.00 V');
});

test('the value labels are a Revealable layer: hidden, the State still publishes the values', async ({ page }) => {
  await open(page);
  await diode(page).click(); // ON at 90°: consistent
  await check(page);
  const layer = await page.evaluate((i) => {
    const c = window.toolHost.instances[i].controls.get('values');
    c.hide();
    return c.isHidden();
  }, RECT);
  expect(layer).toBe(true);
  await settle(page);
  await expect(readout(page, 'vout')).toBeHidden();
  await expect(readout(page, 'D1')).toBeHidden();
  expect(await drawnText(page)).not.toMatch(/mA|Vout =/);
  expect(near(await colourAt(page, 'wire'), ORANGE), 'the path still shows the assumption holds').toBe(true);
  const s = await state(page);
  expect(s.v_out).toBeCloseTo(2.3, 9);
  expect(s.I_D1).toBeCloseTo(2.3e-3, 12);

  await page.evaluate((i) => window.toolHost.instances[i].controls.get('values').show(), RECT);
  await settle(page);
  await expect(readout(page, 'vout')).toHaveText('2.30 V');
  expect(await drawnText(page)).toMatch(/Vout = 2\.30 V/);
});

test('V_p, R, V_on and the phase set the source and the solution; serialize and restore round-trip', async ({ page }) => {
  await open(page);
  await enter(page, 'Vp (V)', 10);
  await enter(page, 'RL (Ω)', 2000);
  await enter(page, 'Von (V)', 0.3);
  await enter(page, 'θ (°)', 30);
  await diode(page).click();
  await check(page);
  let s = await state(page);
  expect(s).toMatchObject({ V_p: 10, R: 2000, V_on: 0.3, phase: 30, assumption: 'consistent' });
  expect(s.v_in).toBeCloseTo(5, 9);
  expect(s.v_out).toBeCloseTo(4.7, 9);
  expect(s.I_D1).toBeCloseTo(4.7 / 2000, 12);
  await expect(page.getByRole('combobox', { name: 'Circuit' })).toHaveValue('half');

  // The model switch leaves assume-and-verify alone: it stays constant-drop with V_on.
  await page.locator('[data-mode="rectifier"]').getByRole('combobox', { name: 'Diode model' }).selectOption('shockley');
  await settle(page);
  s = await state(page);
  expect(s).toMatchObject({ model: 'shockley', V_on: 0.3, assumption: 'consistent' });
  expect(s.v_out).toBeCloseTo(4.7, 9);

  const saved = await page.evaluate((i) => window.toolHost.instances[i].serialize(), RECT);
  expect(saved).toEqual({ circuit: 'half', V_p: 10, R: 2000, phase: 30, model: 'shockley', V_on: 0.3, n: 1, I0: 1e-14, T: 25, D1: 'on', checked: true, points: [30] });
  await page.evaluate((i) => window.toolHost.instances[i].restore({ V_p: 3, phase: 270, D1: 'off', R: 'x', checked: true }), RECT);
  s = await state(page);
  expect(s).toMatchObject({ V_p: 3, phase: 270, R: 2000, D1: 'off', checked: true, assumption: 'consistent', strip_points: 1 });
  await page.evaluate((i) => window.toolHost.instances[i].restore({ phase: 90, D1: 'on' }), RECT);
  expect(await state(page), 'a restore without checked is an unchecked prediction').toMatchObject({ phase: 90, D1: 'on', checked: false, assumption: 'unchecked' });
});

test('changing V_p, R or V_on keeps the prediction but un-checks it; moving θ starts a new prediction', async ({ page }) => {
  await open(page);
  await diode(page).click(); // ON at 90°
  await check(page);
  expect(await state(page)).toMatchObject({ checked: true, assumption: 'consistent' });
  for (const [name, v] of [['Vp (V)', 4], ['RL (Ω)', 2000], ['Von (V)', 0.5]]) {
    await enter(page, name, v);
    expect(await state(page), name).toMatchObject({ D1: 'on', checked: false, assumption: 'unchecked', v_out: null });
    await check(page);
    expect(await state(page), name).toMatchObject({ checked: true, assumption: 'consistent' });
  }
  await page.locator('[data-mode="rectifier"]').getByRole('combobox', { name: 'Diode model' }).selectOption('shockley');
  await settle(page);
  expect(await state(page), 'the model switch does not touch the constant-drop check').toMatchObject({ checked: true, assumption: 'consistent' });
  await enter(page, 'θ (°)', 100);
  expect(await state(page)).toMatchObject({ D1: 'unset', checked: false, assumption: 'incomplete' });
  await expect(diode(page)).toHaveAccessibleName('Diode D1: unset');
});

// ── The full-wave bridge ──

const circuitSelect = (page) => page.locator('[data-mode="rectifier"]').getByRole('combobox', { name: 'Circuit' });
async function bridge(page) {
  await circuitSelect(page).selectOption('bridge');
  await settle(page);
}
async function assume(page, states) {
  for (const [d, st] of Object.entries(states)) {
    await page.evaluate(({ i, d, st }) => window.toolHost.instances[i].controls.get(d).set(st), { i: RECT, d, st });
  }
  await settle(page);
}

test('switching to the bridge shows four unset diodes; switching back resets every diode to unset', async ({ page }) => {
  await open(page);
  await diode(page).click(); // D1 ON in the half-wave
  await bridge(page);
  for (const d of ['D1', 'D2', 'D3', 'D4']) await expect(diode(page, d)).toHaveAccessibleName(`Diode ${d}: unset`);
  let s = await state(page);
  expect(s).toMatchObject({ circuit: 'bridge', D1: 'unset', D2: 'unset', D3: 'unset', D4: 'unset', assumption: 'incomplete',
    true_D1: 'on', true_D2: 'off', true_D3: 'off', true_D4: 'on', v_out: null, I_D4: null, V_D4: null });
  const info = await page.evaluate((i) => window.toolHost.instances[i].state.describe(), RECT);
  for (const k of Object.keys(s)) expect(info[k], k).toBeTruthy();

  await diode(page, 'D3').click();
  await circuitSelect(page).selectOption('half');
  await settle(page);
  s = await state(page);
  expect(s).toMatchObject({ circuit: 'half', D1: 'unset', assumption: 'incomplete' });
  expect(s).not.toHaveProperty('D2');
  for (const d of ['D2', 'D3', 'D4']) await expect(diode(page, d)).toBeHidden();
  await expect(diode(page)).toHaveAccessibleName('Diode D1: unset');
  await bridge(page);
  expect(await state(page)).toMatchObject({ D1: 'unset', D2: 'unset', D3: 'unset', D4: 'unset' });
});

test('bridge: at 90° D1 and D4 conduct, at 270° D2 and D3 do, and v_out is +1.6 V both times', async ({ page }) => {
  await open(page);
  await bridge(page);
  const ink = await colourAt(page, 'wire', 'bridge');
  for (const d of ['D1', 'D4']) await diode(page, d).click(); // ON
  for (const d of ['D2', 'D3']) { await diode(page, d).click(); await diode(page, d).click(); } // OFF
  await check(page);
  let s = await state(page);
  expect(s).toMatchObject({ assumption: 'consistent', D1: 'on', D2: 'off', D3: 'off', D4: 'on' });
  expect(s.v_out).toBeCloseTo(1.6, 9);
  expect(s.I_D1).toBeCloseTo(1.6e-3, 12);
  expect(s.I_D4).toBeCloseTo(1.6e-3, 12);
  await expect(diode(page, 'D4')).toHaveAccessibleName('Diode D4: ON, consistent');
  expect(near(await colourAt(page, 'pos', 'bridge'), ORANGE), 'the positive pair\'s path').toBe(true);
  expect(near(await colourAt(page, 'neg', 'bridge'), ink), 'not the negative pair\'s').toBe(true);
  expect(near(await colourAt(page, 'wire', 'bridge'), ORANGE), 'through the load').toBe(true);
  await expect(readout(page, 'vout')).toHaveText('1.60 V');
  expect(await drawnText(page)).toMatch(/Vout = 1\.60 V/);

  // Half a cycle on (a new instant, so a new prediction), the positive pair contradicts: it would carry no current.
  await enter(page, 'θ (°)', 270);
  expect(await state(page)).toMatchObject({ D1: 'unset', D2: 'unset', D3: 'unset', D4: 'unset', checked: false });
  await assume(page, { D1: 'on', D2: 'off', D3: 'off', D4: 'on' });
  await check(page);
  s = await state(page);
  expect(s).toMatchObject({ assumption: 'contradiction', true_D1: 'off', true_D2: 'on', true_D3: 'on', true_D4: 'off', v_out: null });
  expect(near(await colourAt(page, 'D1', 'bridge'), RED), 'D1 is flagged').toBe(true);
  expect(near(await colourAt(page, 'pos', 'bridge'), ink), 'no path').toBe(true);

  await assume(page, { D1: 'off', D2: 'on', D3: 'on', D4: 'off' });
  await check(page);
  s = await state(page);
  expect(s).toMatchObject({ assumption: 'consistent' });
  expect(s.v_out).toBeCloseTo(1.6, 9);
  expect(s.I_D2).toBeCloseTo(1.6e-3, 12);
  expect(near(await colourAt(page, 'neg', 'bridge'), ORANGE), 'the negative pair\'s path').toBe(true);
  expect(near(await colourAt(page, 'pos', 'bridge'), ink), 'not the positive pair\'s').toBe(true);
  expect(near(await colourAt(page, 'wire', 'bridge'), ORANGE), 'the same way through the load').toBe(true);
  await expect(readout(page, 'vout')).toHaveText('1.60 V');

  // 20°: v_in ≈ 1.03 V, above one drop but below two: all OFF.
  await enter(page, 'θ (°)', 20);
  expect(await state(page)).toMatchObject({ true_D1: 'off', true_D2: 'off', true_D3: 'off', true_D4: 'off' });
});

test('bridge: two diodes fighting the source have no consistent solution, and both are flagged', async ({ page }) => {
  await open(page);
  await bridge(page);
  await assume(page, { D1: 'on', D2: 'on', D3: 'off', D4: 'off' });
  await check(page);
  expect(await state(page)).toMatchObject({ assumption: 'no solution', consistent: false, contradiction: true, v_out: null });
  await expect(readout(page, 'Assumption')).toHaveText('No consistent solution');
  for (const d of ['D1', 'D2']) {
    await expect(diode(page, d)).toHaveAccessibleName(`Diode ${d}: ON, no consistent solution`);
    expect(near(await colourAt(page, d, 'bridge'), RED), `${d} is red`).toBe(true);
  }
  await expect(diode(page, 'D3')).toHaveAccessibleName('Diode D3: OFF');
});

test('bridge: serialize and restore carry the circuit and its four assumptions', async ({ page }) => {
  await open(page);
  await bridge(page);
  await assume(page, { D1: 'on', D2: 'off', D3: 'off', D4: 'on' });
  await check(page);
  const saved = await page.evaluate((i) => window.toolHost.instances[i].serialize(), RECT);
  expect(saved).toMatchObject({ circuit: 'bridge', D1: 'on', D2: 'off', D3: 'off', D4: 'on', checked: true });
  await circuitSelect(page).selectOption('half');
  await page.evaluate(({ i, saved }) => window.toolHost.instances[i].restore(saved), { i: RECT, saved });
  const s = await state(page);
  expect(s).toMatchObject({ circuit: 'bridge', D1: 'on', D2: 'off', D3: 'off', D4: 'on', assumption: 'consistent' });
});

test('bridge: at the narrowest Display, the schematic\'s labels stay on the canvas and clear of each other', async ({ page }) => {
  await open(page);
  await bridge(page);
  await enter(page, 'θ (°)', 200); // v_in ≈ −1.03 V: all OFF, so every diode shows its longest label, "V_d = …"
  await assume(page, { D1: 'off', D2: 'off', D3: 'off', D4: 'off' });
  await check(page);
  expect(await state(page)).toMatchObject({ assumption: 'consistent' });
  for (const width of [480, 1000]) {
    const vp = page.viewportSize();
    const now = await page.locator('.fw-displays:visible').evaluate((e) => e.getBoundingClientRect().width);
    await page.setViewportSize({ width: Math.round(vp.width - (now - width)), height: vp.height });
    await settle(page);
    const { boxes, W, H } = await labelBoxes(page);
    expect(boxes.map((b) => b.text).join(' | ')).toMatch(/Vout = 0\.00 V/);
    for (const b of boxes) {
      expect(b.L >= 0 && b.T >= 0 && b.R <= W && b.B <= H, `${b.text} on the canvas at ${width}`).toBe(true);
    }
    for (const [k, a] of boxes.entries()) {
      for (const b of boxes.slice(k + 1)) {
        const overlap = a.L < b.R && b.L < a.R && a.T < b.B && b.T < a.B;
        expect(overlap, `${a.text} / ${b.text} at ${width} px`).toBe(false);
      }
    }
  }
});

// ── The signal plot (v_in and v_out against θ) and the revealed waveform ──

const STRIP = '[data-mode="rectifier"] [data-display="vout"] canvas';
/** The colour the signal plot draws at plot point (θ°, v V), as [r, g, b]. */
const stripAt = (page, theta, v) => page.evaluate(({ i, theta, v, sel }) => {
  const p = window.toolHost.instances[i].displays.find((d) => d.id === 'vout').toScreen(theta, v);
  const cv = document.querySelector(sel);
  const r = cv.getBoundingClientRect();
  const k = cv.width / r.width;
  const px = cv.getContext('2d').getImageData(Math.round((p.x - r.left) * k), Math.round((p.y - r.top) * k), 1, 1).data;
  return [px[0], px[1], px[2]];
}, { i: RECT, theta, v, sel: STRIP });
const points = async (page) => (await state(page)).strip_points;
const waveToggle = (page) => page.locator('[data-mode="rectifier"]').getByRole('checkbox', { name: 'Show waveform', exact: true });
const thetaHandle = (page) => page.locator('[data-mode="rectifier"]').getByRole('slider', { name: 'Source phase θ', exact: true });
/** Predicts D1 and presses Check. */
async function predict(page, st) {
  await page.evaluate(({ i, st }) => window.toolHost.instances[i].controls.get('D1').set(st), { i: RECT, st });
  await check(page);
}

test('the signal plot sits under the schematic and draws v_in; each consistent Check adds a point at (θ, v_out)', async ({ page }) => {
  await open(page);
  const { ids, info } = await page.evaluate((i) => {
    const t = window.toolHost.instances[i];
    return { ids: t.displays.map((d) => d.id), info: t.state.describe() };
  }, RECT);
  expect(ids).toEqual(['schematic', 'vout']);
  expect(info.strip_points).toBeTruthy();
  const sch = await page.locator('[data-mode="rectifier"] [data-display="schematic"]').boundingBox();
  const strip = await page.locator('[data-mode="rectifier"] [data-display="vout"]').boundingBox();
  expect(strip.y, 'under the schematic').toBeGreaterThanOrEqual(sch.y + sch.height - 1);
  expect(strip.height).toBeGreaterThan(120);
  expect(strip.width / strip.height, 'a wide plot, not a square one').toBeGreaterThan(1.8);
  expect(await points(page)).toBe(0);
  const bgNeg = await stripAt(page, 230, 1.5);
  expect(near(await stripAt(page, 270, -3), bgNeg), 'v_in reaches −V_p at 270°').toBe(false);

  const bg = await stripAt(page, 90, 2.3);
  await diode(page).click(); // ON at 90°: a prediction only
  expect(await points(page)).toBe(0);
  await check(page); // consistent, v_out = 2.3 V
  expect(await points(page)).toBe(1);
  expect(near(await stripAt(page, 90, 2.3), bg), 'a point at (90°, 2.3 V)').toBe(false);
  await check(page); // checking again adds nothing
  expect(await points(page)).toBe(1);

  await enter(page, 'θ (°)', 270);
  await predict(page, 'on'); // a contradiction: no point
  expect(await points(page)).toBe(1);
  await predict(page, 'off'); // consistent, v_out = 0
  expect(await points(page)).toBe(2);
  await enter(page, 'θ (°)', 8); // a new instant, nothing decided
  expect(await points(page)).toBe(2);
  expect(near(await stripAt(page, 90, 2.3), bg), 'the first point is still there').toBe(false);

  const saved = await page.evaluate((i) => window.toolHost.instances[i].serialize(), RECT);
  expect(saved.points).toEqual([90, 270]);
  await page.evaluate(({ i, s }) => window.toolHost.instances[i].restore({ ...s, points: [45, 135] }), { i: RECT, s: saved });
  expect(await points(page), 'restored, with no new point for the restored phase').toBe(2);
});

test('dragging the handle along v_in sets θ and starts a new prediction; a locked or hidden θ locks it', async ({ page }) => {
  await open(page);
  await predict(page, 'on');
  await expect(thetaHandle(page)).toHaveAttribute('aria-valuenow', '90');
  const b = await thetaHandle(page).boundingBox();
  const to = await page.evaluate((i) => window.toolHost.instances[i].displays.find((d) => d.id === 'vout').toScreen(200, 0), RECT);
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await page.mouse.up();
  await settle(page);
  let s = await state(page);
  expect(Math.abs(s.phase - 200)).toBeLessThanOrEqual(1);
  expect(s).toMatchObject({ D1: 'unset', checked: false, strip_points: 1 });
  await expect(page.locator('[data-mode="rectifier"]').getByRole('spinbutton', { name: 'θ (°)', exact: true })).toHaveValue(String(s.phase));
  const after = await thetaHandle(page).boundingBox();
  const on = await page.evaluate(({ i, t }) => window.toolHost.instances[i].displays.find((d) => d.id === 'vout').toScreen(t, 3 * Math.sin((t * Math.PI) / 180)), { i: RECT, t: s.phase });
  expect(Math.abs(after.x + after.width / 2 - on.x)).toBeLessThan(2);
  expect(Math.abs(after.y + after.height / 2 - on.y), 'the handle rides on the v_in curve').toBeLessThan(2);

  await thetaHandle(page).focus();
  await page.keyboard.press('ArrowRight');
  expect((await state(page)).phase).toBe(s.phase + 1);

  for (const how of ['lock', 'hide']) {
    await page.evaluate(({ i, how }) => window.toolHost.instances[i].controls.get('phase')[how](), { i: RECT, how });
    await settle(page);
    const before = (await state(page)).phase;
    await thetaHandle(page).focus();
    await page.keyboard.press('ArrowRight');
    expect((await state(page)).phase, `${how}: the handle does not move θ`).toBe(before);
    await page.evaluate(({ i, how }) => window.toolHost.instances[i].controls.get('phase')[how === 'lock' ? 'unlock' : 'show'](), { i: RECT, how });
  }
  s = await state(page);
  expect(s.phase).toBeGreaterThan(0);
});

test('the plot\'s points clear when the circuit, V_p, R or V_on changes, not the model switch', async ({ page }) => {
  await open(page);
  const bg = await stripAt(page, 90, 2.3);
  await predict(page, 'on'); // ON at 90°
  expect(await points(page)).toBe(1);
  await enter(page, 'RL (Ω)', 2000); // cleared; the prediction is kept but needs a new Check
  expect(await points(page)).toBe(0);
  expect(near(await stripAt(page, 90, 2.3), bg), 'the 90° point is gone').toBe(true);
  await check(page);
  expect(await points(page)).toBe(1);
  await enter(page, 'Vp (V)', 4);
  expect(await points(page)).toBe(0);
  await check(page);
  expect(await points(page)).toBe(1);
  await enter(page, 'Von (V)', 0.5); // the points are constant-drop with V_on: a new V_on, a new waveform
  expect(await points(page)).toBe(0);
  await check(page);
  expect(await points(page)).toBe(1);
  await page.locator('[data-mode="rectifier"]').getByRole('combobox', { name: 'Diode model' }).selectOption('shockley');
  await settle(page);
  expect(await points(page), 'the model switch only reshapes the revealed waveform').toBe(1);
  await bridge(page); // every diode resets to unset
  expect(await points(page)).toBe(0);
});

test('an Activity-set phase starts a new prediction; the student\'s Check adds the point', async ({ page }) => {
  await open(page);
  await diode(page).click();
  await page.evaluate((i) => window.toolHost.instances[i].controls.get('phase').set(270), RECT);
  await settle(page);
  expect(await state(page)).toMatchObject({ D1: 'unset', strip_points: 0 });
  await predict(page, 'on'); // a contradiction
  expect(await points(page)).toBe(0);
  await predict(page, 'off'); // consistent
  expect(await points(page)).toBe(1);
  expect((await page.evaluate((i) => window.toolHost.instances[i].serialize(), RECT)).points).toEqual([270]);
});

/** How many non-transparent pixels the schematic's current-dot overlay has. */
const flowInk = (page) => page.evaluate(() => {
  const cv = document.querySelector('[data-mode="rectifier"] [data-display="schematic"] canvas.dd-overlay');
  const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
  let n = 0;
  for (let k = 3; k < d.length; k += 4) if (d[k] > 0) n++;
  return n;
});

test('current dots run along the path only after a consistent Check, and stand still for reduced motion', async ({ page }) => {
  await open(page);
  expect(await flowInk(page), 'nothing before a prediction').toBe(0);
  await diode(page).click(); // ON, unchecked
  await settle(page);
  expect(await flowInk(page), 'nothing before Check').toBe(0);
  await check(page);
  expect(await flowInk(page)).toBeGreaterThan(50);
  const a = await page.evaluate(() => document.querySelector('[data-mode="rectifier"] canvas.dd-overlay').toDataURL());
  await page.waitForTimeout(250);
  const b = await page.evaluate(() => document.querySelector('[data-mode="rectifier"] canvas.dd-overlay').toDataURL());
  expect(a === b, 'the dots move').toBe(false);

  await enter(page, 'θ (°)', 270);
  await predict(page, 'off'); // consistent, but no current
  expect(await flowInk(page)).toBe(0);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await enter(page, 'θ (°)', 90);
  await predict(page, 'on');
  expect(await flowInk(page), 'still arrows').toBeGreaterThan(50);
  const c = await page.evaluate(() => document.querySelector('[data-mode="rectifier"] canvas.dd-overlay').toDataURL());
  await page.waitForTimeout(250);
  const d = await page.evaluate(() => document.querySelector('[data-mode="rectifier"] canvas.dd-overlay').toDataURL());
  expect(c === d, 'nothing moves').toBe(true);
});

test('the revealed waveform: off by default, a toggle, with the all-off intervals shaded', async ({ page }) => {
  await open(page);
  await settle(page);
  await expect(waveToggle(page)).not.toBeChecked();
  const bgOn = await stripAt(page, 62, 3 * Math.sin((62 * Math.PI) / 180) - 0.7);
  const bgOff = await stripAt(page, 5, 1.25);
  await waveToggle(page).check();
  await settle(page);
  // Ideal, V_on = 0.7: v_out = 3 sin θ − 0.7 at 62°; all off below sin⁻¹(0.7/3) ≈ 13.5°.
  expect(near(await stripAt(page, 62, 3 * Math.sin((62 * Math.PI) / 180) - 0.7), bgOn), 'the waveform').toBe(false);
  expect(near(await stripAt(page, 5, 1.25), bgOff), 'the dead zone is shaded').toBe(false);
  expect(await stripAt(page, 62, 1.25), 'no shading while a diode conducts').toEqual(bgOff);
  expect(await points(page), 'the waveform is not points').toBe(0);
  await waveToggle(page).uncheck();
  await settle(page);
  expect(await stripAt(page, 5, 1.25)).toEqual(bgOff);

  // An Activity hides the layer as a Control.
  await waveToggle(page).check();
  await page.evaluate((i) => window.toolHost.instances[i].controls.get('waveform').hide(), RECT);
  await settle(page);
  expect(await stripAt(page, 5, 1.25)).toEqual(bgOff);
});

test('the waveform\'s model switch: Shockley reshapes it, while the student\'s decisions stay constant-drop', async ({ page }) => {
  await open(page);
  await enter(page, 'Von (V)', 0.3);
  await waveToggle(page).check();
  await settle(page);
  const bg = await stripAt(page, 7, 1.25);
  const ideal30 = 3 * 0.5 - 0.3; // 1.2 V at 30°
  const wave = await stripAt(page, 30, ideal30);
  expect(near(wave, bg)).toBe(false);
  expect(near(await stripAt(page, 7, 1.25), bg), 'ideal, V_on = 0.3: conducting from sin⁻¹(0.1) ≈ 5.7°').toBe(true);

  await page.locator('[data-mode="rectifier"]').getByRole('combobox', { name: 'Diode model' }).selectOption('shockley');
  await settle(page);
  const shockley30 = await page.evaluate(async () => {
    const { trueOutput } = await import('/tools/diodes/rectifier-engine.js');
    return trueOutput('half', 1.5, 1000, { kind: 'shockley', n: 1, I0: 1e-14, T: 298.15 }).v_out;
  });
  expect(shockley30).toBeLessThan(ideal30 - 0.2);
  expect(near(await stripAt(page, 30, shockley30), bg), 'the Shockley waveform').toBe(false);
  expect(near(await stripAt(page, 30, ideal30), wave), 'no ideal ghost').toBe(false);
  expect(near(await stripAt(page, 7, 1.25), bg), 'Shockley: still all off at 7°').toBe(false);

  await enter(page, 'θ (°)', 90);
  await predict(page, 'on');
  const s = await state(page);
  expect(s).toMatchObject({ model: 'shockley', assumption: 'consistent', strip_points: 1 });
  expect(s.v_out).toBeCloseTo(2.7, 9); // constant drop with V_on = 0.3
});
