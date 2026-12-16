import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { readReport } from '../../framework/v1/report.js';

// The Activity "Gaussian Statistics: Why σ, Why Gaussian" on the gaussian-stats Tool.

const PAGE = '/tools/gaussian-stats/activities/why-sigma-why-gaussian.html';
const PART_IDS = { 1: 'convolution', 2: 'clt', 3: 'tests' };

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

// Part 3 (Tests): the experiment's seeds are set so the page's numbers are fixed (the leak check
// looks for "1.5" among them, and the Repeat fraction is then a known one). The State numbers are
// the student's own readouts.
const OFFSET_LEAK = /offset|longer|shorter|systematic|true length|mis-?measur|hidden|\bcm\b|1\.5|0\.015|1\.015|wrong length/i;

async function expectNoOffset(page) {
  const p3 = part(page, 3);
  expect(await p3.innerText()).not.toMatch(OFFSET_LEAK);
  expect(await p3.ariaSnapshot()).not.toMatch(OFFSET_LEAK);
  const attrs = await p3.evaluate((el) => [...el.querySelectorAll('*')]
    .filter((e) => e.getClientRects().length)
    .flatMap((e) => ['aria-label', 'title', 'aria-valuetext', 'placeholder'].map((a) => e.getAttribute(a)).filter(Boolean)));
  for (const a of attrs) expect(a).not.toMatch(OFFSET_LEAK);
  for (const t of await p3.locator('svg text, svg title').allTextContents()) expect(t).not.toMatch(OFFSET_LEAK);
  // σ known throughout: with the σ-source selector hidden, nothing speaks of an estimated σ.
  expect(await p3.locator('[data-mode="tests"]').innerText()).not.toMatch(/estimated|Student|d\.o\.f\./);
}

/** Part 3 from start to finish, checking the page for the offset after each Task. */
async function workPart3(page) {
  await page.getByRole('tab', { name: /Part 3/ }).click();
  const p3 = part(page, 3);
  await page.evaluate(() => window.activityHost.instances.tests.restore({ seed: 42, repeatSeed: 4242 }));
  await expect(p3.getByRole('combobox', { name: 'Test type', exact: true })).toBeDisabled();
  await expect(p3.getByRole('slider', { name: /offset/i })).toBeHidden();
  await expect(p3.getByRole('combobox', { name: 'σ from', exact: true })).toBeHidden();
  await expectNoOffset(page);

  const one = await state(page, 3);
  expect(one).toMatchObject({ testType: 'one-sample', sigmaSource: 'known', nA: 5, cut: 2, seed: 42 });
  await submit(p3, '3.1', {
    'By how many σ does your g disagree with 9.80 m/s²?': Math.abs(one.z).toPrecision(2),
    'Decision at your Cut: 1 to reject H₀ (g = 9.80 m/s²), 0 not to': String(one.reject),
  });

  await p3.getByRole('button', { name: 'Repeat ×1000' }).click();
  await expect.poll(async () => (await state(page, 3)).repeats).toBe(1000);
  const { rejectionFraction } = await state(page, 3);
  await expectNoOffset(page);
  await choose(p3, 'The fraction of honest experiments (H₀ true) that the Cut rejects');
  // Keyed on the student's own repeats: 10 repeats off their count does not pass.
  await p3.getByRole('textbox', { name: 'Fraction of the 1000 repeats rejected at 2σ, as a decimal', exact: true })
    .fill((rejectionFraction + 0.01).toFixed(3));
  await p3.getByRole('button', { name: 'Submit Task 3.2' }).click();
  await expect(p3.getByRole('region', { name: 'Task 3.2' })).not.toHaveAttribute('data-status', 'passed');
  await submit(p3, '3.2', { 'Fraction of the 1000 repeats rejected at 2σ, as a decimal': rejectionFraction.toFixed(3) });

  await expect(p3.getByRole('combobox', { name: 'Cut', exact: true })).toBeDisabled();
  await p3.getByRole('combobox', { name: 'Test type', exact: true }).selectOption('two-sample');
  const two = await state(page, 3);
  expect(two).toMatchObject({ testType: 'two-sample', nA: 5, nB: 5, offset: 1.5 });
  expect(two.reject).toBe(1); // the groups disagree, though nothing on the page says why
  await expect(p3.getByRole('slider', { name: /offset/i })).toBeHidden();
  await expectNoOffset(page);
  await choose(p3, /^g_A and g_B have independent errors/);
  await submit(p3, '3.3', {
    'σ of g_A − g_B (m/s²)': Math.hypot(two.sigmaA, two.sigmaB).toPrecision(2),
    'By how many σ do the two groups disagree?': Math.abs(two.z).toPrecision(2),
    'Decision at 2σ: 1 to reject H₀ (g_A = g_B), 0 not to': String(two.reject),
  });

  await p3.getByRole('textbox', { name: /What does 2\.7σ mean\?/ }).fill('Honest experiments disagree that much less than 1% of the time.');
  await submit(p3, '3.4');
  await expectNoOffset(page);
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

test('Part 3 can be worked from start to finish, and the page never mentions group B\'s offset', async ({ page }) => {
  test.setTimeout(60_000);
  await open(page);
  await enterName(page);
  await workPart3(page);
  for (const task of ['3.1', '3.2', '3.3', '3.4']) {
    await expect(part(page, 3).getByRole('region', { name: `Task ${task}` })).toHaveAttribute('data-status', 'passed');
  }
});

test('a full Run of the three Parts downloads a Report with the answers and the histogram snapshots', async ({ page }) => {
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
  for (const [n, task, prompt] of [[4, '2.3', 'σ of the mean of 4 delays (ms)'], [16, '2.4', 'σ of the mean of 16 delays (ms)']]) {
    await setN(p2, n);
    await draw10000(p2);
    widths[n] = (await state(page, 2)).sigmaSampled.toPrecision(3);
    if (n === 16) await choose(p2, 'Half as wide');
    await submit(p2, task, { [prompt]: widths[n] });
  }

  await p2.getByRole('checkbox', { name: 'Show √n rule', exact: true }).check();
  await choose(p2, 'z');
  await setN(p2, 30);
  await draw10000(p2);
  const { sigmaSampled } = await state(page, 2);
  await choose(p2, 'Both land on the same standard Gaussian, N(0, 1)');
  await submit(p2, '2.5', { 'Sampled σ of z, for the parent shown': sigmaSampled.toPrecision(3) });
  await p2.getByRole('textbox', { name: /^Why Gaussian\?/ }).fill('Repeated convolution leaves only μ and σ.');
  await submit(p2, '2.6');

  await workPart3(page);

  const dialog = page.getByRole('dialog', { name: /Activity complete/ });
  const download = (await dialog.isVisible())
    ? dialog.getByRole('button', { name: 'Download Report' })
    : page.getByRole('button', { name: /Download Report$/ }).first();
  const [file] = await Promise.all([page.waitForEvent('download'), download.click()]);
  const { report, checksumOk } = readReport(await readFile(await file.path(), 'utf8'));
  expect(checksumOk).toBe(true);
  expect(report.activity).toMatchObject({ id: 'why-sigma-why-gaussian', course: 'PHY 4120' });
  const [r1, r2, r3] = report.parts;
  expect(report.parts.map((r) => r.id)).toEqual(['convolution', 'clt', 'tests']);
  expect([...r1.tasks, ...r2.tasks, ...r3.tasks].every((t) => t.passed)).toBe(true);

  const passed = (r, id) => r.tasks.find((t) => t.id === id).attempts.find((a) => a.passed);
  const png = expect.stringMatching(/^data:image\/png;base64,.{100,}/);
  expect(passed(r1, 'quadrature').snapshots).toEqual([{ display: 'picture', png }, { display: 'sum', png }]);
  expect(passed(r1, 'quadrature').state).toMatchObject({ picture: 'slide', shapeX: 'startDelay', shapeY: 'stopDelay', n: 10000 });
  expect(passed(r2, 'mean-width-16').snapshots.map((s) => s.display)).toEqual(['parent', 'histogram', 'width']);
  expect(passed(r2, 'mean-width-4').answers).toMatchObject({ width4: widths[4] });
  expect(passed(r2, 'mean-width-16').answers).toMatchObject({ width16: widths[16], fall: 'half' });
  expect(passed(r1, 'why-sigma').answers.whySigma).toBe('Variances add under convolution, whatever the shapes.');
  expect(passed(r2, 'why-gaussian').answers.whyGaussian).toBe('Repeated convolution leaves only μ and σ.');
  expect(passed(r3, 'two-sample').snapshots.map((s) => s.display)).toEqual(['timings', 'g', 'gaussian', 'repeats']);
  expect(passed(r3, 'two-sample').state).toMatchObject({ testType: 'two-sample', reject: 1 });
  expect(passed(r3, 'what-sigma-means').answers.whatSigma).toBe('Honest experiments disagree that much less than 1% of the time.');
});
