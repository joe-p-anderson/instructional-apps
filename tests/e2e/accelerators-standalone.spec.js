import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';

// The Particle Accelerators Tool's Standalone page: four Mode tabs sharing the particle picker,
// the Relativity toggle and (in Linac, Cyclotron and Synchrotron) the time Controls. The physics
// is the engine's (tests/unit/accelerators/); this checks the wiring only.

const PAGE = '/tools/accelerators/';
const MODES = ['linac', 'cyclotron', 'synchrotron', 'quadrupole'];
const TITLES = ['Linac', 'Cyclotron', 'Synchrotron', 'Quadrupole'];
const TIMED = ['linac', 'cyclotron', 'synchrotron'];
const TIME_IDS = ['play', 'reset', 'speed', 'runToEnd'];

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode) => page.locator(`[data-mode="${mode}"]`);
const tab = (page, mode) => page.getByRole('tab', { name: TITLES[MODES.indexOf(mode)] });

test('the Standalone page loads the four Mode tabs, opening on Linac', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Particle Accelerators');
  await expect(page.getByRole('tab')).toHaveText(TITLES);
  await expect(tab(page, 'linac')).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  const shots = await page.evaluate(() => Promise.all(window.toolHost.instances.map((i) => i.displays[0].snapshot())));
  for (const png of shots) expect(png).toMatch(/^data:image\/png;base64,/);
});

test('every Mode has the particle picker and the Relativity toggle, and the timed Modes the time Controls', async ({ page }) => {
  await open(page);
  for (const mode of MODES) {
    await tab(page, mode).click();
    const p = panel(page, mode);
    await expect(p.locator('.fw-display').first()).toBeVisible();
    await expect(p.getByRole('combobox', { name: 'Particle' })).toBeVisible();
    await expect(p.getByRole('checkbox', { name: 'Relativity' })).not.toBeChecked();
    const ids = await page.evaluate((i) => window.toolHost.instances[i].controls.ids(), MODES.indexOf(mode));
    expect(ids).toEqual(expect.arrayContaining(['particle', 'relativity']));
    const timed = TIMED.includes(mode);
    for (const id of TIME_IDS) expect(ids.includes(id), `${mode} has '${id}'`).toBe(timed);
    await expect(p.getByRole('button', { name: 'Run to end' })).toHaveCount(timed ? 1 : 0);
    expect(await state(page, mode)).toMatchObject({ mode, particle: 'proton', relativity: false });
  }
});

test('the shared Controls are keyboard-operable and each Mode publishes its own particle and relativity', async ({ page }) => {
  await open(page);
  await tab(page, 'cyclotron').click();
  const p = panel(page, 'cyclotron');
  await p.getByRole('combobox', { name: 'Particle' }).focus();
  await page.keyboard.press('ArrowDown'); // proton → deuteron
  await p.getByRole('checkbox', { name: 'Relativity' }).focus();
  await page.keyboard.press('Space');
  expect(await state(page, 'cyclotron')).toMatchObject({ mode: 'cyclotron', particle: 'deuteron', relativity: true });
  // The other Modes keep their own State.
  expect(await state(page, 'linac')).toMatchObject({ particle: 'proton', relativity: false });
});

test('a Newtonian electron past c turns v/c red with the badge; Relativity clears it', async ({ page }) => {
  await open(page);
  const p = panel(page, 'linac');
  const badge = p.getByText('v > c: Newtonian model invalid');
  await expect(badge).toBeHidden();

  await p.getByRole('combobox', { name: 'Particle' }).selectOption('electron');
  await p.getByRole('spinbutton', { name: 'K (MeV)' }).fill('1');
  await p.getByRole('spinbutton', { name: 'K (MeV)' }).press('Enter');
  await expect(badge).toBeVisible();
  await expect(p.getByRole('status', { name: 'v/c' })).toHaveAttribute('data-ftl', 'true');
  expect(await state(page, 'linac')).toMatchObject({ particle: 'electron', K: 1e6, fasterThanLight: true });

  await p.getByRole('checkbox', { name: 'Relativity' }).check();
  await expect(badge).toBeHidden();
  await expect(p.getByRole('status', { name: 'v/c' })).toHaveAttribute('data-ftl', 'false');
  const s = await state(page, 'linac');
  expect(s.fasterThanLight).toBe(false);
  expect(s.beta).toBeLessThan(1);
  expect(s.gamma).toBeGreaterThan(1);
});

test('Play becomes Pause, and Reset stops the run', async ({ page }) => {
  await open(page);
  const p = panel(page, 'synchrotron');
  await tab(page, 'synchrotron').click();
  await p.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(p.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
  await p.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(p.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  await expect(p.getByRole('slider', { name: /^(Speed|Plays in)/ })).toBeVisible(); // the Synchrotron's speed slider is "Plays in"
});

test('a share link restores the particle and the Relativity setting', async ({ page, browser }) => {
  await open(page);
  await tab(page, 'quadrupole').click();
  const p = panel(page, 'quadrupole');
  await p.getByRole('combobox', { name: 'Particle' }).selectOption('alpha');
  await p.getByRole('checkbox', { name: 'Relativity' }).check();
  const url = await copyShareLink(page);

  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  await expect(tab(theirs, 'quadrupole')).toHaveAttribute('aria-selected', 'true');
  expect(await state(theirs, 'quadrupole')).toMatchObject({ mode: 'quadrupole', particle: 'alpha', relativity: true });
  await other.close();
});

test('each Mode mounts twice on one page with its own State (ADR 0002)', async ({ page }) => {
  await page.goto('/tests/e2e/fixtures/blank.html');
  const out = await page.evaluate(async (modes) => {
    const { default: tool } = await import('/tools/accelerators/accelerators.js');
    const results = [];
    for (const mode of modes) {
      const boxes = [0, 1].map(() => {
        const c = document.createElement('div');
        c.style.cssText = 'width: 1000px; height: 600px';
        document.body.append(c);
        return c;
      });
      const [a, b] = boxes.map((c) => tool.mount(c, mode, { particle: 'electron' }));
      a.controls.get('particle').set('alpha');
      b.controls.get('relativity').set(true);
      results.push([a.state.snapshot(), b.state.snapshot()]);
      a.destroy(); b.destroy();
      boxes.forEach((c) => c.remove());
    }
    return results;
  }, MODES);
  for (const [a, b] of out) {
    expect(a).toMatchObject({ particle: 'alpha', relativity: false });
    expect(b).toMatchObject({ particle: 'electron', relativity: true });
  }
});
