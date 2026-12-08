import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';

// The Activity "Diodes and the Load Line" on the diodes Tool.

const PAGE = '/tools/diodes/activities/diodes-load-line.html';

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
    await region.getByRole('textbox', { name: prompt, exact: true }).fill(value);
  }
  await scope.getByRole('button', { name: `Submit Task ${task}` }).click();
  await expect(region).toHaveAttribute('data-status', 'passed');
}

async function openPart3(page) {
  await open(page);
  await enterName(page);
  await page.getByRole('tab', { name: /Part 3/ }).click();
  return part(page, 3);
}

test('the page title and header read "Diodes and the Load Line"', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Diodes and the Load Line');
  await expect(page.getByRole('heading', { name: 'Diodes and the Load Line', level: 1 })).toBeVisible();
});

test('the Name gate blocks Part 1 until a name is entered; Part 1 shows the diode alone', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Part 1/ })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeHidden();

  await enterName(page);
  await expect(page.getByRole('tab', { name: /Part 1/ })).toHaveAttribute('aria-selected', 'true');
  const p1 = part(page, 1);
  await expect(p1.getByRole('button', { name: 'Submit Task 1.1' })).toBeVisible();
  await expect(p1.getByRole('combobox', { name: 'Diode model' })).toBeEnabled();
  await expect(p1.getByRole('slider', { name: 'Vin (V)', exact: true })).toBeHidden();
});

test('the reading Task hides the operating point, judges the reading, and Submit reveals the point', async ({ page }) => {
  const p3 = await openPart3(page);
  const current = p3.getByRole('status', { name: 'Id', exact: true });
  await expect(current).toBeHidden();
  await expect(p3.getByRole('slider', { name: 'Vin (V)', exact: true })).toBeDisabled();
  await expect(p3.getByRole('combobox', { name: 'Diode model' })).toBeDisabled();

  // The intercepts (12.5 mA, 2.5 V) are a miss, and the point stays hidden.
  const region = taskRegion(p3, '3.1');
  await region.getByRole('textbox', { name: 'Id (mA)', exact: true }).fill('12.5');
  await region.getByRole('textbox', { name: 'Vd (V)', exact: true }).fill('2.5');
  await p3.getByRole('button', { name: 'Submit Task 3.1' }).click();
  await expect(region).not.toHaveAttribute('data-status', 'passed');
  await expect(current).toBeHidden();

  await submit(p3, '3.1', { 'Id (mA)': '9', 'Vd (V)': '0.7' });
  await expect(current).toBeVisible();
  await expect(current).toHaveText(/^8\.9\d mA$/);
  await expect(p3.getByRole('slider', { name: 'Vin (V)', exact: true })).toBeEnabled();
});

test('a Run through Part 1 and the reading downloads a Report with the judged reading and Display snapshots', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await enterName(page);
  const p1 = part(page, 1);
  await p1.getByRole('radio', { name: /^No current at all until/ }).check();
  await p1.getByRole('combobox', { name: 'Diode model' }).selectOption('shockley');
  await submit(p1, '1.1');
  await expect(p1.getByRole('combobox', { name: 'Diode model' })).toBeDisabled();
  await p1.getByRole('textbox', { name: /temperature T moves the knee/ }).fill('Warmer: V_T grows, so the knee moves right.');
  await submit(p1, '1.2');
  await submit(p1, '1.3');
  await submit(p1, '1.4');

  await page.getByRole('tab', { name: /Part 3/ }).click();
  await submit(part(page, 3), '3.1', { 'Id (mA)': '9.2', 'Vd (V)': '0.72' });

  const download = page.getByRole('button', { name: /Download Report$/ }).first();
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'diodes-load-line', course: 'PHY/EGR 3120' });

  const diode = report.parts.find((p) => p.id === 'diode');
  expect(diode.tasks.every((t) => t.passed)).toBe(true);
  const passedIn = (p, id) => p.tasks.find((t) => t.id === id).attempts.find((a) => a.passed);
  expect(passedIn(diode, 'models').state).toMatchObject({ model: 'shockley' });
  expect(passedIn(diode, 'temperature').answers.temperature).toBe('Warmer: V_T grows, so the knee moves right.');

  const reading = passedIn(report.parts.find((p) => p.id === 'reading'), 'read-point');
  expect(reading.state).toMatchObject({ V_in: 2.5, R: 200, model: 'shockley' });
  expect(reading.state.I_d_mA).toBeCloseTo(8.96, 1);
  expect(reading.snapshots).toEqual([
    { display: 'circuit', png: expect.stringMatching(/^data:image\/png;base64,.{100,}/) },
    { display: 'iv', png: expect.stringMatching(/^data:image\/png;base64,.{100,}/) },
    { display: 'transfer', png: expect.stringMatching(/^data:image\/png;base64,.{100,}/) },
  ]);
});
