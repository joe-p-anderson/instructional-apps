import { test, expect } from '@playwright/test';

// The Particle Accelerators Tool's Synchrotron Mode on the Standalone page: the ramp toggles,
// Run to end, the State and the revealable layers. The physics is the engine's
// (tests/unit/accelerators/synchrotron.test.js); this checks the wiring only.

const PAGE = '/tools/accelerators/';
const INDEX = 2; // the Synchrotron is the third Mode

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Synchrotron' }).click();
  return page.locator('[data-mode="synchrotron"]');
}

const state = (page) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), INDEX);

test('turning a ramp off changes the outcome', async ({ page }) => {
  const p = await open(page);
  const runToEnd = p.getByRole('button', { name: 'Run to end' });
  expect((await state(page)).outcome).toBe('ready'); // the run's outcome only once it reaches its end

  await runToEnd.click();
  const both = await state(page);
  expect(both).toMatchObject({ rampB: true, rampF: true, outcome: 'reachedTarget' });

  await p.getByRole('checkbox', { name: 'Ramp B' }).uncheck();
  expect((await state(page)).outcome).toBe('ready'); // a change starts the run again
  await runToEnd.click();
  expect(await state(page)).toMatchObject({ rampB: false, outcome: 'hitWall' });
  await expect(p.getByRole('status', { name: 'Outcome' })).toContainText('wall');

  await p.getByRole('checkbox', { name: 'Ramp B' }).check();
  await p.getByRole('checkbox', { name: 'Ramp f_RF' }).uncheck();
  await runToEnd.click();
  expect(await state(page)).toMatchObject({ rampB: true, rampF: false, outcome: 'lostPhase' });
  await expect(p.getByRole('status', { name: 'Outcome' })).toContainText('phase');
});

test('the State publishes B, f_RF, the required B and f, turns, the outcome and the gain per turn', async ({ page }) => {
  const p = await open(page);
  await p.getByRole('button', { name: 'Run to end' }).click();
  const s = await state(page);
  expect(s).toMatchObject({ mode: 'synchrotron', particle: 'proton', relativity: false });
  for (const key of ['B', 'fRF', 'Bneeded', 'fNeeded', 'turns', 'gainPerTurn', 'K', 'rho', 'Kinj', 'V']) {
    expect(typeof s[key], key).toBe('number');
  }
  expect(s.turns).toBeGreaterThan(0);
  expect(s.B).toBeGreaterThan(0);
  const info = await page.evaluate((i) => window.toolHost.instances[i].state.describe(), INDEX);
  for (const key of ['B', 'fRF', 'Bneeded', 'fNeeded', 'turns', 'outcome', 'gainPerTurn']) expect(info[key], key).toBeTruthy();
});

test('the Controls, Displays and revealable layers have their ids; "Plays in" sets the playback time', async ({ page }) => {
  const p = await open(page);
  const ids = await page.evaluate((i) => window.toolHost.instances[i].controls.ids(), INDEX);
  expect(ids).toEqual(expect.arrayContaining(['particle', 'relativity', 'rho', 'Kinj', 'V', 'rampB', 'rampF',
    'play', 'reset', 'speed', 'runToEnd', 'neededB', 'neededF', 'noLosses']));
  expect(ids).not.toContain('K'); // the placeholder's stand-in is gone
  const displays = await page.evaluate((i) => window.toolHost.instances[i].displays.map((d) => d.id), INDEX);
  expect(displays).toEqual(['ring', 'pipe', 'ramps']);
  await expect(p.getByRole('slider', { name: 'Plays in (s)' })).toHaveValue('20');
  await expect(p.getByRole('tab', { name: 'Ramps' })).toHaveAttribute('aria-selected', 'true');

  // A layer has no switch in the Controls column, but a Task can hide and show it.
  const shown = await page.evaluate((i) => {
    const layer = window.toolHost.instances[i].controls.get('neededB');
    const before = layer.get();
    layer.hide();
    const hidden = layer.get();
    layer.show();
    return [before, hidden, layer.get()];
  }, INDEX);
  expect(shown).toEqual([true, false, true]);
});

test('Play moves the play head and Reset returns it to injection', async ({ page }) => {
  const p = await open(page);
  await p.getByRole('button', { name: 'Play', exact: true }).click();
  await expect.poll(async () => (await state(page)).turns).toBeGreaterThan(0);
  await p.getByRole('button', { name: 'Reset', exact: true }).click();
  expect((await state(page)).turns).toBe(0);
});
