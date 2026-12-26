import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';
import { drawStart } from '../../tools/spectrometer/engine.js';

// The Activity "Spectrometer setup" on the spectrometer Tool. Its judging is tested through the
// runner (tests/unit/spectrometer/setup-activity.test.js); this checks the wiring only.

const PAGE = '/tools/spectrometer/activities/spectrometer-setup.html';

async function start(page) {
  await page.goto(PAGE);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
}
const savedState = (page) => page.evaluate(() => Object.values(window.activityHost.instances)[0].serialize());

/** Types a part's in-focus setting for the Run's own start. */
async function setInFocus(page, key, name) {
  const { seed, start: n } = await savedState(page);
  const box = page.getByRole('spinbutton', { name });
  await box.fill(String(drawStart(seed, n).focus[key]));
  await box.press('Enter');
}

test('the page loads, and the first Task is missed, then passed, and goes in the Report; a reload keeps the start', async ({ page }) => {
  await start(page);
  await expect(page).toHaveTitle('Spectrometer setup');
  const task = page.getByRole('region', { name: 'Task 1.1' });
  const submit = page.getByRole('button', { name: 'Submit Task 1.1' });
  await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeHidden();
  await expect(page.getByRole('button', { name: '2 Telescope' })).toBeDisabled();

  await task.getByRole('radio', { name: /with your eye relaxed/ }).check();
  await submit.click();
  await expect(task.getByRole('status', { name: '1.1 feedback' })).toHaveText('✗ Eyepiece focus = blurred; need in focus');

  await setInFocus(page, 'eyepiece', 'Eyepiece (L) (mm)');
  await submit.click();
  await expect(task).toHaveAttribute('data-status', 'passed');
  await page.getByRole('button', { name: '2 Telescope' }).click();
  await expect(page.getByRole('slider', { name: 'Ring (M) (mm)' })).toBeEnabled();

  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Download Report$/ }).first().click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'spectrometer-setup', course: 'PHY 4120' });
  expect(report.parts[0].tasks[0].attempts.map((a) => a.passed)).toEqual([false, true]);

  const before = await savedState(page);
  await page.reload();
  await page.waitForFunction(() => window.activityHost);
  expect(await savedState(page)).toEqual(before);
  await expect(page.getByRole('slider', { name: 'Ring (M) (mm)' })).toBeEnabled();
});

test('what the Tasks hide leaves no line for Check’s answer and no empty heading over the rays', async ({ page }) => {
  await start(page);
  const look = page.locator('.fw-controls').getByText('Look', { exact: true });
  await expect(page.locator('.sp-focus .sp-goal')).toBeVisible();
  await expect(page.locator('.sp-focus .sp-answer')).toBeHidden();
  await page.evaluate(() => Object.values(window.activityHost.instances)[0].controls.get('rays').hide());
  await expect(look).toBeHidden(); // step 1 has no card
  await page.evaluate(() => Object.values(window.activityHost.instances)[0].restore({ step: 'telescope' }));
  await expect(look).toBeVisible();
});

test('the Focus Part keeps to its three steps, without squaring or its Controls', async ({ page }) => {
  await start(page);
  await expect(page.getByRole('group', { name: 'Step' }).getByRole('button')).toHaveText(['1 Eyepiece', '2 Telescope', '3 Collimator']);
  const at = await page.evaluate(() => {
    const instance = Object.values(window.activityHost.instances)[0];
    for (const id of ['face', 'telescopeScrew', 'tableScrew', 'tilts']) instance.controls.get(id).show();
    instance.restore({ step: 'squaring' });
    return instance.state.snapshot().step;
  });
  expect(at).toBe('eyepiece');
  await expect(page.locator('.fw-section-label', { hasText: 'Turn the table' })).toBeHidden();
  await expect(page.getByRole('slider', { name: /screw/ })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Show the tilts' })).toBeHidden();
});
