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
/** The Oscilloscope Mode's Log: its Exposures (ADR 0006). */
const exposures = (page) => page.evaluate((i) => window.toolHost.instances[i].log.entries(), MODES.indexOf('scope'));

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

test('a 1-min Exposure at the summit plays, then its photo comes into view with its counter total', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: 'Oscilloscope' }).click();
  const scope = panel(page, 'scope');
  await expect(scope.getByText('Detector setup', { exact: false }).first()).toBeVisible(); // the iron hint
  await scope.getByRole('button', { name: '1 min' }).click();
  await scope.getByRole('button', { name: 'Take exposure' }).click();

  // While it runs, only one Exposure can be going: Take exposure gives way to Stop.
  await expect(scope.getByRole('button', { name: 'Stop exposure' })).toBeVisible();
  await expect(scope.getByRole('button', { name: 'Take exposure' })).toBeHidden();
  expect(await state(page, 'scope')).toMatchObject({ playing: true, exposureMinutes: 1 });
  expect(await exposures(page)).toEqual([]);

  const photo = scope.locator('.mu-exposure');
  await expect(photo).toHaveCount(1, { timeout: 15_000 });
  await expect(scope.getByRole('button', { name: 'Take exposure' })).toBeVisible();
  const s = await state(page, 'scope');
  expect(s.playing).toBe(false);
  expect(s).not.toHaveProperty('exposures'); // a list is never State (ADR 0006)
  const log = await exposures(page);
  expect(log).toHaveLength(1);
  const [ex] = log;
  expect(ex).toMatchObject({ id: 1, site: 'summit', layers: 10, minutes: 1, readings: [] });
  expect(ex).not.toHaveProperty('events'); // the raw simulated events stay out of the Log
  const fields = await page.evaluate(() => window.toolHost.instances[1].log.describe());
  expect(Object.keys(ex).sort()).toEqual(Object.keys(fields).sort());
  await expect(photo.locator('figcaption')).toContainText(`counter ${ex.counter}`);
  await expect(photo.locator('figcaption')).toContainText('Mt. Washington');
  await expect(scope.getByText(`Readings 0 / counter ${ex.counter}`)).toBeVisible();

  // The view goes back to the live scope, its counter still on the total, and to the photo again.
  await scope.getByRole('combobox', { name: 'View' }).selectOption('live');
  await expect(photo).toBeHidden();
  await expect(scope.getByRole('status', { name: 'Counter' })).toHaveText(String(ex.counter).padStart(5, '0'));
  await scope.getByRole('combobox', { name: 'View' }).selectOption('1');
  await expect(photo).toBeVisible();
});

/** Take a 1-min summit Exposure on the Oscilloscope tab and wait for its photo and Readings table. */
async function takeOneMinute(page) {
  await page.getByRole('tab', { name: 'Oscilloscope' }).click();
  const scope = panel(page, 'scope');
  await scope.getByRole('button', { name: '1 min' }).click();
  await scope.getByRole('button', { name: 'Take exposure' }).click();
  const photo = scope.locator('.mu-exposure');
  await expect(photo).toHaveCount(1, { timeout: 15_000 });
  return { scope, photo, table: scope.locator('.mu-readings') };
}

test('typing two Readings counts them against the counter, and Copy CSV gives the header and two rows', async ({ page }) => {
  await open(page);
  const { scope, table } = await takeOneMinute(page);
  const [{ counter }] = await exposures(page);

  await table.getByRole('button', { name: 'Add a Reading' }).click();
  await table.getByRole('spinbutton', { name: 'Reading 1 (µs)' }).fill('2.4');
  await table.getByRole('button', { name: 'Add a Reading' }).click();
  await table.getByRole('spinbutton', { name: 'Reading 2 (µs)' }).fill('9.3');
  await expect(table.getByText(`Readings 2 / counter ${counter}`)).toBeVisible();
  // 9.3 µs is past the 8.5 µs sweep: kept, but its row is flagged.
  await expect(table.getByRole('spinbutton', { name: 'Reading 2 (µs)' })).toHaveAttribute('aria-invalid', 'true');
  await expect(table.getByRole('spinbutton', { name: 'Reading 1 (µs)' })).not.toHaveAttribute('aria-invalid', 'true');
  expect((await exposures(page))[0].readings).toEqual([2.4, 9.3]);

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await scope.getByRole('button', { name: 'Copy CSV' }).click();
  await expect(scope.getByText('Copied!')).toBeVisible();
  const lines = (await page.evaluate(() => navigator.clipboard.readText())).trimEnd().split(/\r?\n/); // the OS clipboard may hand back CRLF
  expect(lines.filter((l) => l.startsWith('#'))).toHaveLength(4);
  const [columns, ...rows] = lines.filter((l) => !l.startsWith('#'));
  expect(columns).toBe('exposure,site,iron_layers,iron_ft,iron_g_cm2,length_min,counter_total,decay_time_us');
  expect(rows).toEqual([`1,summit,10,2.50,600.0,1,${counter},2.4`, `1,summit,10,2.50,600.0,1,${counter},9.3`]);

  const [download] = await Promise.all([page.waitForEvent('download'), scope.getByRole('button', { name: 'Download CSV' }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
});

test('a share link carries only the Setup keys, never the Exposures', async ({ page }) => {
  await open(page);
  const { table } = await takeOneMinute(page);
  await table.getByRole('button', { name: 'Add a Reading' }).click();
  await table.getByRole('spinbutton', { name: 'Reading 1 (µs)' }).fill('3.15');

  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(Object.keys(shared.state).sort()).toEqual(['exposureMinutes', 'layers', 'site']);
});

test('after a reload the Exposures come back with their photos and Readings, still editable', async ({ page }) => {
  await open(page);
  const { table, photo } = await takeOneMinute(page);
  await table.getByRole('button', { name: 'Add a Reading' }).click();
  await table.getByRole('spinbutton', { name: 'Reading 1 (µs)' }).fill('3.15');
  await photo.locator('.mu-photo-canvas').focus();
  await page.keyboard.press('ArrowDown');
  const before = await exposures(page);
  expect(before[0].readings).toEqual([3.15]);
  const pixels = (locator) => locator.locator('.mu-photo-canvas').evaluate((cv) => cv.toDataURL());
  const print = await pixels(photo);

  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await exposures(page)).toEqual(before);
  await page.getByRole('tab', { name: 'Oscilloscope' }).click();
  const scope = panel(page, 'scope');
  await scope.getByRole('combobox', { name: 'View' }).selectOption('1');
  const again = scope.locator('.mu-exposure');
  await expect(again).toBeVisible();
  await expect(again.locator('figcaption')).toContainText(`counter ${before[0].counter}`);
  // The same photo, regenerated from the Exposure's seed, with the graticule where it was left.
  await expect.poll(() => pixels(again)).toBe(print);
  const rows = scope.locator('.mu-readings');
  await expect(rows.getByRole('spinbutton', { name: 'Reading 1 (µs)' })).toHaveValue('3.15');
  await rows.getByRole('button', { name: 'Add a Reading' }).click();
  await rows.getByRole('spinbutton', { name: 'Reading 2 (µs)' }).fill('4.5');
  await expect.poll(async () => (await exposures(page))[0].readings).toEqual([3.15, 4.5]);
});
