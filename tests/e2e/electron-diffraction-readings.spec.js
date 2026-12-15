import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';

// The Davisson–Germer Mode's Collector readings (its Log) on the Standalone page: Record, the
// readings' Display tab, delete, Copy CSV, the lock during a Sweep, and what a reload and a share
// link keep. The CSV text and the entry readers are tested in
// tests/unit/electron-diffraction/readings.test.js; this checks the wiring.

const PAGE = '/tools/electron-diffraction/';
const SAVED = 'fw1:standalone:electron-diffraction:davisson-germer';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

const dg = (page) => page.locator('[data-mode="davisson-germer"]');
const readings = (page) => page.evaluate(() => window.toolHost.instances[0].log.entries());
const saved = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVED);
const readingsTab = (page) => dg(page).getByRole('tab', { name: /Collector readings/ });

async function setBox(page, name, value) {
  const box = dg(page).getByRole('spinbutton', { name });
  await box.fill(String(value));
  await box.press('Enter');
}

async function record(page, current) {
  await dg(page).getByRole('spinbutton', { name: /Current you read/ }).fill(String(current));
  await dg(page).getByRole('button', { name: 'Record', exact: true }).click();
}

test('Record adds a Collector reading at the collector\'s position with the current typed, and refuses a blank or a value off the dial', async ({ page }) => {
  await open(page);
  await setBox(page, 'Angle φ (°)', 50.5);
  await record(page, '3.8');
  expect(await readings(page)).toEqual([{ n: 1, V: 54, phi: 50.5, azimuth: 0, current: 3.8 }]);
  await expect(dg(page).getByRole('status').filter({ hasText: 'Collector reading 1 added' })).toBeVisible();
  await expect(readingsTab(page)).toContainText('1');

  const box = dg(page).getByRole('spinbutton', { name: /Current you read/ });
  for (const bad of ['', '7']) {
    await record(page, bad);
    await expect(box).toHaveAttribute('aria-invalid', 'true');
    await expect(dg(page).getByRole('status').filter({ hasText: /type the current \(0 to 5\)/ })).toBeVisible();
  }
  expect(await readings(page)).toHaveLength(1);

  // Enter in the box records too.
  await setBox(page, 'Voltage V (V)', 65);
  await box.fill('1.2');
  await box.press('Enter');
  expect((await readings(page)).map((r) => [r.n, r.V, r.current])).toEqual([[1, 54, 3.8], [2, 65, 1.2]]);
  await expect(box).not.toHaveAttribute('aria-invalid', 'true');
});

test('the readings are in their own Display tab, rows delete, and Copy CSV gives a header and one row each', async ({ page }) => {
  await open(page);
  await record(page, 1);
  await record(page, 2);
  await record(page, 3);
  await readingsTab(page).click();
  const table = dg(page).getByRole('region', { name: 'Collector readings' });
  await expect(table.locator('tbody tr')).toHaveCount(3);
  await table.getByRole('button', { name: 'Delete Collector reading 2' }).click();
  await expect(table.locator('tbody tr')).toHaveCount(2);
  expect((await readings(page)).map((r) => r.n)).toEqual([1, 3]);
  await expect(readingsTab(page)).toContainText('2');

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await dg(page).getByRole('button', { name: 'Copy CSV' }).click();
  const lines = (await page.evaluate(() => navigator.clipboard.readText())).trimEnd().split(/\r?\n/);
  expect(lines).toEqual(['reading,V (V),phi (deg),azimuth (deg),current (arb. units)', '1,54,75.0,0,1.00', '3,54,75.0,0,3.00']);
});

test('Record is locked during a Sweep', async ({ page }) => {
  await open(page);
  await dg(page).getByRole('button', { name: 'Sweep', exact: true }).click();
  await expect(dg(page).getByRole('button', { name: 'Record', exact: true })).toBeDisabled();
  await dg(page).getByRole('button', { name: 'Stop: Sweep' }).click();
  await expect(dg(page).getByRole('button', { name: 'Record', exact: true })).toBeEnabled();
});

test('a reload restores the Collector readings and their numbering; a share link and the saved Setup leave them and the maximum pointer out', async ({ page }) => {
  await open(page);
  await record(page, 1);
  await record(page, 2);
  await record(page, 3);
  await readingsTab(page).click();
  await dg(page).getByRole('button', { name: 'Delete Collector reading 2' }).click();
  const before = await readings(page);
  const fields = await page.evaluate(() => window.toolHost.instances[0].log.describe());
  for (const r of before) expect(Object.keys(r).sort()).toEqual(Object.keys(fields).sort());

  const stored = await saved(page);
  expect(stored.log).toEqual(before);
  expect(Object.keys(stored.serialized).sort()).toEqual(['V', 'azimuth', 'phi', 'sweepFrom', 'sweepTo']);
  expect(JSON.stringify(stored)).not.toMatch(/max/i);

  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(Object.keys(shared.state).sort()).toEqual(['V', 'azimuth', 'phi', 'sweepFrom', 'sweepTo']);
  expect(JSON.stringify(shared)).not.toMatch(/current|reading/);

  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await readings(page)).toEqual(before);
  await expect(readingsTab(page)).toContainText('2');
  await readingsTab(page).click();
  await expect(dg(page).getByRole('region', { name: 'Collector readings' }).locator('tbody tr')).toHaveCount(2);
  // Numbering carries on past the highest number kept.
  await record(page, 4);
  expect((await readings(page)).map((r) => r.n)).toEqual([1, 3, 4]);
});
