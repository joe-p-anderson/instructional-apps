import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';

// The Activity "Gaussian Statistics: Why σ, Why Gaussian" on the gaussian-stats Tool.

const PAGE = '/tools/gaussian-stats/activities/why-sigma-why-gaussian.html';
const PART_IDS = { 1: 'convolution', 2: 'clt' };

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.activityHost);
}

async function enterName(page, name = 'Ada Lovelace') {
  await page.getByRole('textbox', { name: 'Your name' }).fill(name);
  await page.getByRole('button', { name: 'Start' }).click();
}

const part = (page, n) => page.getByRole('tabpanel', { name: new RegExp(`Part ${n}`) });
const state = (page, n) => page.evaluate((id) => window.activityHost.instances[id].state.snapshot(), PART_IDS[n]);

async function submit(scope, task, answers = {}) {
  for (const [prompt, value] of Object.entries(answers)) {
    await scope.getByRole('textbox', { name: prompt, exact: true }).fill(value);
  }
  await scope.getByRole('button', { name: `Submit Task ${task}` }).click();
  await expect(scope.getByRole('region', { name: `Task ${task}` })).toHaveAttribute('data-status', 'passed');
}

const choose = (scope, name) => scope.getByRole('radio', { name, exact: typeof name === 'string' }).check();
const draw10000 = (scope) => scope.getByRole('button', { name: 'Draw 10 000' }).click();
const triangleToggle = (scope) => scope.getByRole('checkbox', { name: 'Show σ triangle', exact: true });

/** Task 1.1: the dice counts, with 10 000 sums drawn. */
async function diceCount(p1) {
  await draw10000(p1);
  await submit(p1, '1.1', { 'Ways to make 7 (of 36)': '6', 'P(7), as a decimal': '0.167', 'Ways to make 10 (of 36)': '3' });
}

/** Task 1.2: Flip and slide, z dragged by keyboard to the middle of its range (z = 0, the peak). */
async function flipSlide(page, p1) {
  await p1.getByRole('combobox', { name: 'Picture', exact: true }).selectOption('slide');
  const z = p1.getByRole('slider', { name: 'z', exact: true });
  await z.focus();
  await z.press('Home');
  for (let i = 0; i < 5; i += 1) await z.press('Shift+ArrowRight');
  const { hz } = await state(page, 1);
  await choose(p1, 'The area under the product f(x)·g(z − x)');
  await submit(p1, '1.2', { 'h(z) at its largest (ms⁻¹)': hz.toPrecision(3) });
}

/** Task 1.3: the start and stop delays, 10 000 sums, the sampled σ read off. */
async function quadrature(page, p1) {
  await p1.getByRole('combobox', { name: 'Shape of X', exact: true }).selectOption('startDelay');
  await p1.getByRole('combobox', { name: 'Shape of Y', exact: true }).selectOption('stopDelay');
  await draw10000(p1);
  const { sigmaSampled } = await state(page, 1);
  await choose(p1, '√(σ_X² + σ_Y²)');
  await submit(p1, '1.3', { 'σ of X + Y from your samples (ms)': sigmaSampled.toFixed(1) });
}

async function setN(scope, n) {
  const box = scope.getByRole('spinbutton', { name: 'n', exact: true });
  await box.fill(String(n));
  await box.press('Enter');
}

test('the page title and header read the Activity title', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Gaussian Statistics: Why σ, Why Gaussian');
  await expect(page.getByRole('heading', { name: 'Gaussian Statistics: Why σ, Why Gaussian', level: 1 })).toBeVisible();
});

test('the Name gate blocks Part 1 until a name is entered', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('textbox', { name: 'Your name' })).toBeVisible();
  await expect(page.getByRole('tab', { name: /Part 1/ })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeHidden();

  await enterName(page);
  await expect(page.getByRole('tab', { name: /Part 1/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /Part 2/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit Task 1.1' })).toBeVisible();
});

test('the Picture is locked on the Dice grid in Task 1.1, and the dice counts Submit', async ({ page }) => {
  await open(page);
  await enterName(page);
  const p1 = part(page, 1);
  const picture = p1.getByRole('combobox', { name: 'Picture', exact: true });
  await expect(picture).toBeDisabled();
  await expect(p1.locator('[data-picture="dice"]')).toBeVisible();
  await expect(p1.getByRole('region', { name: 'Task 1.1' })).not.toHaveAttribute('data-status', 'passed');

  // Too few sums: the Task doesn't pass.
  await p1.getByRole('textbox', { name: 'Ways to make 7 (of 36)', exact: true }).fill('6');
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(p1.getByRole('region', { name: 'Task 1.1' })).not.toHaveAttribute('data-status', 'passed');

  await diceCount(p1);
  expect((await state(page, 1)).picture).toBe('dice');
  // Task 1.2 opens the Picture.
  await expect(picture).toBeEnabled();
});

test('the σ triangle appears only after the quadrature Task', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await enterName(page);
  const p1 = part(page, 1);
  await expect(triangleToggle(p1)).toBeHidden();
  await diceCount(p1);
  await expect(triangleToggle(p1)).toBeHidden();
  await flipSlide(page, p1);
  await expect(p1.getByRole('combobox', { name: 'Picture', exact: true })).toBeDisabled();
  await expect(triangleToggle(p1)).toBeHidden();
  await quadrature(page, p1);

  await expect(triangleToggle(p1)).toBeVisible();
  await expect(triangleToggle(p1)).not.toBeChecked();
  await triangleToggle(p1).check();
  await expect(p1.locator('[data-display="triangle"]')).toBeVisible();
});

test('Part 2 hides the √n rule and z until the Task after the width of the mean', async ({ page }) => {
  await open(page);
  await enterName(page);
  await page.getByRole('tab', { name: /Part 2/ }).click();
  const p2 = part(page, 2);
  await expect(p2.getByRole('radio', { name: 'Mean', exact: true })).toBeVisible();
  await expect(p2.getByRole('radio', { name: 'z', exact: true })).toHaveCount(0);
  await expect(p2.getByRole('checkbox', { name: 'Show √n rule', exact: true })).toBeHidden();
  await expect(p2.locator('[data-mode="clt"]')).not.toContainText(/√n/, { useInnerText: true });
  await expect(p2.getByRole('combobox', { name: 'Parent', exact: true })).toBeDisabled();
});

test('a full Run of Parts 1 and 2 downloads a Report with the answers and the histogram snapshots', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await enterName(page);

  const p1 = part(page, 1);
  await diceCount(p1);
  await flipSlide(page, p1);
  await quadrature(page, p1);
  await triangleToggle(p1).check();
  await p1.getByRole('textbox', { name: /^Why σ\?/ }).fill('Variances add under convolution, whatever the shapes.');
  await submit(p1, '1.4');

  await page.getByRole('tab', { name: /Part 2/ }).click();
  const p2 = part(page, 2);
  await setN(p2, 5);
  await draw10000(p2);
  await choose(p2, 'A triangle');
  await submit(p2, '2.1');

  await p2.getByRole('combobox', { name: 'Parent', exact: true }).selectOption('startDelay');
  await setN(p2, 12);
  await draw10000(p2);
  await choose(p2, 'More slowly: the skew needs a larger n to fade');
  await submit(p2, '2.2');

  await expect(p2.getByRole('combobox', { name: 'Parent', exact: true })).toBeDisabled();
  await choose(p2, 'Mean');
  const widths = {};
  for (const n of [4, 16]) {
    await setN(p2, n);
    await draw10000(p2);
    widths[n] = (await state(page, 2)).sigmaSampled.toFixed(2);
  }
  await choose(p2, 'Half as wide');
  await submit(p2, '2.3', { 'σ of the mean of 4 delays (ms)': widths[4], 'σ of the mean of 16 delays (ms)': widths[16] });

  await p2.getByRole('checkbox', { name: 'Show √n rule', exact: true }).check();
  await choose(p2, 'z');
  await setN(p2, 30);
  await draw10000(p2);
  const { sigmaSampled } = await state(page, 2);
  await choose(p2, 'Both land on the same standard Gaussian, N(0, 1)');
  await submit(p2, '2.4', { 'Sampled σ of z, for the parent shown': sigmaSampled.toFixed(3) });
  await p2.getByRole('textbox', { name: /^Why Gaussian\?/ }).fill('Repeated convolution leaves only μ and σ.');
  await submit(p2, '2.5');

  const dialog = page.getByRole('dialog', { name: /Activity complete/ });
  const download = (await dialog.isVisible())
    ? dialog.getByRole('button', { name: 'Download Report' })
    : page.getByRole('button', { name: /Download Report$/ }).first();
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'why-sigma-why-gaussian', course: 'PHY 4120' });
  const [r1, r2] = report.parts;
  expect([r1.id, r2.id]).toEqual(['convolution', 'clt']);
  expect([...r1.tasks, ...r2.tasks].every((t) => t.passed)).toBe(true);

  const passed = (r, id) => r.tasks.find((t) => t.id === id).attempts.find((a) => a.passed);
  const png = expect.stringMatching(/^data:image\/png;base64,.{100,}/);
  expect(passed(r1, 'quadrature').snapshots).toEqual([{ display: 'picture', png }, { display: 'sum', png }]);
  expect(passed(r1, 'quadrature').state).toMatchObject({ picture: 'slide', shapeX: 'startDelay', shapeY: 'stopDelay', n: 10000 });
  expect(passed(r2, 'mean-width').snapshots.map((s) => s.display)).toEqual(['parent', 'histogram', 'width']);
  expect(passed(r2, 'mean-width').answers).toMatchObject({ width4: widths[4], width16: widths[16], fall: 'half' });
  expect(passed(r1, 'why-sigma').answers.whySigma).toBe('Variances add under convolution, whatever the shapes.');
  expect(passed(r2, 'why-gaussian').answers.whyGaussian).toBe('Repeated convolution leaves only μ and σ.');
});
