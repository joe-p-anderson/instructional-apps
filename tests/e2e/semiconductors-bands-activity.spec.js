import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';

// The Activity "Energy Bands and Doping" on the semiconductors Tool.

const PAGE = '/tools/semiconductors/activities/energy-bands-and-doping.html';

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
const choose = (scope, name) => scope.getByRole('radio', { name }).check();

async function openPart(page, n) {
  await page.getByRole('tab', { name: new RegExp(`Part ${n}`) }).click();
  return part(page, n);
}

// Fill each text answer ([prompt pattern, value] pairs), then Submit and expect a pass.
async function submit(scope, task, texts = []) {
  const region = taskRegion(scope, task);
  for (const [prompt, value] of texts) {
    await region.getByRole('textbox', { name: prompt }).fill(value);
  }
  await scope.getByRole('button', { name: `Submit Task ${task}` }).click();
  await expect(region).toHaveAttribute('data-status', 'passed');
}

async function press(slider, ...keys) {
  await slider.focus();
  for (const key of keys) await slider.press(key);
}

async function downloadReport(page) {
  const dialog = page.getByRole('dialog', { name: /Activity complete/ });
  if (await dialog.isVisible()) await dialog.getByRole('button', { name: 'Close' }).click();
  const button = page.getByRole('button', { name: /Download Report$/ }).first();
  const [file] = await Promise.all([page.waitForEvent('download'), button.click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  return report;
}

const passedAttempt = (report, partId, taskId) =>
  report.parts.find((p) => p.id === partId).tasks.find((t) => t.id === taskId).attempts.find((a) => a.passed);

test('the page title and header read "Energy Bands and Doping"', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Energy Bands and Doping');
  await expect(page.getByRole('heading', { name: 'Energy Bands and Doping', level: 1 })).toBeVisible();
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

test('a full Run of Part 1 steps N to many and squeezes the spacing, and its Tasks pass', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p1 = part(page, 1);
  const atoms = p1.getByRole('slider', { name: 'Number of atoms', exact: true });

  // Too few atoms: the Condition holds the Task back.
  await choose(p1, /^N levels, one for each atom/);
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(taskRegion(p1, '1.1')).not.toHaveAttribute('data-status', 'passed');
  await press(atoms, 'ArrowRight', 'ArrowRight', 'ArrowRight'); // 1 → 8
  await submit(p1, '1.1');

  await press(atoms, 'End'); // many
  await choose(p1, /^A huge number of closely spaced states/);
  await submit(p1, '1.2');

  await press(p1.getByRole('slider', { name: 'Spacing a (Å)', exact: true }), 'Home');
  await choose(p1, /^Each band widens, and the gap between them narrows/);
  await submit(p1, '1.3');
  await submit(p1, '1.4', [[/^Why does bringing the atoms closer/, 'The wells overlap more.']]);
});

test('Part 2\'s prediction gate hides the battery until the prediction is Submitted, then only the metal carries current', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p2 = await openPart(page, 2);
  const tilt = p2.getByRole('slider', { name: 'Applied voltage (V)', exact: true });
  await expect(p2.getByRole('combobox', { name: 'Material', exact: true })).toBeVisible();
  await expect(tilt).toBeHidden();
  await expect(p2.getByRole('slider', { name: 'Temperature T (K)', exact: true })).toBeDisabled();

  await submit(p2, '2.1', [[/^When a voltage is applied, which tank/, 'The partly filled one: it has room to move.']]);
  await expect(tilt).toBeVisible();
  await expect(tilt).toBeEnabled();

  await press(tilt, 'End');
  await expect(p2.getByRole('status', { name: 'Current' })).toContainText('→');
  await choose(p2, /^Its surface ripples/);
  await submit(p2, '2.2');

  await p2.getByRole('combobox', { name: 'Material', exact: true }).selectOption('filled');
  await expect(p2.getByRole('status', { name: 'Current' })).toHaveText(/none/);
  await choose(p2, /^Nothing moves and no current flows/);
  await submit(p2, '2.3');

  const report = await downloadReport(page);
  expect(report.activity).toMatchObject({ id: 'energy-bands-and-doping', course: 'PHY/EGR 3120' });
  expect(passedAttempt(report, 'filling', 'predict-current').answers.prediction)
    .toBe('The partly filled one: it has room to move.');
  expect(passedAttempt(report, 'filling', 'tilt-full').state).toMatchObject({ material: 'filled', T: 0, tiltApplied: true });
  expect(passedAttempt(report, 'filling', 'tilt-metal').snapshots.map((s) => s.display)).toEqual(['bulk', 'row']);
});

test('Part 3 shows the not-a-surface caveat, and the voltage Task brings the battery back', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p3 = await openPart(page, 3);
  const tilt = p3.getByRole('slider', { name: 'Applied voltage (V)', exact: true });
  await expect(tilt).toBeHidden();

  await press(p3.getByRole('slider', { name: 'Gap Eg (eV)', exact: true }), 'Home');
  await choose(p3, /^How big E_g is compared with kT/);
  await submit(p3, '3.1');

  await press(p3.getByRole('slider', { name: 'Temperature T (K)', exact: true }), 'End');
  await choose(p3, /^They deepen together/);
  await submit(p3, '3.2');

  await expect(taskRegion(p3, '3.3')).toContainText('it is not a surface at all');
  await choose(p3, /^In the middle of the gap/);
  await submit(p3, '3.3');

  await expect(tilt).toBeVisible();
  await press(tilt, 'Home');
  await choose(p3, /^The same way/);
  await submit(p3, '3.4', [[/^Why do electrons and holes moving/, 'Opposite charge and opposite motion.']]);
});

test('Part 4\'s prediction gate hides the doping Controls until the predictions are Submitted, and both are recorded', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p4 = await openPart(page, 4);
  const doping = p4.getByRole('combobox', { name: 'Doping', exact: true });
  await expect(doping).toBeHidden();

  await submit(p4, '4.1', [
    [/^Where will the water table/, 'Up, toward the conduction band.'],
    [/^Will the doped slab be electrically charged/, 'Yes, negatively.'],
  ]);
  await expect(doping).toBeVisible();
  await doping.selectOption('n');
  await expect(p4.getByRole('slider', { name: 'Concentration N', exact: true })).toBeVisible();
  await expect(p4.getByRole('status', { name: 'Net charge' })).toHaveText('0');
  await choose(p4, /^Up, toward the upper band/);
  await choose(p4, /^No: each ⊕ donor ion is balanced/);
  await submit(p4, '4.2');

  const report = await downloadReport(page);
  expect(passedAttempt(report, 'doping', 'predict-doping').answers)
    .toEqual({ 'water-table': 'Up, toward the conduction band.', charge: 'Yes, negatively.' });
  expect(passedAttempt(report, 'doping', 'donors').state).toMatchObject({ doping: 'n', netCharge: 0, T: 300 });
});

test('the Water/Textbook toggle and pause are available in every Bulk Part', async ({ page }) => {
  await open(page);
  await enterName(page);
  for (const n of [2, 3, 4]) {
    const p = await openPart(page, n);
    await expect(p.getByRole('radio', { name: 'Textbook' })).toBeEnabled();
    await expect(p.getByRole('button', { name: 'Pause' })).toBeEnabled();
  }
});
