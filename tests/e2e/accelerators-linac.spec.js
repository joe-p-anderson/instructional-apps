import { test, expect } from '@playwright/test';

// The Particle Accelerators Tool's Linac Mode on the Standalone page: Build, the running sliders,
// the time Controls and the Displays they fill. The physics is the engine's
// (tests/unit/accelerators/linac.test.js); this checks the wiring only.

const PAGE = '/tools/accelerators/';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page) => page.evaluate(() => window.toolHost.instances[0].state.snapshot());
const panel = (page) => page.locator('[data-mode="linac"]');
const build = (page) => panel(page).getByRole('button', { name: 'Build', exact: true });
const runToEnd = (page) => panel(page).getByRole('button', { name: 'Run to end', exact: true });
const points = (page, display) => panel(page).locator(`[data-display="${display}"] canvas`).getAttribute('data-points');

async function fill(page, name, value) {
  const box = panel(page).getByRole('spinbutton', { name, exact: true });
  await box.fill(String(value));
  await box.press('Enter');
}

test('Build fills the tube table and publishes the tubes in State', async ({ page }) => {
  await open(page);
  const table = panel(page).locator('[data-display="table"]');
  await panel(page).getByRole('button', { name: 'Tube table', exact: true }).click();
  await expect(table.locator('tbody tr')).toHaveCount(0);
  expect(await state(page)).toMatchObject({ mode: 'linac', built: false, totalLength: null, L1: null });

  await build(page).click();
  await expect(table.locator('tbody tr').first()).toBeVisible();
  await expect(table.locator('tbody tr').first().locator('td').first()).toHaveText('1');
  await expect(table.getByText('Total length')).toBeVisible();
  const s = await state(page);
  expect(s).toMatchObject({ built: true, N: 12, V0: 100, f0: 10, V: 100, f: 10, gapsCrossed: 0 });
  expect(s.L1).toBeGreaterThan(0);
  expect(s.L12).toBeGreaterThan(s.L1);
  expect(s.L13).toBeUndefined();
  expect(s.totalLength).toBeGreaterThan(s.L12);
  const info = await page.evaluate(() => window.toolHost.instances[0].state.describe());
  for (const k of Object.keys(s)) expect(info[k], k).toBeTruthy();

  // A design change lights Build ● and leaves the built tubes in place.
  await fill(page, 'N gaps', 20);
  await expect(build(page)).toHaveText('Build ●');
  expect(await state(page)).toMatchObject({ N: 20, built: true, buildPending: true });
  expect((await state(page)).L13).toBeUndefined();
  await build(page).click();
  await expect(build(page)).toHaveText('Build');
  expect((await state(page)).L20).toBeGreaterThan(0);
});

test('Run to end fills the plots; Step and Back move one gap crossing; Reset returns to injection', async ({ page }) => {
  await open(page);
  await build(page).click();
  expect(await points(page, 'kVsGap')).toBe('0');
  await runToEnd(page).click();
  const s = await state(page);
  expect(s).toMatchObject({ gapsCrossed: 12, stoppedAt: null });
  expect(s.K).toBe(s.Kfinal);
  expect(s.phi12).not.toBeNull();
  expect(await points(page, 'kVsGap')).toBe('12');
  await panel(page).getByRole('button', { name: 'φ vs gap', exact: true }).click();
  expect(await points(page, 'phiVsGap')).toBe('12');

  await panel(page).getByRole('button', { name: 'Back', exact: true }).click();
  expect((await state(page)).gapsCrossed).toBe(12); // back to the last crossing itself
  await panel(page).getByRole('button', { name: 'Back', exact: true }).click();
  expect((await state(page)).gapsCrossed).toBe(11);
  await panel(page).getByRole('button', { name: 'Reset', exact: true }).click();
  expect((await state(page)).gapsCrossed).toBe(0);
  await panel(page).getByRole('button', { name: 'Step', exact: true }).click();
  expect((await state(page)).gapsCrossed).toBe(1);
  expect(await points(page, 'phiVsGap')).toBe('1');
});

test('detuning f changes φ in State and resets time to injection', async ({ page }) => {
  await open(page);
  await build(page).click();
  await runToEnd(page).click();
  const tuned = await state(page);
  expect(tuned.phi5).toBeCloseTo(90, 6);

  await fill(page, 'f (MHz)', 10.3);
  const detuned = await state(page);
  expect(detuned).toMatchObject({ f: 10.3, gapsCrossed: 0 });
  expect(detuned.phi5).not.toBeCloseTo(90, 0);
  await expect(panel(page).getByText('+3.0 %')).toBeVisible();

  // Build puts the running sliders back on the design.
  await build(page).click();
  expect(await state(page)).toMatchObject({ f: 10, V: 100 });
});

test('a Newtonian electron linac shows the v > c badge once v passes c; Relativity clears it', async ({ page }) => {
  await open(page);
  const p = panel(page);
  const badge = p.getByText('v > c: Newtonian model invalid');
  await p.getByRole('combobox', { name: 'Particle' }).selectOption('electron');
  await build(page).click();
  await expect(badge).toBeHidden();
  await runToEnd(page).click();
  await expect(badge).toBeVisible();
  await expect(p.getByRole('status', { name: 'v/c' })).toHaveAttribute('data-ftl', 'true');
  expect(await state(page)).toMatchObject({ particle: 'electron', fasterThanLight: true });

  await p.getByRole('checkbox', { name: 'Relativity' }).check();
  await build(page).click();
  await runToEnd(page).click();
  await expect(badge).toBeHidden();
  const s = await state(page);
  expect(s.fasterThanLight).toBe(false);
  expect(s.beta).toBeLessThan(1);
});

test('with Inject particles off, only the RF runs: Step, Back and Run to end are disabled', async ({ page }) => {
  await open(page);
  await build(page).click();
  await panel(page).getByRole('checkbox', { name: 'Inject particles' }).uncheck();
  for (const name of ['Step', 'Back', 'Run to end']) {
    await expect(panel(page).getByRole('button', { name, exact: true })).toBeDisabled();
  }
  await expect(panel(page).getByRole('status', { name: 'Period' })).toBeVisible();
  expect(await state(page)).toMatchObject({ inject: false });
});
