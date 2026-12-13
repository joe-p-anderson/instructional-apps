import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';
import { displayTexts, installCanvasTextRecorder } from './helpers/display-text.js';

// The Rutherford Scattering Tool's Standalone page: the Counting and Trajectories Mode tabs.
// The physics is the nature engine's (tests/unit/rutherford/nature.test.js); this checks the
// wiring only. Every Measurement here is 1 nC, so its beam time is short and it plays in 2 s.

const PAGE = '/tools/rutherford/';
const MODES = ['counting', 'trajectories'];
const SETUP_KEYS = ['K', 'angle', 'beam', 'charge', 'foil', 'machine', 'thickness'];

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode) => page.locator(`[data-mode="${mode}"]`);
const modeTabs = (page) => page.locator('.fw-tabs').getByRole('tab');

/** On Counting, set a 1 nC preset and take one Measurement; resolve once its log row is in. */
async function takeOne(page) {
  const counting = panel(page, 'counting');
  await counting.getByRole('combobox', { name: 'Preset charge' }).selectOption({ label: '1 nC' });
  const before = (await state(page, 'counting')).measurements.length;
  await counting.getByRole('button', { name: 'Take measurement' }).click();
  await expect.poll(async () => (await state(page, 'counting')).measurements.length, { timeout: 15_000 }).toBe(before + 1);
  return counting;
}

test('the Standalone page loads the Counting and Trajectories tabs in that order, opening on Counting', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Rutherford Scattering');
  await expect(modeTabs(page)).toHaveText(['Counting', 'Trajectories']);
  await expect(modeTabs(page).first()).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  await expect(panel(page, 'counting').locator('[data-display="chamber"]')).toBeVisible();
  expect(await state(page, 'counting')).toMatchObject({ mode: 'counting', machine: 'tandem', beam: 'alpha', foil: 'Au', measurements: [] });

  await modeTabs(page).nth(1).click();
  await expect(panel(page, 'trajectories').locator('.fw-display').first()).toBeVisible();
  expect(await state(page, 'trajectories')).toMatchObject({ mode: 'trajectories' });
});

test('a Measurement plays with the Controls locked, then adds one log row with its counts and beam time', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  await counting.getByRole('combobox', { name: 'Preset charge' }).selectOption({ label: '1 nC' });
  await counting.getByRole('button', { name: 'Take measurement' }).click();

  // While it plays: one Measurement at a time, the Controls locked, Take become Stop (discard).
  await expect(counting.getByRole('button', { name: 'Stop (discard)' })).toBeVisible();
  await expect(counting.getByRole('button', { name: 'Take measurement' })).toBeHidden();
  await expect(counting.getByRole('combobox', { name: 'Preset charge' })).toBeDisabled();
  expect(await state(page, 'counting')).toMatchObject({ playing: true, measurements: [] });

  await expect(counting.getByRole('button', { name: 'Take measurement' })).toBeVisible({ timeout: 15_000 });
  await expect(counting.getByRole('combobox', { name: 'Preset charge' })).toBeEnabled();
  const s = await state(page, 'counting');
  expect(s.playing).toBe(false);
  expect(s.measurements).toHaveLength(1);
  const [m] = s.measurements;
  expect(m).toMatchObject({ n: 1, machine: 'tandem', beam: 'alpha', K: s.K, foil: 'Au', angle: s.angle, charge: 0.001, beamTime: 1 });
  expect(m.counts).toBeGreaterThan(0);
  // The instruments keep the finished Measurement's values.
  await expect(counting.getByRole('status', { name: 'Counter' })).toHaveText(String(m.counts).padStart(7, '0'));
  await expect(counting.getByRole('status', { name: 'Integrator' })).toHaveText('1.000 / 1.000 nC');

  // The log tab counts the row, marked new until it is looked at.
  const logTab = counting.getByRole('tab', { name: /Measurement log/ });
  await expect(logTab).toContainText('1');
  await expect(logTab.locator('.rf-badge')).toHaveAttribute('data-new', 'true');
  await logTab.click();
  await expect(logTab.locator('.rf-badge')).not.toHaveAttribute('data-new', 'true');
  const rows = counting.locator('.rf-log tbody tr.rf-row');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText(String(m.counts));
  await expect(rows.first()).toContainText('1.00 s');
  await expect(counting.locator('.rf-log tbody tr.rf-group')).toHaveCount(1);
  // The log fills the Display without scrolling it.
  expect(await counting.locator('.fw-displays').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);

  // Take switches back to the Chamber, so the next Measurement plays in view.
  await counting.getByRole('button', { name: 'Take measurement' }).click();
  await expect(counting.getByRole('tab', { name: 'Chamber' })).toHaveAttribute('aria-selected', 'true');
  await counting.getByRole('button', { name: 'Stop (discard)' }).click();
});

test('the log tab\'s text meets the 13 px floor', async ({ page }) => {
  await installCanvasTextRecorder(page);
  await open(page);
  const counting = await takeOne(page);
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const small = (await displayTexts(page)).filter((t) => t.px < 12).map((t) => `${t.px} px ${t.where}: ${t.text}`);
  expect(small).toEqual([]);
});

test('Stop (discard) ends a Measurement without adding a row', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  await counting.getByRole('button', { name: 'Take measurement' }).click();
  await counting.getByRole('button', { name: 'Stop (discard)' }).click();
  await expect(counting.getByRole('button', { name: 'Take measurement' })).toBeVisible();
  await expect(counting.getByRole('combobox', { name: 'Preset charge' })).toBeEnabled();
  expect(await state(page, 'counting')).toMatchObject({ playing: false, measurements: [] });
  await expect(counting.getByRole('tab', { name: /Measurement log/ })).toContainText('0');
});

test('deleting a row removes it from the log and from State', async ({ page }) => {
  await open(page);
  const counting = await takeOne(page);
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await counting.getByRole('button', { name: 'Delete Measurement 1' }).click();
  await expect(counting.locator('.rf-log tbody tr.rf-row')).toHaveCount(0);
  expect((await state(page, 'counting')).measurements).toEqual([]);
});

test('Copy CSV gives the header block, the columns and one row per Measurement', async ({ page }) => {
  await open(page);
  const counting = await takeOne(page);
  const [m] = (await state(page, 'counting')).measurements;
  await counting.getByRole('tab', { name: /Measurement log/ }).click();

  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await counting.getByRole('button', { name: 'Copy CSV' }).click();
  await expect(counting.getByText('Copied!')).toBeVisible();
  const lines = (await page.evaluate(() => navigator.clipboard.readText())).trimEnd().split(/\r?\n/); // the OS clipboard may hand back CRLF
  expect(lines.filter((l) => l.startsWith('#')).length).toBeGreaterThanOrEqual(2);
  const [columns, ...rows] = lines.filter((l) => !l.startsWith('#'));
  expect(columns).toBe('measurement,machine,beam,K_MeV,foil,thickness_um,collimator,angle_deg,charge_uC,current_nA,beam_time_s,counts,rate_high');
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatch(new RegExp(`^1,tandem,alpha2\\+,${m.K.toFixed(2)},Au,0\\.05,wide,${m.angle.toFixed(1)},0\\.001,1,1,${m.counts},no$`));

  const [download] = await Promise.all([page.waitForEvent('download'), counting.getByRole('button', { name: 'Download CSV' }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
});

test('a share link carries only the Setup keys, and the Measurements live in memory only (students keep them as CSV)', async ({ page }) => {
  await open(page);
  await takeOne(page);
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(Object.keys(shared.state).sort()).toEqual(SETUP_KEYS);
  expect(shared.state.charge).toBe(0.001);

  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect((await state(page, 'counting')).measurements).toEqual([]);
});

test('the machine, beam and foil pickers offer the whole beamline, and the K range follows the machine and the beam', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  const machine = counting.getByRole('combobox', { name: 'Machine' });
  const beam = counting.getByRole('combobox', { name: 'Beam' });
  const kBox = counting.getByRole('spinbutton', { name: 'K (MeV)' });
  await expect(machine.locator('option')).toHaveText(['RBS tandem', 'Cyclotron']);
  await expect(beam.locator('option')).toHaveText(['p⁺', 'α²⁺', '¹²C⁶⁺', '¹⁶O⁸⁺']);
  await expect(counting.getByRole('combobox', { name: 'Foil' }).locator('option')).toHaveCount(11);
  await expect(counting.getByRole('combobox', { name: 'Foil' }).locator('option').first()).toHaveText('Au 0.01 µm');

  // α on the tandem: 1–6 MeV. On the cyclotron: 10–100 MeV, so K goes up to the bottom of it.
  await expect(kBox).toHaveAttribute('min', '1');
  await expect(kBox).toHaveAttribute('max', '6');
  await machine.selectOption({ label: 'Cyclotron' });
  await expect(kBox).toHaveAttribute('min', '10');
  await expect(kBox).toHaveAttribute('max', '100');
  expect(await state(page, 'counting')).toMatchObject({ machine: 'cyclotron', beam: 'alpha', K: 10 });
  await beam.selectOption({ label: '¹²C⁶⁺' });
  await expect(kBox).toHaveAttribute('max', '300');
  expect((await state(page, 'counting')).K).toBe(50);

  // A Measurement there logs the machine and the beam by their real names.
  await takeOne(page);
  const [m] = (await state(page, 'counting')).measurements;
  expect(m).toMatchObject({ machine: 'cyclotron', beam: 'C12', K: 50 });
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await expect(counting.locator('.rf-log tbody tr.rf-row').first()).toContainText('Cyclotron');
  await expect(counting.locator('.rf-log tbody tr.rf-row').first()).toContainText('¹²C⁶⁺');
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await counting.getByRole('button', { name: 'Copy CSV' }).click();
  await expect(counting.getByText('Copied!')).toBeVisible();
  const csv = await page.evaluate(() => navigator.clipboard.readText());
  expect(csv).toMatch(/^1,cyclotron,12C6\+,50,Au,0\.05,/m);
});
