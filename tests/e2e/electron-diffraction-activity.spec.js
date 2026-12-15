import { test, expect } from '@playwright/test';

// The Activity "Electron diffraction" on the electron-diffraction Tool, Part 1 (Davisson–Germer):
// the page loads with the Standalone-only Controls hidden and the layer waves minimized, and the
// first Task can be submitted. The λ Tasks are judged in tests/unit/electron-diffraction/activity.test.js.

const PAGE = '/tools/electron-diffraction/activities/electron-diffraction.html';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.activityHost);
  await expect(page).toHaveTitle('Electron diffraction');
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
}

const part = (page) => page.getByRole('tabpanel', { name: /Part 1: Davisson–Germer/ });

test('Part 1 opens below the lobe with the azimuth Controls and column hidden and the layer waves minimized', async ({ page }) => {
  await open(page);
  const p1 = part(page);
  await expect(p1.getByRole('slider', { name: 'Voltage V' })).toHaveValue('28');
  await expect(p1.getByRole('slider', { name: 'Azimuth' })).toBeHidden();
  await expect(p1.getByRole('button', { name: 'Sweep azimuth' })).toBeHidden();
  await expect(p1.getByRole('button', { name: 'Waves from each layer' })).toHaveAttribute('aria-expanded', 'false');

  await p1.getByRole('spinbutton', { name: /Current you read/ }).fill('0.4');
  await p1.getByRole('button', { name: 'Record', exact: true }).click();
  await p1.getByRole('tab', { name: /Collector readings/ }).click();
  const table = p1.getByRole('region', { name: 'Collector readings' });
  await expect(table.locator('tbody tr')).toHaveCount(1);
  await expect(table.getByRole('columnheader', { name: /Azimuth/ })).toHaveCount(0);
  await expect(table.getByRole('columnheader', { name: /Current/ })).toBeVisible();
});

test('the first Task can be submitted', async ({ page }) => {
  await open(page);
  const p1 = part(page);
  const region = p1.getByRole('region', { name: 'Task 1.1' });
  await region.getByRole('textbox', { name: /lobe's angle/ }).fill('None below 32 V; above it the lobe moves inward.');
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(region).toHaveAttribute('data-status', 'passed');
});
