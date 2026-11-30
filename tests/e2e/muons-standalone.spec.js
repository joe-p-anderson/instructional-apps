import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';

// The Muon Time Dilation Tool's Standalone page: the Detector setup and Oscilloscope Mode tabs.
// The physics is the engine's (tests/unit/muons/engine.test.js); this checks the wiring only.

const PAGE = '/tools/muons/';
const MODES = ['setup', 'scope'];

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode) => page.locator(`[data-mode="${mode}"]`);

test('the Standalone page loads the two Mode tabs, opening on Detector setup', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Muon Time Dilation');
  await expect(page.getByRole('tab')).toHaveText(['Detector setup', 'Oscilloscope']);
  await expect(page.getByRole('tab', { name: 'Detector setup' })).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  await expect(panel(page, 'setup').locator('.fw-display').first()).toBeVisible();

  await page.getByRole('tab', { name: 'Oscilloscope' }).click();
  await expect(panel(page, 'scope').locator('.fw-display').first()).toBeVisible();
  expect(await state(page, 'scope')).toMatchObject({ mode: 'scope' });
});

test('stepping the iron changes the thickness readout, and State publishes the Energy band', async ({ page }) => {
  await open(page);
  const setup = panel(page, 'setup');
  const readout = setup.getByRole('status', { name: 'Iron thickness' });
  await expect(readout).toHaveText('2.50 ft · 600 g/cm²');
  const before = await state(page, 'setup');
  expect(before).toMatchObject({ mode: 'setup', site: 'summit', layers: 10, ironFt: 2.5 });

  await setup.getByRole('button', { name: 'Remove a layer' }).click();
  await expect(readout).toHaveText('2.25 ft · 540 g/cm²');
  const after = await state(page, 'setup');
  expect(after).toMatchObject({ layers: 9, ironFt: 2.25 });
  expect(after.ironGcm2).toBeCloseTo(540, 0);
  // Less iron lets through slower muons: the band moves down in E, v/c and γ.
  for (const k of ['Elo', 'Ehi', 'vlo', 'vhi', 'gammaLo', 'gammaHi']) {
    expect(after[k], k).toBeGreaterThan(0);
    expect(after[k], k).toBeLessThan(before[k]);
  }
  expect(after.Ehi).toBeGreaterThan(after.Elo);

  // The band is read off the graphs: none of its numbers is printed on the page.
  const text = await page.locator('body').innerText();
  for (const v of [after.Elo, after.Ehi]) expect(text).not.toContain(v.toFixed(2));
  for (const v of [after.vlo, after.vhi]) expect(text).not.toContain(v.toFixed(4));
});

test('a share link restores the Site and the iron', async ({ page, browser }) => {
  await open(page);
  const setup = panel(page, 'setup');
  await setup.getByRole('combobox', { name: 'Site' }).selectOption('cambridge');
  for (let i = 0; i < 4; i += 1) await setup.getByRole('button', { name: 'Remove a layer' }).click();
  const url = await copyShareLink(page);

  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs, 'setup')).toMatchObject({ site: 'cambridge', layers: 6, ironFt: 1.5 });
  await expect(panel(theirs, 'setup').getByRole('status', { name: 'Iron thickness' })).toHaveText('1.50 ft · 360 g/cm²');
  await other.close();
});

test('a 1-min Exposure at the summit plays, then puts a photo in the Exposure list with its counter total', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Oscilloscope' }).click();
  const scope = panel(page, 'scope');
  await expect(scope.getByText('Detector setup', { exact: false }).first()).toBeVisible(); // the iron banner
  await scope.getByRole('button', { name: '1 min' }).click();
  await scope.getByRole('button', { name: 'Take exposure' }).click();

  // While it runs, only one Exposure can be going: Take exposure gives way to Stop.
  await expect(scope.getByRole('button', { name: 'Stop exposure' })).toBeVisible();
  await expect(scope.getByRole('button', { name: 'Take exposure' })).toBeHidden();
  expect(await state(page, 'scope')).toMatchObject({ running: true, exposureMinutes: 1, exposures: [] });

  const photo = scope.locator('.mu-exposure');
  await expect(photo).toHaveCount(1, { timeout: 15_000 });
  await expect(scope.getByRole('button', { name: 'Take exposure' })).toBeVisible();
  const s = await state(page, 'scope');
  expect(s.running).toBe(false);
  expect(s.exposures).toHaveLength(1);
  const [ex] = s.exposures;
  expect(ex).toMatchObject({ id: 1, site: 'summit', layers: 10, minutes: 1 });
  expect(ex.counter).toBe(ex.events.length);
  await expect(photo.locator('figcaption')).toContainText(`counter ${ex.counter}`);
  await expect(photo.locator('figcaption')).toContainText('Mt. Washington');
  await expect(scope.getByRole('status', { name: 'Counter' })).toHaveText(String(ex.counter).padStart(5, '0'));
});
