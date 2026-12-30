import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { partOverflows } from './helpers/spectrometer-steps.js';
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
const focusPart = (page) => page.getByRole('tabpanel', { name: /Part 1/ });
const savedState = (page) => page.evaluate(() => window.activityHost.instances.focus.serialize());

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
  const look = focusPart(page).locator('.fw-controls').getByText('Look', { exact: true });
  await expect(focusPart(page).locator('.sp-goal')).toBeVisible();
  await expect(focusPart(page).locator('.sp-answer')).toBeHidden();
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
  await expect(focusPart(page).locator('.fw-section-label', { hasText: 'Turn the table' })).toBeHidden();
  await expect(page.getByRole('slider', { name: /screw/ })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Show the tilts' })).toBeHidden();
});

const squaringState = (page) => page.evaluate(() => window.activityHost.instances.squaring.state.snapshot());
/** Lays the Reflection on the Cross hairs at the face in front, with the table screw alone. */
async function matchFace(page) {
  const { face, telescopeTilt, ...tilts } = await squaringState(page);
  const box = page.getByRole('spinbutton', { name: /^Table screw O/ });
  await box.fill(String(Number(await box.inputValue()) - (telescopeTilt + tilts[`tableTilt${face}`]) / 20)); // 20′ a turn
  await box.press('Enter');
}

test('the Squaring Part opens at its step, in focus; its first Task passes with face 1 matched, and a reload keeps it', async ({ page }) => {
  await start(page);
  await page.getByRole('tab', { name: /Part 2: Squaring/ }).click();
  await expect(page.getByRole('button', { name: '3 Squaring' })).toHaveAttribute('aria-pressed', 'true');
  expect(await squaringState(page)).toMatchObject({ step: 'squaring', face: 1, telescopeFocus: 'in focus', square: false });
  await expect(page.getByRole('checkbox', { name: 'Show the tilts' })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeHidden();

  const task = page.getByRole('region', { name: 'Task 2.1' });
  await matchFace(page);
  expect(await squaringState(page)).toMatchObject({ reflection: 'on the cross hairs', square: false });
  await task.getByRole('textbox').fill('On the cross hairs again.');
  await page.getByRole('button', { name: 'Face 2' }).click();
  await page.getByRole('button', { name: 'Submit Task 2.1' }).click();
  await expect(task).toHaveAttribute('data-status', 'passed');
  await expect(page.getByRole('button', { name: 'Check', exact: true })).toBeVisible();

  const before = await squaringState(page);
  await page.reload();
  await page.waitForFunction(() => window.activityHost);
  expect(await squaringState(page)).toEqual(before);
  await page.getByRole('tab', { name: /Part 2: Squaring/ }).click(); // a reload opens on Part 1
  await expect(task).toHaveAttribute('data-status', 'passed');
});

test('a Run saved before the Squaring Part keeps its Focus Part, and its new Part keeps one start', async ({ page }) => {
  await start(page);
  await setInFocus(page, 'eyepiece', 'Eyepiece (L) (mm)');
  await page.getByRole('region', { name: 'Task 1.1' }).getByRole('radio', { name: /with your eye relaxed/ }).check();
  await page.getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(page.getByRole('region', { name: 'Task 1.1' })).toHaveAttribute('data-status', 'passed');
  const focus = await savedState(page);
  await page.addInitScript(() => { // the save as it was then, put in place once
    if (sessionStorage.getItem('aged')) return;
    sessionStorage.setItem('aged', 'yes');
    const key = 'fw1:run:spectrometer-setup', run = JSON.parse(localStorage.getItem(key));
    delete run.parts.squaring;
    localStorage.setItem(key, JSON.stringify(run));
  });
  await page.reload();
  await page.waitForFunction(() => window.activityHost);
  expect(await savedState(page)).toEqual(focus);
  await expect(page.getByRole('region', { name: 'Task 1.1' })).toHaveAttribute('data-status', 'passed');
  const first = await squaringState(page);
  expect(first).toMatchObject({ step: 'squaring', square: false });
  await page.reload();
  await page.waitForFunction(() => window.activityHost);
  expect(await squaringState(page)).toEqual(first);
});

test('no step of any Part scrolls inside itself at 1366 × 768', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await start(page);
  const steps = await partOverflows(page);
  expect(steps).toHaveLength(7);
  for (const { at, chosen, over } of steps) {
    expect(chosen, at).toBe('true');
    expect(over, at).toBeLessThanOrEqual(0);
  }
});
