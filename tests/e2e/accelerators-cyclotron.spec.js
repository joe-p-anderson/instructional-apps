import { test, expect } from '@playwright/test';

// The Particle Accelerators Tool's Cyclotron Mode on the Standalone page: wiring only (the physics
// is the engine's, tests/unit/accelerators/cyclotron.test.js).

const PAGE = '/tools/accelerators/';
const INDEX = 1; // Linac, Cyclotron, Synchrotron, Quadrupole

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Cyclotron' }).click();
  return page.locator('[data-mode="cyclotron"]');
}
const state = (page) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), INDEX);

test('Match f_c sets the f_RF slider back to f_c', async ({ page }) => {
  const p = await open(page);
  const range = p.getByRole('slider', { name: 'f_RF detuning (%)' });
  await range.fill('0.5');
  await expect(range).toHaveValue('0.5');
  let s = await state(page);
  expect(s.detuning).toBeCloseTo(0.5, 9);
  expect(s.fRF).toBeCloseTo(s.fc * 1.005, 0);
  await expect(p.getByText('+0.50 % from f_c')).toBeVisible();

  await p.getByRole('button', { name: 'Match f_c' }).click();
  await expect(range).toHaveValue('0');
  s = await state(page);
  expect(s.detuning).toBe(0);
  expect(s.fRF).toBe(s.fc);
});

test('typing into f_RF takes a detuning in % or a frequency', async ({ page }) => {
  const p = await open(page);
  const box = p.getByRole('textbox', { name: 'f_RF' });
  await box.fill('-0.25 %');
  await box.press('Enter');
  expect((await state(page)).detuning).toBeCloseTo(-0.25, 9);
  const { fc } = await state(page);
  await box.fill(`${(fc * 1.001) / 1e6} MHz`);
  await box.press('Enter');
  expect((await state(page)).detuning).toBeCloseTo(0.1, 6);
  await box.fill('9 %');
  await box.press('Enter');
  expect((await state(page)).detuning).toBe(2); // clamped
});

test('Run to end gives an outcome, fills the readouts, and a parameter change sends time back to injection', async ({ page }) => {
  const p = await open(page);
  expect(await state(page)).toMatchObject({ mode: 'cyclotron', outcome: 'running', turns: 0 });
  await p.getByRole('button', { name: 'Run to end' }).click();
  const s = await state(page);
  expect(s.outcome).toBe('extracted');
  expect(s.turns).toBeGreaterThan(10);
  expect(s.Kpeak).toBeGreaterThan(0);
  expect(s.Kpeak_mc2).toBeCloseTo(s.Kpeak / 938.27208816e6, 9);
  expect(s.Kmax).toBeGreaterThan(0);
  expect(s.fOrbit).toBeGreaterThan(0);
  await expect(p.getByRole('status', { name: 'Outcome' })).toHaveText('extracted at R_ext');
  await expect(p.getByRole('status', { name: 'Turn' })).toHaveText(String(s.turns));

  // Detuned, the run stalls.
  await p.getByRole('slider', { name: 'f_RF detuning (%)' }).fill('1');
  expect(await state(page)).toMatchObject({ outcome: 'running', turns: 0 });
  await p.getByRole('button', { name: 'Run to end' }).click();
  await expect(p.getByRole('status', { name: 'Outcome' })).toHaveText('stalled');
});

test('a long locked-phase run (B = 2 T, R_ext = 1 m, V = 0.1 kV) still extracts on Run to end', async ({ page }) => {
  const p = await open(page);
  for (const [name, v] of [['B (T)', '2'], ['R_ext (m)', '1'], ['V (kV)', '0.1']]) {
    const box = p.getByRole('spinbutton', { name });
    await box.fill(v);
    await box.press('Enter');
  }
  await p.getByRole('button', { name: 'Run to end' }).click();
  const s = await state(page);
  expect(s).toMatchObject({ outcome: 'extracted', B: 2, Rext: 1, V: 0.1 });
  expect(Math.abs(s.turns - 957883)).toBeLessThanOrEqual(1);
  await expect(p.getByRole('status', { name: 'Outcome' })).toHaveText('extracted at R_ext');
  await p.getByRole('button', { name: 'Play' }).click(); // replays from injection without error
  await expect(p.getByRole('button', { name: 'Pause' })).toBeVisible();
});

test('the Displays and their tabs', async ({ page }) => {
  const p = await open(page);
  const ids = await page.evaluate((i) => window.toolHost.instances[i].displays.map((d) => d.id), INDEX);
  expect(ids).toEqual(['dees', 'energy', 'gapVoltage', 'phaseAtGap', 'frequency', 'readouts']);
  const shots = await page.evaluate((i) => Promise.all(window.toolHost.instances[i].displays.map((d) => d.snapshot())), INDEX);
  for (const png of shots) expect(png).toMatch(/^data:image\/png;base64,/);
  const tabs = p.getByRole('tab');
  await expect(tabs).toHaveText(['Gap voltage', 'φ at gap', 'Frequency']);
  await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
  await tabs.nth(2).click();
  await expect(tabs.nth(2)).toHaveAttribute('aria-selected', 'true');
});

test('with Inject particles off there is no particle, Run to end is disabled and Speed reads in RF cycles/s', async ({ page }) => {
  const p = await open(page);
  await p.getByRole('checkbox', { name: 'Inject particles' }).uncheck();
  await expect(p.getByRole('button', { name: 'Run to end' })).toBeDisabled();
  await expect(p.getByRole('slider', { name: 'Speed (RF cycles/s)' })).toBeVisible();
  await expect(p.getByRole('spinbutton', { name: 'Speed (RF cycles/s)' })).toBeVisible();
  await expect(p.getByRole('group', { name: 'Speed (RF cycles/s)' })).toContainText('(RF cycles/s)');
  await expect(p.getByRole('button', { name: 'Reset to 20 RF cycles/s' })).toBeVisible();
  expect(await state(page)).toMatchObject({ inject: false, outcome: null, fOrbit: null });
  await p.getByRole('checkbox', { name: 'Inject particles' }).check();
  await expect(p.getByRole('slider', { name: 'Speed (turns/s)' })).toHaveValue('20');
});

test('a share link keeps the cyclotron settings', async ({ page }) => {
  await open(page);
  const out = await page.evaluate((i) => {
    const inst = window.toolHost.instances[i];
    inst.controls.get('particle').set('deuteron');
    inst.controls.get('B').set(1.5);
    inst.controls.get('Rext').set(0.39);
    inst.controls.get('detuning').set(0.3);
    inst.controls.get('track').set(true);
    return inst.serialize();
  }, INDEX);
  expect(out).toMatchObject({ particle: 'deuteron', B: 1.5, Rext: 0.39, detuning: 0.3, track: true, inject: true });
  const back = await page.evaluate(([i, saved]) => {
    const inst = window.toolHost.instances[i];
    inst.controls.get('B').set(1);
    inst.controls.get('track').set(false);
    inst.restore(saved);
    return inst.state.snapshot();
  }, [INDEX, out]);
  expect(back).toMatchObject({ particle: 'deuteron', B: 1.5, Rext: 0.39, detuning: 0.3, track: true });
});

test('the relativity toggle changes K_peak, and Track f_RF turns the stall into extraction', async ({ page }) => {
  const p = await open(page);
  const runToEnd = p.getByRole('button', { name: 'Run to end' });
  await runToEnd.click();
  const newtonian = await state(page);
  expect(newtonian.outcome).toBe('extracted');

  await p.getByRole('checkbox', { name: 'Relativity' }).check();
  await runToEnd.click();
  const rel = await state(page);
  expect(rel.outcome).toBe('stalled');
  expect(rel.Kpeak).toBeLessThan(newtonian.Kpeak * 0.8);
  await expect(p.getByRole('status', { name: 'Outcome' })).toHaveText('stalled');

  // Track f_RF: the slider and Match f_c are disabled, and the slider keeps its setting.
  const range = p.getByRole('slider', { name: 'f_RF detuning (%)' });
  await range.fill('0.3');
  const track = p.getByRole('checkbox', { name: 'Track f_RF' });
  await track.check();
  await expect(range).toBeDisabled();
  await expect(p.getByRole('textbox', { name: 'f_RF' })).toBeDisabled();
  await expect(p.getByRole('button', { name: 'Match f_c' })).toBeDisabled();
  expect(await state(page)).toMatchObject({ track: true, outcome: 'running', turns: 0 });
  await runToEnd.click();
  const tracked = await state(page);
  expect(tracked.outcome).toBe('extracted');
  expect(tracked.fRF).toBe(tracked.fOrbit);
  expect(tracked.fRF).toBeLessThan(tracked.fc);
  await expect(p.getByRole('status', { name: 'Outcome' })).toHaveText('extracted at R_ext');

  await track.uncheck();
  await expect(range).toBeEnabled();
  await expect(range).toHaveValue('0.3');
  expect((await state(page)).detuning).toBeCloseTo(0.3, 9);
});
