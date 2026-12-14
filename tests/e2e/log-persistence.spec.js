import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';

// A Tool's Log (ADR 0006) autosaves and comes back with the instance, in Standalone mode and
// in a Run, but never rides in a share link.

const entries = (page, host = 'toolHost') => page.evaluate((h) => {
  const { instances } = window[h];
  return (Array.isArray(instances) ? instances[0] : Object.values(instances)[0]).log.entries();
}, host);

test('Standalone mode autosaves the Log and restores it on reload', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/log-standalone.html');
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('spinbutton', { name: 'Level' }).fill('3');
  await page.getByRole('spinbutton', { name: 'Level' }).press('Enter');
  await page.getByRole('button', { name: 'Log reading' }).click();
  await page.getByRole('button', { name: 'Log reading' }).click();
  await page.getByRole('button', { name: 'Delete last' }).click();
  await page.getByRole('button', { name: 'Log reading' }).click();
  await expect(page.getByRole('note', { name: 'Save status' })).toHaveText(/^Saved/);

  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await entries(page)).toEqual([{ level: 3, counts: [3, 4] }, { level: 3, counts: [3, 4] }]);
  await expect(page.getByRole('list', { name: 'Log' }).getByRole('listitem')).toHaveCount(2);
  expect(await page.evaluate(() => window.toolHost.instances[0].state.snapshot())).toEqual({ level: 3 });
});

test('the share link carries the Setup but no Log', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/log-standalone.html');
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('button', { name: 'Log reading' }).click();
  const url = await copyShareLink(page);
  const json = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(json).toEqual({ mode: 'main', state: { level: 1 } });
});

test('in a Run the Log survives a reload, and Start over clears it', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/log-activity.html');
  await page.waitForFunction(() => window.activityHost);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Log reading' }).click();
  await page.getByRole('button', { name: 'Log reading' }).click();

  await page.reload();
  await page.waitForFunction(() => window.activityHost);
  expect(await entries(page, 'activityHost')).toEqual([{ level: 1, counts: [1, 2] }, { level: 1, counts: [1, 2] }]);

  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Start over' }).click();
  await page.waitForFunction(() => window.activityHost);
  await expect(page.getByRole('list', { name: 'Log' }).getByRole('listitem')).toHaveCount(0);
  expect(await entries(page, 'activityHost')).toEqual([]);
});
