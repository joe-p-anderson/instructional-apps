import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';

// The Activity "Interferometry pre-lab" on the aether Tool (Interference Mode).

const PAGE = '/tools/aether/activities/interferometry-prelab.html';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.activityHost);
}

async function enterName(page, name = 'Ada Lovelace') {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('button', { name: 'Start' }).click();
}

const part = (page) => page.getByRole('tabpanel', { name: /Part 1/ });

test('the Name gate blocks the Part until a name is entered', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Interferometry pre-lab');
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeHidden();

  await enterName(page);
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeVisible();
});

test('λ is hidden and white light is absent; Submitting the fringe-count Task passes, and the Report downloads', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p1 = part(page);
  await expect(p1.getByRole('slider', { name: 'Mirror displacement Δd (µm)', exact: true })).toBeEnabled();
  await expect(p1.getByRole('slider', { name: 'Wavelength λ (nm)', exact: true })).toBeHidden();
  await expect(p1.getByRole('slider', { name: 'Time difference Δt (fs)', exact: true })).toBeDisabled();
  await expect(p1.getByRole('checkbox', { name: 'White light' })).toHaveCount(0);

  const region = p1.getByRole('region', { name: 'Task 1.1' });
  await region.getByRole('textbox', { name: /λ \(nm\)/ }).fill('544');
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(region).toHaveAttribute('data-status', 'passed');

  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: /Download Report$/ }).first().click(),
  ]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'interferometry-prelab', course: 'PHY 2300' });
  const attempt = report.parts[0].tasks.find((t) => t.id === 'count-fringes').attempts.find((a) => a.passed);
  expect(attempt.answers.lambda).toBe('544');
  expect(attempt.state).toMatchObject({ mode: 'interference', lambda: 543.5, dd: 0 });
});
