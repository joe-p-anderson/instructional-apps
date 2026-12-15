import { test, expect } from '@playwright/test';

// The Activity "Electron diffraction" on the electron-diffraction Tool. Part 1 (Davisson–Germer):
// the page loads with the Standalone-only Controls hidden and the layer waves minimized, and the
// first Task can be submitted. Parts 2 (Transmission) and 3 (TEM) open at their Setups and their
// first Tasks pass with the real Controls. Every Task is judged in
// tests/unit/electron-diffraction/activity.test.js.

const PAGE = '/tools/electron-diffraction/activities/electron-diffraction.html';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.activityHost);
  await expect(page).toHaveTitle('Electron diffraction');
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
}

const part = (page, name = /Part 1: Davisson–Germer/) => page.getByRole('tabpanel', { name });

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

test('Part 2 opens on one Flake at 3 kV, and its first Task passes once an (11) spot is picked', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: /Part 2/ }).click();
  const p2 = part(page, /Part 2: Transmission/);
  await expect(p2.getByRole('slider', { name: 'Voltage V' })).toHaveValue('3');
  await expect(p2.getByRole('button', { name: '(10)', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const region = p2.getByRole('region', { name: 'Task 2.1' });
  await region.getByRole('radio', { name: 'The outer (11) spot' }).check();
  await p2.getByRole('button', { name: 'Submit Task 2.1' }).click();
  await expect(region).toHaveAttribute('data-status', 'open');
  await expect(p2.getByRole('status', { name: 'Task 2.1 feedback' })).toContainText('second ring');
  await p2.getByRole('button', { name: '(11)', exact: true }).click();
  await p2.getByRole('button', { name: 'Submit Task 2.1' }).click();
  await expect(region).toHaveAttribute('data-status', 'passed');
});

test('Part 3 opens with only the central beam admitted, and + (10) passes with Show atoms on', async ({ page }) => {
  await open(page);
  await page.getByRole('tab', { name: /Part 3/ }).click();
  const p3 = part(page, /Part 3: TEM/);
  await expect(p3.getByRole('radio', { name: 'Central beam only' })).toBeChecked();
  // The resolution panel is Standalone only: hidden in the Ray diagram tab.
  await p3.getByRole('tab', { name: 'Ray diagram' }).click();
  await expect(p3.getByRole('img', { name: /^Ray diagram/ })).toBeVisible();
  await expect(p3.locator('[data-display="resolution"]')).toBeHidden();
  const first = p3.getByRole('region', { name: 'Task 3.1' });
  await first.getByRole('radio', { name: /^No lattice/ }).check();
  await p3.getByRole('button', { name: 'Submit Task 3.1' }).click();
  await expect(first).toHaveAttribute('data-status', 'passed');

  await p3.getByRole('radio', { name: '+ (10)' }).check();
  await p3.getByRole('checkbox', { name: 'Show atoms' }).check();
  const second = p3.getByRole('region', { name: 'Task 3.2' });
  await second.getByRole('radio', { name: /^In the dark places/ }).check();
  await p3.getByRole('button', { name: 'Submit Task 3.2' }).click();
  await expect(second).toHaveAttribute('data-status', 'passed');
});
