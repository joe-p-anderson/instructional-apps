import { test, expect } from '@playwright/test';

// The Particle Accelerators Tool's Quadrupole Mode on its Standalone page: the lattice, beam and
// cloud Controls are wired to the readouts and the State. The physics is the engine's
// (tests/unit/accelerators/quadrupole.test.js); this checks the wiring only.

const PAGE = '/tools/accelerators/';
const INDEX = 3; // the Quadrupole Mode's instance on the page

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Quadrupole' }).click();
  return page.locator('[data-mode="quadrupole"]');
}

const state = (page) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), INDEX);

test('switching Single to Pair changes the overall focal readout from none to f²/d', async ({ page }) => {
  const p = await open(page);
  const fTotal = p.getByRole('status', { name: 'f_total' });
  await p.getByRole('button', { name: 'Single' }).click();
  await expect(fTotal).toHaveText('focuses one plane only');
  expect(await state(page)).toMatchObject({ quads: 'single', lattice: 'F', fTotal: null, focalPoint: null, f2: null });

  await p.getByRole('button', { name: 'Pair' }).click();
  await expect(fTotal).toHaveText(/m$/);
  const s = await state(page);
  expect(s).toMatchObject({ quads: 'pair', lattice: 'FD' });
  expect(s.fTotal).toBeCloseTo(s.f ** 2 / s.d, 6);
  expect(s.focalPoint).toBeCloseTo(s.fTotal, 6);
  await expect(p.locator('[data-display="focal-check"]')).toContainText('f_total = f²/d');
});

test('raising K raises f', async ({ page }) => {
  const p = await open(page);
  const f = p.getByRole('status', { name: 'f', exact: true });
  const before = await state(page);
  const shown = await f.textContent();
  await p.getByRole('spinbutton', { name: 'K (MeV)' }).fill('500');
  await p.getByRole('spinbutton', { name: 'K (MeV)' }).press('Enter');
  const after = await state(page);
  expect(after.K).toBe(500e6);
  expect(after.f).toBeGreaterThan(before.f);
  await expect(f).not.toHaveText(shown);
});

test('switching p to e⁻ flips the Quad 1 F | D selection and keeps the magnet', async ({ page }) => {
  const p = await open(page);
  const F = p.getByRole('button', { name: 'F (focus x)' });
  const D = p.getByRole('button', { name: 'D (focus y)' });
  await expect(F).toHaveAttribute('aria-pressed', 'true');
  expect(await state(page)).toMatchObject({ quad1: 'F', lattice: 'FD', quad1Polarity: 1 });

  await p.getByRole('combobox', { name: 'Particle' }).selectOption('electron');
  await expect(D).toHaveAttribute('aria-pressed', 'true');
  await expect(F).toHaveAttribute('aria-pressed', 'false');
  expect(await state(page)).toMatchObject({ particle: 'electron', quad1: 'D', lattice: 'DF', quad1Polarity: 1 });
});

test('Step and Back move the cloud between stops, and Run to end takes it to the end of the view', async ({ page }) => {
  const p = await open(page);
  expect((await state(page)).z).toBe(0);
  await p.getByRole('button', { name: 'Step' }).click();
  expect((await state(page)).z).toBeCloseTo(0.5, 9); // quad 1
  await expect(p.getByRole('listitem').filter({ hasText: 'Quad 1' })).toHaveAttribute('aria-current', 'true');
  await p.getByRole('button', { name: 'Step' }).click();
  await p.getByRole('button', { name: 'Back' }).click();
  expect((await state(page)).z).toBeCloseTo(0.5, 9);
  await p.getByRole('button', { name: 'Run to end' }).click();
  const s = await state(page);
  expect(s.z).toBeCloseTo(s.zEnd, 9);
  await p.getByRole('button', { name: 'Reset', exact: true }).click();
  expect((await state(page)).z).toBe(0);
});
