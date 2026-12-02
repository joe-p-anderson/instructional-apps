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
  await expect(page).toHaveTitle('Æther');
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
  for (const name of ['Stationary æther, no drag (strawman) curve', 'Lorentz (contraction + Fresnel drag) / Einstein curve']) {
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

// The one smoke test for the movable mirror (no unit seam reaches its pointer handling): a drag
// in the schematic moves Δd at about one fringe per 20 px at 632.8 nm, and the readout follows.
test('dragging the movable mirror in the schematic changes Δd at about one fringe per 20 px', async ({ page }) => {
  await open(page);
  const interference = panel(page, 'interference');
  const mirror = interference.getByRole('slider', { name: 'Mirror displacement Δd (µm)' });
  const box = await mirror.boundingBox();
  const x = box.x + box.width / 2; const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 200, y, { steps: 10 });
  await page.mouse.up();
  const { dd, offset } = await state(page, 'interference');
  expect(offset).toBeGreaterThan(9.5);
  expect(offset).toBeLessThan(10.5);
  await expect(interference.getByRole('status', { name: 'Δd', exact: true })).toHaveText(`${dd.toFixed(3)} µm`);
});

test('visible text says æther, while the copied CSV keeps aether', async ({ page }) => {
  await open(page);
  await openTab(page, 'Michelson–Morley');
  expect((await page.evaluate(() => window.toolHost.instances[3].state.describe())).v).toMatchObject({ label: 'Æther wind v' });
  await expect(panel(page, 'mm').getByText('Stationary æther, no drag (strawman)').first()).toBeVisible();
  await expect(panel(page, 'mm').getByText(/aether/)).toHaveCount(0);
  expect((await copyCsv(page, 'mm')).split('\n')[0]).toContain('(aether wind)');
});
