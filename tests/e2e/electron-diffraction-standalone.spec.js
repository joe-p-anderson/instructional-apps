import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';

// The Electron Diffraction Tool's Standalone page. The physics is the engine's
// (tests/unit/electron-diffraction/engine.test.js); this checks the wiring only.

const PAGE = '/tools/electron-diffraction/';
const MODES = ['davisson-germer'];
const SETUP_KEYS = ['V', 'azimuth', 'phi', 'sweepFrom', 'sweepTo'];

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode = 'davisson-germer') => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode = 'davisson-germer') => page.locator(`[data-mode="${mode}"]`);
const modeTabs = (page) => page.locator('.fw-tabs').getByRole('tab');

test('the Standalone page opens on the Davisson–Germer Mode, with the apparatus, the meter and the layer waves open', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Electron Diffraction');
  await expect(modeTabs(page)).toHaveText(['Davisson–Germer']);
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  const dg = panel(page);
  await expect(dg.locator('[data-display="apparatus"]')).toBeVisible();
  await expect(dg.getByRole('meter', { name: /Collector current/ })).toBeVisible();
  await expect(dg.getByRole('button', { name: 'Waves from each layer' })).toHaveAttribute('aria-expanded', 'true');
  await expect(dg.getByRole('img', { name: /Waves from 4 layers/ })).toBeVisible();
  // D is given; λ never shown.
  await expect(dg).toContainText('0.215');
  await expect(dg).not.toContainText('λ');
  const s = await state(page);
  expect(s).toMatchObject({ mode: 'davisson-germer', V: 54, azimuth: 0, sweepFrom: 20, sweepTo: 90 });
  expect(typeof s.current).toBe('number');
  // In Standalone mode the azimuth Controls are there.
  await expect(dg.getByRole('button', { name: 'Sweep azimuth' })).toBeVisible();
});

test('the angle Control moves the collector, and the layer waves minimize', async ({ page }) => {
  await open(page);
  const dg = panel(page);
  await dg.getByRole('spinbutton', { name: 'Angle φ (°)' }).fill('51');
  await dg.getByRole('spinbutton', { name: 'Angle φ (°)' }).press('Enter');
  expect((await state(page)).phi).toBe(51);
  await expect(dg.getByRole('img', { name: /collector at 51\.0 degrees/ })).toBeAttached();
  await dg.getByRole('button', { name: 'Waves from each layer' }).click();
  await expect(dg.getByRole('button', { name: 'Waves from each layer' })).toHaveAttribute('aria-expanded', 'false');
});

test('Sweep locks the Setup, swings the arm from stop to stop and records nothing', async ({ page }) => {
  await open(page);
  const dg = panel(page);
  const from = dg.getByRole('spinbutton', { name: 'Sweep from (°)' });
  await from.fill('40');
  await from.press('Enter');
  const to = dg.getByRole('spinbutton', { name: 'Sweep to (°)' });
  await to.fill('42'); // under 5° from the other stop: that one is pushed back to 37
  await to.press('Enter');
  expect(await state(page)).toMatchObject({ sweepFrom: 37, sweepTo: 42 });
  await dg.getByRole('button', { name: 'Sweep', exact: true }).click();
  await expect(dg.getByRole('button', { name: 'Stop: Sweep' })).toBeVisible();
  await expect(dg.getByRole('spinbutton', { name: 'Voltage V (V)' })).toBeDisabled();
  await expect(dg.getByRole('button', { name: 'Sweep azimuth' })).toBeDisabled();
  await expect(dg.getByRole('button', { name: 'Sweep', exact: true })).toBeVisible({ timeout: 6000 });
  await expect(dg.getByRole('spinbutton', { name: 'Voltage V (V)' })).toBeEnabled();
  expect((await state(page)).phi).toBe(42);
});

test('a share link carries only the Setup keys and restores them', async ({ page }) => {
  await open(page);
  const dg = panel(page);
  const volts = dg.getByRole('spinbutton', { name: 'Voltage V (V)' });
  await volts.fill('65');
  await volts.press('Enter');
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared.mode).toBe('davisson-germer');
  expect(Object.keys(shared.state).sort()).toEqual(SETUP_KEYS);
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect((await state(page)).V).toBe(65);
});
