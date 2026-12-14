import { test, expect } from '@playwright/test';

const ACTIVITY = '/tools/oscilloscope/activities/phase-period-amplitude.html';
const VIEWER = '/framework/v1/report-viewer/index.html';

async function downloadReport(page) {
  await page.goto(ACTIVITY);
  await page.waitForFunction(() => window.activityHost);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
  const p1 = page.getByRole('tabpanel', { name: /Part 1/ });
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click(); // a miss
  const box = p1.getByRole('spinbutton', { name: 'Δt (s)', exact: true });
  await box.fill('0.5');
  await box.press('Enter');
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click(); // a pass
  await expect(p1.getByRole('region', { name: 'Task 1.1' })).toHaveAttribute('data-status', 'passed');
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download Report' }).click(),
  ]);
  return file.path();
}

test('a Report downloaded from the oscilloscope Activity opens in the student view', async ({ page }) => {
  const reportPath = await downloadReport(page);

  const requests = [];
  page.on('request', (r) => requests.push(r));
  await page.goto(VIEWER);
  requests.length = 0;
  await page.getByLabel('Open a Report').setInputFiles(reportPath);

  const view = page.getByRole('article', { name: 'Report' });
  await expect(view).toContainText('Sinusoidal Signals');
  await expect(view).toContainText('PHY/EGR 3120');
  await expect(view).toContainText('Ada Lovelace');
  await expect(view.getByRole('heading', { name: 'Part 1: Phase Shift' })).toBeVisible();
  await expect(view.getByRole('heading', { name: 'Part 2: Period and Amplitude' })).toBeVisible();

  const task = view.getByRole('region', { name: /Task 1\.1/ });
  await expect(task).toHaveAttribute('data-status', 'passed');
  await expect(task.getByRole('listitem').filter({ hasText: 'Attempt' })).toHaveCount(2);
  await expect(task).toContainText('Attempt 1');
  await expect(task).toContainText(/need/); // miss feedback on Attempt 1
  await expect(task.getByRole('img')).toHaveCount(1); // snapshot on the passing Attempt only
  await expect(task.getByRole('img')).toHaveAttribute('src', /^data:image\/png;base64,/);
  await expect(view.getByText(/points/i).first()).toBeVisible();

  // Nothing about the Report leaves the browser.
  expect(requests.filter((r) => r.method() !== 'GET')).toEqual([]);
});

test('Print / Save as PDF opens the browser print dialog', async ({ page }) => {
  const reportPath = await downloadReport(page);
  await page.goto(VIEWER);
  await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed += 1; }; });
  await page.getByLabel('Open a Report').setInputFiles(reportPath);
  await page.getByRole('button', { name: 'Print / Save as PDF' }).click();
  expect(await page.evaluate(() => window.printed)).toBe(1);
});

test('a file that is not a Report shows a readable error', async ({ page }) => {
  await page.goto(VIEWER);
  await page.getByLabel('Open a Report').setInputFiles({
    name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('{"hello": 1}'),
  });
  await expect(page.getByRole('alert')).toContainText(/not a Report/i);
});

test('the student view shows the expected value beside a numeric answer, and an older Report shows none', async ({ page }) => {
  const { expressionReport, legacyQuizReport } = await import('../unit/report-viewer/fixtures.js');
  const open = async (report) => page.getByLabel('Open a Report').setInputFiles({
    name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(report)),
  });
  await page.goto(VIEWER);
  await open(await expressionReport());
  const task = page.getByRole('article', { name: 'Report' }).getByRole('region', { name: /Task 1\.1/ });
  const attempts = task.getByRole('listitem').filter({ hasText: 'Attempt' });
  await expect(attempts.nth(0)).toContainText('I3 (expected 4)') // the ': ' is CSS;
  await expect(attempts.nth(1)).toContainText('I2.5 (expected 2.5)');

  await page.goto(VIEWER);
  await open(await legacyQuizReport());
  const quiz = page.getByRole('article', { name: 'Report' });
  await expect(quiz).toContainText('Grace Hopper');
  await expect(quiz).not.toContainText('expected');
});

test('a Part with a Log shows a labelled table, and an Attempt with a Log copy expands to its own', async ({ page }) => {
  const { logReport, sampleReport } = await import('../unit/report-viewer/fixtures.js');
  const open = async (report) => page.getByLabel('Open a Report').setInputFiles({
    name: 'r.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(report)),
  });
  await page.goto(VIEWER);
  await open(await logReport());
  const view = page.getByRole('article', { name: 'Report' });
  const log = view.getByRole('table', { name: 'Log: Part 1: Count' });
  await expect(log.getByRole('columnheader')).toHaveText(['Beam time (s)', 'Counts', 'Rate high']);
  await expect(log.getByRole('row')).toHaveCount(4); // header + 3 entries
  await expect(log.getByRole('row').nth(1)).toHaveText(['10', '3, 4.568', 'false'].join(''));
  await expect(view.getByRole('table', { name: /^Log: Part 2/ })).toHaveCount(0);

  const task = view.getByRole('region', { name: 'Task 1.1' });
  const atSubmit = task.getByText('Log at Submit: 2 entries');
  await expect(task.getByText('Log at Submit: 1 entry', { exact: true })).toBeVisible();
  await expect(atSubmit).toBeVisible();
  const copy = task.getByRole('table', { name: 'Log at Submit, Attempt 2' });
  await expect(copy).toBeHidden();
  await atSubmit.click();
  await expect(copy.getByRole('row')).toHaveCount(3);
  await expect(view.getByRole('region', { name: 'Task 1.2' })).not.toContainText('Log at Submit');

  // Printed, every Log at Submit shows its table, opened or not.
  await page.emulateMedia({ media: 'print' });
  await expect(task.getByRole('table', { name: 'Log at Submit, Attempt 1' })).toBeVisible();
  await page.emulateMedia({ media: 'screen' });

  await page.goto(VIEWER);
  await open(await sampleReport());
  await expect(page.getByRole('article', { name: 'Report' })).toContainText('Ada Lovelace');
  await expect(page.getByRole('table')).toHaveCount(0);
  await expect(page.getByRole('article', { name: 'Report' })).not.toContainText('Log at Submit');
});
