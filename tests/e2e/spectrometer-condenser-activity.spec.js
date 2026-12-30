import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { partOverflows } from './helpers/spectrometer-steps.js';
import { readReport } from '../../framework/v1/report.js';

// The Activity "Condenser" on the spectrometer Tool. Its judging is tested through the runner
// (tests/unit/spectrometer/condenser-activity.test.js); this checks the wiring only.

const PAGE = '/tools/spectrometer/activities/condenser.html';

test('the page loads, and the first Task is missed, then passed, and goes in the Report', async ({ page }) => {
  await page.goto(PAGE);
  await expect(page).toHaveTitle('Condenser');
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();

  const task = page.getByRole('region', { name: 'Task 1.1' });
  const submit = page.getByRole('button', { name: 'Submit Task 1.1' });
  await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeHidden();
  await expect(page.getByRole('button', { name: '2 Flame' })).toBeDisabled();

  await task.getByRole('radio', { name: 'It narrows to a strip.' }).check();
  await submit.click();
  await expect(task.getByRole('status', { name: '1.1 feedback' })).toHaveText('✗ Collimator lens = not filled; need filled');
  await expect(task.getByText('Hint:')).toBeVisible();

  const tube = page.getByRole('spinbutton', { name: 'Tube to slit (mm)' });
  await tube.fill('10');
  await tube.press('Enter');
  await submit.click();
  await expect(task).toHaveAttribute('data-status', 'passed');

  // The next Task opens the steps and the flame.
  await page.getByRole('button', { name: '2 Flame' }).click();
  await expect(page.getByRole('slider', { name: 'Flame to slit (mm)' })).toBeEnabled();

  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download Report$/ }).first().click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'condenser', course: 'PHY 4120' });
  const [missed, passed] = report.parts[0].tasks[0].attempts;
  expect(missed).toMatchObject({ passed: false, state: { tube: 50 } });
  expect(passed).toMatchObject({ passed: true, state: { tube: 10, collimatorLens: 'filled' } });
  expect(passed.snapshots.map((s) => s.display)).toEqual(['rail', 'jaws', 'through-slit']);
});

test('the Condenser step, whose words are the longest, fits its Display with Check hidden', async ({ page }) => {
  await page.goto(PAGE);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.evaluate(() => Object.values(window.activityHost.instances)[0].restore({ step: 'condenser', lens: 150 }));
  await expect(page.getByRole('heading', { name: 'On the slit’s jaws' })).toBeVisible();
  for (const size of [{ width: 1366, height: 768 }, { width: 1280, height: 800 }]) {
    await page.setViewportSize(size);
    await expect.poll(() => page.locator('.sp-condenser').evaluate((el) => el.scrollHeight - el.clientHeight), `${size.width}×${size.height}`).toBeLessThanOrEqual(0);
  }
});

test('no step of any Part scrolls inside itself at 1366 × 768', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto(PAGE);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
  const steps = await partOverflows(page);
  expect(steps).toHaveLength(4);
  for (const { at, chosen, over } of steps) {
    expect(chosen, at).toBe('true');
    expect(over, at).toBeLessThanOrEqual(0);
  }
});
