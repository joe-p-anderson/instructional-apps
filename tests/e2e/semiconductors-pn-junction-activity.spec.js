import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';

// The Activity "The p–n Junction" on the semiconductors Tool (Junction Mode).

const PAGE = '/tools/semiconductors/activities/pn-junction.html';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.activityHost);
}

async function enterName(page, name = 'Ada Lovelace') {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('button', { name: 'Start' }).click();
}

const part = (page, n) => page.getByRole('tabpanel', { name: new RegExp(`Part ${n}`) });
const taskRegion = (scope, task) => scope.getByRole('region', { name: `Task ${task}` });

async function submit(scope, task, answers = {}) {
  const region = taskRegion(scope, task);
  for (const [prompt, value] of Object.entries(answers)) {
    await region.getByRole('textbox', { name: prompt }).fill(value);
  }
  await scope.getByRole('button', { name: `Submit Task ${task}` }).click();
  await expect(region).toHaveAttribute('data-status', 'passed');
}

const choose = (scope, name) => scope.getByRole('radio', { name }).check();
const joinButton = (scope) => scope.getByRole('button', { name: 'Join', exact: true });
const biasSlider = (scope) => scope.getByRole('slider', { name: 'Bias (× V_bi)', exact: true });

test('the page title and header read "The p–n Junction"', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('The p–n Junction');
  await expect(page.getByRole('heading', { name: 'The p–n Junction', level: 1 })).toBeVisible();
});

test('the Name gate blocks Part 1 until a name is entered', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Part 1/ })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeHidden();

  await enterName(page);
  await expect(page.getByRole('tab', { name: /Part 1/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeVisible();
});

test('the Join gate hides Join until the prediction is Submitted; the Water/Textbook toggle and pause stay', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p1 = part(page, 1);
  await expect(joinButton(p1)).toBeHidden();
  await expect(p1.locator('[data-control-id="view"]')).toBeVisible();
  await expect(p1.locator('[data-control-id="pause"]')).toBeVisible();

  await submit(p1, '1.1', { 'Which way will the liquid flow when the slabs touch, and why?': 'From n to p, downhill.' });
  await expect(joinButton(p1)).toBeVisible();
  await expect(joinButton(p1)).toBeEnabled();
});

test('the bias gate hides the bias slider in Part 3 until the prediction is Submitted', async ({ page }) => {
  await open(page);
  await enterName(page);
  await page.getByRole('tab', { name: /Part 3/ }).click();
  const p3 = part(page, 3);
  await expect(biasSlider(p3)).toBeHidden();
  await submit(p3, '3.1', { 'What will forward bias do to the hill, and to the flow across the junction?': 'It lowers the hill.' });
  await expect(biasSlider(p3)).toBeVisible();
  await expect(biasSlider(p3)).toBeEnabled();

  // Forward bias past +0.5 V_bi passes the forward Task.
  await biasSlider(p3).focus();
  for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowRight');
  await choose(p3, /^The hill drops by qV/);
  await submit(p3, '3.2');
});

test('a full Run of Part 1 passes every Task and downloads a Report with the prediction and Display snapshots', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await enterName(page);
  const p1 = part(page, 1);

  await submit(p1, '1.1', {
    'Which way will the liquid flow when the slabs touch, and why?': 'From n to p.',
    'What will happen to the n-side bands, compared with the p side?': 'They move down.',
  });

  // Join: the timeline starts at τ = 0, an early moment.
  await joinButton(p1).click();
  await choose(p1, /^A large net flow from n to p, and only a small hill/);
  await submit(p1, '1.2');

  // Scrub to the end of the timeline.
  await p1.getByRole('slider', { name: /Time since joining τ/ }).focus();
  await page.keyboard.press('End');
  await choose(p1, /^The two water tables are level/);
  await submit(p1, '1.3');

  await submit(p1, '1.4', { 'Why does the liquid stop spilling, even though the n side still holds more of it?': 'The exposed ions build a hill.' });

  const dialog = page.getByRole('dialog', { name: /Activity complete/ });
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Close' }).click();
  const download = page.getByRole('button', { name: /Download Report$/ }).first();
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'pn-junction', course: 'PHY/EGR 3120' });
  const join = report.parts.find((p) => p.id === 'join');
  expect(join.tasks.every((t) => t.passed)).toBe(true);
  expect(join.earned).toBe(join.possible);

  const passed = (id) => join.tasks.find((t) => t.id === id).attempts.find((a) => a.passed);
  expect(passed('predict-join').answers).toEqual({ flow: 'From n to p.', bands: 'They move down.' });
  expect(passed('early').state).toMatchObject({ joined: true, tau: 0 });
  expect(passed('late').state).toMatchObject({ joined: true, tau: 1 });
  expect(passed('late').snapshots.map((s) => s.display)).toEqual(['junction', 'row', 'rho', 'field']);
  expect(passed('late').snapshots[0].png).toMatch(/^data:image\/png;base64,.{100,}/);
});
