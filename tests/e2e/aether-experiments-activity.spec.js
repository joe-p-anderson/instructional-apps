import { test, expect } from '@playwright/test';

// The Activity "Aether experiments" on the aether Tool: the prediction Task locks the readings
// until it passes. Drawing, physics values and the Moving medium panels are covered elsewhere.

const PAGE = '/tools/aether/activities/aether-experiments.html';
const MODELS = ['Stationary aether, no drag (strawman)', 'Total drag by all matter (strawman)',
  'Fresnel partial drag', 'Lorentz (contraction + Fresnel drag) / Einstein'];

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.activityHost);
  await expect(page).toHaveTitle('Aether experiments');
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
}

async function openPart(page, name) {
  await page.getByRole('tab', { name }).click();
  return page.getByRole('tabpanel', { name });
}

test('Fizeau: the readings are locked until the predictions pass, which reveals the Model lines and unlocks Record', async ({ page }) => {
  await open(page);
  const part = await openPart(page, /Part 2: Fizeau/);
  const reverse = part.getByRole('button', { name: 'Reverse flow' });
  const record = part.getByRole('button', { name: 'Record' });
  const drum = part.getByRole('slider', { name: /Micrometer/ });
  await expect(reverse).toBeDisabled();
  await expect(record).toBeDisabled();
  await expect(part.getByRole('button', { name: 'Copy CSV' })).toBeDisabled();
  await expect(drum).toHaveAttribute('aria-disabled', 'true');
  for (const label of MODELS) await expect(part.getByRole('checkbox', { name: `${label} line` })).toBeHidden();

  const f = ['0', '1', '0.437', '0.437'];
  for (const [i, label] of MODELS.entries()) await part.getByRole('textbox', { name: `Your f, ${label}` }).fill(f[i]);
  await part.getByRole('button', { name: 'Submit Task 2.1' }).click();
  await expect(part.getByRole('region', { name: 'Task 2.1' })).toHaveAttribute('data-status', 'passed');

  for (const label of MODELS) await expect(part.getByRole('checkbox', { name: `${label} line` })).toBeVisible();
  await expect(drum).not.toHaveAttribute('aria-disabled', 'true');
  await expect(reverse).toBeEnabled();
  await reverse.click();
  await expect(record).toBeEnabled(); // once the fringes have settled after the reversal
});

test('Michelson–Morley: Submitting the correct predictions reveals the Model curves and unlocks Record', async ({ page }) => {
  await open(page);
  const part = await openPart(page, /Part 3: Michelson–Morley/);
  const record = part.getByRole('button', { name: 'Record' });
  await expect(record).toBeDisabled();
  await expect(part.getByRole('button', { name: 'Next mark' })).toBeDisabled();

  const k = ['1', '0', '1', '0'];
  for (const [i, label] of MODELS.entries()) await part.getByRole('textbox', { name: `Your M–M shift, ${label}` }).fill(k[i]);
  await part.getByRole('button', { name: 'Submit Task 3.1' }).click();
  await expect(part.getByRole('region', { name: 'Task 3.1' })).toHaveAttribute('data-status', 'passed');

  for (const label of MODELS) await expect(part.getByRole('checkbox', { name: `${label} curve` })).toBeVisible();
  await expect(record).toBeEnabled();
});

test('the Fizeau and Michelson–Morley Parts leave out the Standalone apparatus and noise sliders', async ({ page }) => {
  await open(page);
  const extras = /^(Tube length L|Arm length L|Wavelength λ|Refractive index n|Reading noise σ)/;
  for (const name of [/Part 2: Fizeau/, /Part 3: Michelson–Morley/]) {
    const part = await openPart(page, name);
    await expect(part.getByRole('slider', { name: /Micrometer/ })).toBeVisible(); // the Part has rendered
    await expect(part.getByRole('slider', { name: extras })).toHaveCount(0);
    await expect(part.getByRole('spinbutton', { name: extras })).toHaveCount(0);
  }
});
