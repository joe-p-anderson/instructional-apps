import { test, expect } from '@playwright/test';

// The aether Tool's Standalone page: all four Modes, no prediction lock, and the Standalone extras
// (L, λ, n and the noise σ as Controls in Fizeau and Michelson–Morley).

const PAGE = '/tools/aether/';
const MODES = ['interference', 'medium', 'fizeau', 'mm'];

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode) => page.locator(`[data-mode="${mode}"]`);

async function openTab(page, name) {
  await page.getByRole('tab', { name, exact: true }).click();
  await expect(page.getByRole('tab', { name, exact: true })).toHaveAttribute('aria-selected', 'true');
}

/** Types `value` into the slider's number box named `name` and commits it. */
async function setNumber(scope, name, value) {
  const box = scope.getByRole('spinbutton', { name, exact: true });
  await box.fill(String(value));
  await box.press('Enter');
}

/** Drags the Mode's micrometer drum by `mm` (400 CSS px per mm, drag right = +). */
async function dragDrum(page, mode, mm) {
  const box = await panel(page, mode).locator('.ae-drum-strip').boundingBox();
  const y = box.y + box.height / 2;
  const x0 = box.x + box.width / 2 - (mm * 400) / 2;
  await page.mouse.move(x0, y);
  await page.mouse.down();
  await page.mouse.move(x0 + mm * 400, y, { steps: 8 });
  await page.mouse.up();
}

/** Clicks the Mode's Copy CSV and returns the copied text with LF line ends. */
async function copyCsv(page, mode) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await panel(page, mode).getByRole('button', { name: 'Copy CSV' }).click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()) !== '');
  return (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '');
}

test('the Standalone page loads the four Mode tabs, opening on Interference', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Aether');
  await expect(page.getByRole('tab')).toHaveText(['Interference', 'Moving medium', 'Fizeau', 'Michelson–Morley']);
  await expect(page.getByRole('tab', { name: 'Interference' })).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  await expect(page.getByRole('checkbox', { name: 'White light' })).toBeVisible();

  for (const [name, mode] of [['Moving medium', 'medium'], ['Fizeau', 'fizeau'], ['Michelson–Morley', 'mm']]) {
    await openTab(page, name);
    await expect(panel(page, mode).locator('.fw-display').first()).toBeVisible();
    expect(await state(page, mode)).toMatchObject({ mode });
  }
});

test('one Fizeau reading (drag, Reverse flow, drag again, Record) adds a plot point, and Copy CSV has the header and the shift in mm', async ({ page }) => {
  await open(page);
  await openTab(page, 'Fizeau');
  const fizeau = panel(page, 'fizeau');
  // No prediction lock: the reading Controls work with every prediction box empty.
  expect(await state(page, 'fizeau')).toMatchObject({ fStationary: null, fTotal: null, fFresnel: null, fLorentz: null });
  await setNumber(fizeau, 'Water speed v (m/s)', 7);
  const record = fizeau.getByRole('button', { name: 'Record' });
  await expect(record).toBeDisabled();

  await dragDrum(page, 'fizeau', 0.2);
  await fizeau.getByRole('button', { name: 'Reverse flow' }).click();
  await expect(record).toBeEnabled();
  await dragDrum(page, 'fizeau', -0.15);
  await record.click();

  await expect(fizeau.locator('.ae-readings tbody tr')).toHaveCount(1);
  expect((await state(page, 'fizeau')).readings).toBe(1);
  const csv = await copyCsv(page, 'fizeau');
  const [header, cols, row] = csv.split('\n');
  expect(header).toBe('# Fizeau readings: L = 1.487 m (each arm), λ = 526 nm, n = 1.333');
  expect(cols).toBe('v (m/s),shift on reversal (mm)');
  // The drum moved from 0.2 mm (flow +) to 0.05 mm (flow −): the shift is that length, not fringes.
  const [v, shift] = row.split(',').map(Number);
  expect(v).toBe(7);
  expect(Math.abs(shift - 0.15)).toBeLessThan(0.01);
});

const plotShot = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].displays.find((d) => d.id === 'plot').snapshot(),
  MODES.indexOf(mode));

test('Fizeau has L, λ, n and σ Controls; changing them updates State, the Model lines and the CSV header', async ({ page }) => {
  await open(page);
  await openTab(page, 'Fizeau');
  const fizeau = panel(page, 'fizeau');
  const before = await plotShot(page, 'fizeau');
  await setNumber(fizeau, 'Tube length L (each arm) (m)', 3);
  await setNumber(fizeau, 'Wavelength λ (nm)', 600);
  await setNumber(fizeau, 'Refractive index n', 1.5);
  await setNumber(fizeau, 'Reading noise σ (fringes)', 0);
  expect(await state(page, 'fizeau')).toMatchObject({ L: 3, lambda: 600, n: 1.5, sigma: 0 });
  expect(await plotShot(page, 'fizeau')).not.toBe(before);
  const [header] = (await copyCsv(page, 'fizeau')).split('\n');
  expect(header).toBe('# Fizeau readings: L = 3 m (each arm), λ = 600 nm, n = 1.5');
});

test("Michelson–Morley has L, λ and σ Controls: Michelson's 1881 arms (1.2 m) shrink the curves and the CSV says so", async ({ page }) => {
  await open(page);
  await openTab(page, 'Michelson–Morley');
  const mm = panel(page, 'mm');
  // Every Model curve can be toggled.
  for (const name of ['Stationary aether, no drag (strawman) curve', 'Lorentz (contraction + Fresnel drag) / Einstein curve']) {
    const box = mm.getByRole('checkbox', { name, exact: true });
    await expect(box).toBeChecked();
  }
  const before = await plotShot(page, 'mm');
  await setNumber(mm, 'Arm length L (each arm) (m)', 1.2);
  await setNumber(mm, 'Wavelength λ (nm)', 590);
  await setNumber(mm, 'Reading noise σ (fringes)', 0.01);
  expect(await state(page, 'mm')).toMatchObject({ L: 1.2, lambda: 590, sigma: 0.01 });
  expect(await plotShot(page, 'mm')).not.toBe(before);
  // No prediction lock: Record works with the prediction boxes empty.
  await mm.getByRole('button', { name: 'Record' }).click();
  await mm.getByRole('button', { name: 'Next mark' }).click();
  await mm.getByRole('button', { name: 'Record' }).click();
  await expect(mm.locator('.ae-readings tbody tr')).toHaveCount(2);
  const [header] = (await copyCsv(page, 'mm')).split('\n');
  expect(header).toBe('# Michelson–Morley readings: L = 1.2 m (each arm), λ = 590 nm, v = 30 km/s (aether wind), n = 1 (air)');
  // A new apparatus starts a new dataset, so the CSV never mixes two.
  await setNumber(mm, 'Arm length L (each arm) (m)', 11);
  await expect(mm.locator('.ae-readings tbody tr')).toHaveText(['No readings yet']);
  expect((await state(page, 'mm')).readings).toBe(0);
});

test('Michelson–Morley records the drum reading in mm: the table and Copy CSV show the mm the drum reads', async ({ page }) => {
  await open(page);
  await openTab(page, 'Michelson–Morley');
  const mm = panel(page, 'mm');
  await dragDrum(page, 'mm', 0.2);
  const { reading } = await state(page, 'mm');
  expect(reading).toBeGreaterThan(0.1);
  await mm.getByRole('button', { name: 'Record' }).click();
  await expect(mm.locator('.ae-readings thead')).toContainText('Reading (mm)');
  const lines = (await copyCsv(page, 'mm')).split('\n');
  expect(lines[1]).toBe('mark,θ (degrees),reading (mm)');
  expect(lines[2]).toBe(`1,0,${Number(reading.toFixed(3))}`);
});

test('the micrometer drum has no fine nudge: arrow keys leave the reading, Home and End go to its ends', async ({ page }) => {
  await open(page);
  const drum = panel(page, 'interference').getByRole('slider', { name: /Micrometer/ });
  await drum.focus();
  await expect(drum).toBeFocused();
  const before = (await state(page, 'interference')).reading;
  for (const key of ['ArrowRight', 'ArrowUp', 'Shift+ArrowRight', 'ArrowLeft', 'ArrowDown', 'Shift+ArrowLeft']) {
    await drum.press(key);
    expect((await state(page, 'interference')).reading, key).toBe(before);
  }
  await drum.press('End');
  expect((await state(page, 'interference')).reading).toBe(1);
  await drum.press('Home');
  expect((await state(page, 'interference')).reading).toBe(-1);
});

/** Drags the Interference Mode's movable mirror by `px` CSS px (right = +) from its centre. */
async function dragMirror(page, px) {
  const box = await panel(page, 'interference').getByRole('slider', { name: 'Mirror displacement Δd (µm)' }).boundingBox();
  const x = box.x + box.width / 2; const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + px, y, { steps: 10 });
  await page.mouse.up();
}

test('the movable mirror is dragged in the schematic at about one fringe per 20 px, clamped to 0 to DD_MAX', async ({ page }) => {
  await open(page);
  const interference = panel(page, 'interference');
  const mirror = interference.getByRole('slider', { name: 'Mirror displacement Δd (µm)' });
  await expect(mirror).toBeVisible();
  await expect(mirror).toHaveCSS('cursor', 'grab');
  // The side-panel slider is gone; the Δd readout stays.
  await expect(interference.getByRole('spinbutton', { name: 'Mirror displacement Δd (µm)' })).toHaveCount(0);

  // 200 px at 632.8 nm (λ/2 = 0.3164 µm per fringe) is about ten fringes.
  await dragMirror(page, 200);
  const { dd, offset } = await state(page, 'interference');
  expect(offset).toBeGreaterThan(9.5);
  expect(offset).toBeLessThan(10.5);
  await expect(mirror).toHaveAttribute('aria-valuenow', String(dd));
  await expect(interference.getByRole('status', { name: 'Δd', exact: true })).toHaveText(`${dd.toFixed(3)} µm`);

  await dragMirror(page, -400);
  expect((await state(page, 'interference')).dd).toBe(0);
  await dragMirror(page, 2000);
  expect((await state(page, 'interference')).dd).toBe(10);
});

test('the movable mirror takes small arrow-key steps, and a locked mirror ignores the pointer and keys', async ({ page }) => {
  await open(page);
  const mirror = panel(page, 'interference').getByRole('slider', { name: 'Mirror displacement Δd (µm)' });
  await mirror.focus();
  await expect(mirror).toBeFocused();
  await mirror.press('ArrowRight');
  const step = (await state(page, 'interference')).dd;
  expect(step).toBeGreaterThan(0);
  expect(step).toBeLessThan(0.05); // well under a fringe (0.32 µm)
  await mirror.press('ArrowUp');
  expect((await state(page, 'interference')).dd).toBeCloseTo(2 * step, 9);
  await mirror.press('ArrowLeft');
  await mirror.press('ArrowDown');
  await mirror.press('ArrowDown');
  expect((await state(page, 'interference')).dd).toBe(0);
  await mirror.press('End');
  expect((await state(page, 'interference')).dd).toBe(10);
  await mirror.press('Home');
  expect((await state(page, 'interference')).dd).toBe(0);

  // lock(), set() and get() work on the Control id 'dd' as before.
  await page.evaluate(() => {
    const dd = window.toolHost.instances[0].controls.get('dd');
    dd.set(2);
    dd.lock();
  });
  await expect(mirror).toHaveAttribute('aria-disabled', 'true');
  await dragMirror(page, 100);
  await mirror.press('ArrowRight');
  expect((await state(page, 'interference')).dd).toBe(2);
  await page.evaluate(() => window.toolHost.instances[0].controls.get('dd').hide());
  await expect(mirror).toBeHidden();
});
