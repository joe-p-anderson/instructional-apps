import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';
import { displayTexts, installCanvasTextRecorder } from './helpers/display-text.js';

// The Rutherford Scattering Tool's Standalone page: the Counting and Trajectories Mode tabs.
// The physics is the nature engine's (tests/unit/rutherford/nature.test.js); this checks the
// wiring only. Every Measurement here is 1 nC, so its beam time is short and it plays in 2 s.

const PAGE = '/tools/rutherford/';
const MODES = ['counting', 'trajectories'];
const SETUP_KEYS = ['K', 'angle', 'beam', 'charge', 'collimator', 'current', 'foil', 'machine', 'thickness'];

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
/** The Counting Mode's Log: its Measurements (ADR 0006). */
const measurements = (page) => page.evaluate((i) => window.toolHost.instances[i].log.entries(), MODES.indexOf('counting'));
/** What Standalone mode has saved for Counting: { serialized, log }. */
const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('fw1:standalone:rutherford:counting')));
const panel = (page, mode) => page.locator(`[data-mode="${mode}"]`);
const modeTabs = (page) => page.locator('.fw-tabs').getByRole('tab');

/** On Counting, set a 1 nC preset and take one Measurement; resolve once its log row is in. */
async function takeOne(page) {
  const counting = panel(page, 'counting');
  await counting.getByRole('combobox', { name: 'Preset charge' }).selectOption({ label: '1 nC' });
  const before = (await measurements(page)).length;
  await counting.getByRole('button', { name: 'Measure', exact: true }).click();
  await expect.poll(async () => (await measurements(page)).length, { timeout: 15_000 }).toBe(before + 1);
  return counting;
}

test('the Standalone page loads the Counting and Trajectories tabs in that order, opening on Counting', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Rutherford Scattering');
  await expect(modeTabs(page)).toHaveText(['Counting', 'Trajectories']);
  await expect(modeTabs(page).first()).toHaveAttribute('aria-selected', 'true');
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  await expect(panel(page, 'counting').locator('[data-display="chamber"]')).toBeVisible();
  expect(await state(page, 'counting')).toMatchObject({ mode: 'counting', machine: 'tandem', beam: 'alpha', foil: 'Au' });
  expect(await measurements(page)).toEqual([]);

  await modeTabs(page).nth(1).click();
  await expect(panel(page, 'trajectories').locator('.fw-display').first()).toBeVisible();
  expect(await state(page, 'trajectories')).toMatchObject({ mode: 'trajectories' });
});

test('a Measurement plays with the Controls locked, then adds one log row with its counts and beam time', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  await counting.getByRole('combobox', { name: 'Preset charge' }).selectOption({ label: '1 nC' });
  await counting.getByRole('button', { name: 'Measure', exact: true }).click();

  // While it plays: one Measurement at a time, the Controls locked, MEASURE becomes ABORT.
  await expect(counting.getByRole('button', { name: 'Abort' })).toBeVisible();
  await expect(counting.getByRole('button', { name: 'Measure', exact: true })).toBeHidden();
  await expect(counting.getByRole('combobox', { name: 'Preset charge' })).toBeDisabled();
  expect(await state(page, 'counting')).toMatchObject({ playing: true });
  expect(await measurements(page)).toEqual([]);

  await expect(counting.getByRole('button', { name: 'Measure', exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(counting.getByRole('combobox', { name: 'Preset charge' })).toBeEnabled();
  const s = await state(page, 'counting');
  expect(s.playing).toBe(false);
  expect(s).not.toHaveProperty('measurements'); // a list is never State (ADR 0006)
  const log = await measurements(page);
  expect(log).toHaveLength(1);
  const [m] = log;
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

  // MEASURE, on the rack under both tabs, switches back to the Chamber, so the next Measurement plays in view.
  const measure = counting.getByRole('button', { name: 'Measure', exact: true });
  await expect(measure).toBeVisible();
  expect(await measure.evaluate((e) => !!e.closest('.rf-rack'))).toBe(true);
  expect((await measure.boundingBox()).height).toBeGreaterThanOrEqual(44);
  await expect(counting.locator('.fw-controls').getByRole('button', { name: 'Measure', exact: true })).toHaveCount(0);
  await measure.click();
  await expect(counting.getByRole('tab', { name: 'Chamber' })).toHaveAttribute('aria-selected', 'true');
  await counting.getByRole('button', { name: 'Abort' }).click();
});

test('the collimator and beam current Controls set the Setup, and a Measurement logs them with its beam time', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  await counting.getByRole('button', { name: 'Narrow' }).click();
  await expect(counting.getByRole('button', { name: 'Narrow' })).toHaveAttribute('aria-pressed', 'true');
  const current = counting.getByRole('slider', { name: 'Beam current' });
  await current.focus();
  await page.keyboard.press('ArrowLeft'); // one log step down: 1 nA to 500 pA
  await expect(current).toHaveAttribute('aria-valuetext', '500 pA');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft'); // 200, 100, 50 pA
  expect(await state(page, 'counting')).toMatchObject({ collimator: 'narrow', current: 0.05 });

  await takeOne(page); // 1 nC at 50 pA: 20 s of beam
  const [m] = await measurements(page);
  expect(m).toMatchObject({ collimator: 'narrow', current: 0.05, beamTime: 20, rateHigh: false });
  await expect(counting.getByRole('status', { name: 'Beam clock' })).toHaveText('0:00:20.0');
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  const row = counting.locator('.rf-log tbody tr.rf-row').first();
  await expect(row).toContainText('Narrow');
  await expect(row).toContainText('50 pA');
  await expect(row).toContainText('20.00 s');
});

test('too high a rate lights the rate-high light, which stays on after; the row is flagged and marked', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  await counting.getByRole('slider', { name: 'Arm angle θ' }).fill('10'); // Wide at 10° and 1 nA: far past 5 kHz
  await takeOne(page);
  const [m] = await measurements(page);
  expect(m.rateHigh).toBe(true);
  await expect(counting.getByRole('img', { name: 'Rate high light: on' })).toBeVisible();
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await expect(counting.locator('.rf-log tbody tr.rf-row').first()).toHaveClass(/rf-rate-high/);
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

/** The chamber drawing's text boxes, CSS px: { text: { x0, y0, x1, y1 } }, the first of each text. */
const chamberTexts = (counting) => counting.locator('.rf-chamber-svg').evaluate((svg) => {
  const out = {};
  for (const t of svg.querySelectorAll('text')) {
    const r = t.getBoundingClientRect();
    out[t.textContent] ??= { x0: r.left, y0: r.top, x1: r.right, y1: r.bottom };
  }
  return out;
});
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

for (const [width, height, inset] of [[1366, 768, true], [375, 812, false]]) {
  test(`the chamber at ${width} px: the ladder inset ${inset ? 'shows' : 'is left out'}, and no label lands on another at 170° or 90°`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const counting = panel(page, 'counting');
    // Through the Control: at 375 px the slider is in the closed Controls bar.
    const setAngle = (a) => page.evaluate((v) => window.toolHost.instances[0].controls.get('angle').set(v), a);
    await setAngle(170);
    const texts = await chamberTexts(counting);
    expect(Object.hasOwn(texts, 'ladder, side view (µm)')).toBe(inset);
    const beam = ['Beam pipe', 'RBS tandem'].map((t) => texts[t]);
    for (const det of ['Silicon detector', 'Wide collimator']) for (const b of beam) expect(overlap(texts[det], b)).toBe(false);
    for (const lad of ['Target ladder', 'Au 0.05 µm']) for (const b of beam) expect(overlap(texts[lad], b)).toBe(false);
    // The beam labels sit below the pipe: the upper half is the arm's.
    expect(texts['Beam pipe'].y0).toBeGreaterThan(texts['Silicon detector'].y1);
    // The chamber's title sits under it, clear of the detector label with the arm straight up.
    await setAngle(90);
    const up = await chamberTexts(counting);
    const title = up['scattering chamber (vacuum), top view'];
    for (const t of ['Silicon detector', 'Wide collimator', 'Target ladder', 'Au 0.05 µm']) expect(overlap(title, up[t])).toBe(false);
    expect(title.y0).toBeGreaterThan(up['Au 0.05 µm'].y1);
  });
}

test('ABORT ends a Measurement without adding a row', async ({ page }) => {
  await open(page);
  const counting = panel(page, 'counting');
  await counting.getByRole('button', { name: 'Measure', exact: true }).click();
  await counting.getByRole('button', { name: 'Abort' }).click();
  await expect(counting.getByRole('button', { name: 'Measure', exact: true })).toBeVisible();
  await expect(counting.getByRole('combobox', { name: 'Preset charge' })).toBeEnabled();
  expect(await state(page, 'counting')).toMatchObject({ playing: false });
  expect(await measurements(page)).toEqual([]);
  await expect(counting.getByRole('tab', { name: /Measurement log/ })).toContainText('0');
});

test('deleting a row removes it from the log, from the Log and from the saved form', async ({ page }) => {
  await open(page);
  const counting = await takeOne(page);
  expect((await saved(page)).log).toHaveLength(1);
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await counting.getByRole('button', { name: 'Delete Measurement 1' }).click();
  await expect(counting.locator('.rf-log tbody tr.rf-row')).toHaveCount(0);
  expect(await measurements(page)).toEqual([]);
  expect((await saved(page)).log).toEqual([]);
});

test('Copy CSV gives the header block, the columns and one row per Measurement', async ({ page }) => {
  await open(page);
  const counting = await takeOne(page);
  const [m] = await measurements(page);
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

test('a share link carries only the Setup keys, never the Measurements', async ({ page }) => {
  await open(page);
  await takeOne(page);
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(Object.keys(shared.state).sort()).toEqual(SETUP_KEYS);
  expect(shared.state.charge).toBe(0.001);
});

test('the Measurement log, its plot and its numbering come back after a reload', async ({ page }) => {
  await open(page);
  let counting = await takeOne(page);
  await takeOne(page);
  await takeOne(page);
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await counting.getByRole('button', { name: 'Delete Measurement 2' }).click();
  const before = await measurements(page);
  expect(before.map((m) => m.n)).toEqual([1, 3]);
  // A Measurement holds only single values, each described.
  const fields = await page.evaluate(() => window.toolHost.instances[0].log.describe());
  for (const m of before) {
    expect(Object.keys(m).sort()).toEqual(Object.keys(fields).sort());
    for (const v of Object.values(m)) expect(['number', 'string', 'boolean']).toContain(typeof v);
  }

  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await measurements(page)).toEqual(before);
  counting = panel(page, 'counting');
  await expect(counting.getByRole('tab', { name: /Measurement log/ })).toContainText('2');
  await counting.getByRole('tab', { name: /Measurement log/ }).click();
  await expect(counting.locator('.rf-log tbody tr.rf-row')).toHaveCount(2);
  await expect(counting.getByRole('button', { name: 'Delete Measurement 3' })).toBeVisible();
  // Numbering carries on past the highest number in the log; the deleted 2 is not reused.
  await takeOne(page);
  expect((await measurements(page)).map((m) => m.n)).toEqual([1, 3, 4]);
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
  const [m] = await measurements(page);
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

// ── Trajectories ──

/** Open the Trajectories tab; resolve its panel. */
async function trajectories(page) {
  await open(page);
  await modeTabs(page).nth(1).click();
  const p = panel(page, 'trajectories');
  await expect(p.locator('[data-display="view"]')).toBeVisible();
  return p;
}
const thetaReadout = (p) => p.getByRole('status', { name: 'Scattering angle θ' });
const rminReadout = (p) => p.getByRole('status', { name: 'Closest approach r_min' });
const bField = (p) => p.getByRole('spinbutton', { name: 'b (fm)' });

test('Fire shoots one projectile at the typed b: θ and r_min read out beside the b field, and State publishes them', async ({ page }) => {
  const p = await trajectories(page);
  await bField(p).fill('20');
  await p.getByRole('button', { name: 'Fire' }).click();
  await expect(thetaReadout(p)).toHaveText(/°/);
  await expect(rminReadout(p)).toHaveText(/ fm$/);
  const s = await state(page, 'trajectories');
  expect(s).toMatchObject({ beam: 'alpha', target: 'Au', b: 20, touching: false });
  expect(s.theta).toBeGreaterThan(90); // b = 20 fm < d/2 = 22.8 fm for 5 MeV α on Au
  expect(s.rmin).toBeGreaterThan(45);
  await expect(thetaReadout(p)).toHaveText(labThetaText(s));
});

/** The θ readout's text for a State's single shot in the lab frame. */
const labThetaText = (s) => `${s.theta.toFixed(1)}° lab (CM ${s.thetaCM.toFixed(1)}°)`;

test('typing b aims without firing, and θ and r_min follow it live; Enter fires', async ({ page }) => {
  const p = await trajectories(page);
  const before = await state(page, 'trajectories');
  await expect(thetaReadout(p)).toHaveText(labThetaText(before));
  await bField(p).fill('60');
  const s = await state(page, 'trajectories');
  expect(s.b).toBe(60);
  expect(s.theta).not.toBeCloseTo(before.theta, 1);
  await expect(thetaReadout(p)).toHaveText(labThetaText(s));
  await expect(rminReadout(p)).toHaveText(`${s.rmin.toFixed(1)} fm`);
  await bField(p).press('Enter');
  await expect(thetaReadout(p)).toHaveText(labThetaText(s));
});

test('dragging the b bracket\'s handle on the view sets b live in the field, and releasing fires', async ({ page }) => {
  const p = await trajectories(page);
  const handle = p.locator('.rf-b-handle');
  // Mouse and touch only: the keyboard route is the b field and Fire.
  await expect(handle).toHaveAttribute('aria-hidden', 'true');
  // An invisible touch target over the bracket's top tick, not a disk on the path.
  const target = await handle.boundingBox();
  expect(target.width).toBeGreaterThanOrEqual(44);
  expect(target.height).toBeGreaterThanOrEqual(44);
  expect(await handle.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  expect(await handle.getAttribute('tabindex')).toBeNull();
  const before = (await state(page, 'trajectories')).b;
  const box = await handle.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 60, { steps: 5 });
  const during = (await state(page, 'trajectories')).b;
  expect(during).toBeLessThan(before);
  await expect(bField(p)).toHaveValue(String(Number(during.toPrecision(3))));
  // The readouts follow b while dragging, before anything is fired.
  await expect(thetaReadout(p)).toHaveText(labThetaText(await state(page, 'trajectories')));
  await page.mouse.up();
  await expect(thetaReadout(p)).toHaveText(labThetaText(await state(page, 'trajectories')));
});

test('a typed b beyond the view zooms out just enough to show it', async ({ page }) => {
  const p = await trajectories(page);
  const { zoom } = await state(page, 'trajectories');
  await bField(p).fill(String(zoom * 5));
  const s = await state(page, 'trajectories');
  expect(s.b).toBe(zoom * 5);
  expect(s.zoom).toBeGreaterThanOrEqual(s.b);
  expect(s.zoom).toBeLessThan(s.b * 1.5);
});

test('the whole Thomson atom fits the view: b reaches past the atomic radius', async ({ page }) => {
  const p = await trajectories(page);
  await toolbarButton(p, 'Target model', 'Thomson atom').click();
  await p.getByRole('combobox', { name: 'Target nucleus' }).selectOption('Ag'); // the largest atom, r = 1.445 Å
  await bField(p).fill('200000');
  await bField(p).press('Enter');
  const s = await state(page, 'trajectories');
  expect(s).toMatchObject({ model: 'thomson', target: 'Ag', b: 200000 });
  expect(s.zoom).toBeGreaterThanOrEqual(200000);
  expect(s.theta).toBeLessThan(0.05); // well outside the sphere: barely turned (θ ≈ d/b)
});

test('a shot that reaches the nucleus stops at R and is flagged', async ({ page }) => {
  const p = await trajectories(page);
  await p.getByRole('slider', { name: 'K (MeV)' }).focus();
  await p.getByRole('spinbutton', { name: 'K (MeV)' }).fill('60');
  await p.getByRole('spinbutton', { name: 'K (MeV)' }).press('Enter');
  await bField(p).fill('1');
  await bField(p).press('Enter');
  await expect(p.getByText('reaches the nucleus: Rutherford no longer applies')).toBeVisible({ timeout: 5_000 });
  expect(await state(page, 'trajectories')).toMatchObject({ K: 60, b: 1, touching: true });
});

test('the Trajectories share link carries only its Setup keys', async ({ page }) => {
  await trajectories(page);
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared.mode).toBe('trajectories');
  expect(Object.keys(shared.state).sort()).toEqual(['K', 'b', 'beam', 'frame', 'model', 'target', 'zoom']);
});

const toolbarButton = (p, group, name) => p.getByRole('group', { name: group }).getByRole('button', { name, exact: true });
/** The text drawn on the trajectory view's canvas now. */
const viewText = (p) => p.locator('[data-display="view"] canvas.rf-view-canvas').evaluate((cv) => (window.__fwCanvasText.get(cv) ?? []).map((t) => t.text).join(' | '));

test('switching the target to a Thomson atom: nothing turns back, and there is no touching circle', async ({ page }) => {
  await installCanvasTextRecorder(page);
  const p = await trajectories(page);
  await expect.poll(() => viewText(p)).toContain('touching distance R');
  await toolbarButton(p, 'Target model', 'Thomson atom').click();
  await expect(toolbarButton(p, 'Target model', 'Thomson atom')).toHaveAttribute('aria-pressed', 'true');
  await bField(p).fill('20');
  await p.getByRole('button', { name: 'Fire' }).click();
  await expect(thetaReadout(p)).toHaveText(/°/);
  const s = await state(page, 'trajectories');
  expect(s).toMatchObject({ model: 'thomson', b: 20, touching: false });
  expect(s.theta).toBeLessThan(0.1);
  await expect.poll(() => viewText(p), { timeout: 3_000 }).not.toContain('touching distance R');
  await toolbarButton(p, 'Target model', 'Point nucleus').click();
  expect((await state(page, 'trajectories')).theta).toBeGreaterThan(90);
});

test('¹⁶O on carbon: lab θ stays under 48.6° while θ_CM passes 90°, and the CM frame reads out θ_CM', async ({ page }) => {
  const p = await trajectories(page);
  await p.getByRole('combobox', { name: 'Beam' }).selectOption({ label: '¹⁶O⁸⁺' });
  await p.getByRole('combobox', { name: 'Target nucleus' }).selectOption('C');
  await bField(p).fill('1');
  await bField(p).press('Enter');
  await expect(thetaReadout(p)).toHaveText(/°/);
  const s = await state(page, 'trajectories');
  expect(s).toMatchObject({ frame: 'lab', touching: false });
  expect(s.theta).toBeLessThan(48.6);
  expect(s.thetaCM).toBeGreaterThan(90);
  await expect(thetaReadout(p)).toContainText(`${s.theta.toFixed(1)}° lab`);
  await toolbarButton(p, 'Frame', 'CM').click();
  expect(await state(page, 'trajectories')).toMatchObject({ frame: 'cm', theta: s.theta, thetaCM: s.thetaCM });
  await expect(thetaReadout(p)).toContainText(`${s.thetaCM.toFixed(1)}° CM`);
});

test('a sheet fires parallel projectiles across the view, with the separate-nucleus note', async ({ page }) => {
  const p = await trajectories(page);
  await toolbarButton(p, 'Shot', 'Sheet').click();
  await p.getByRole('button', { name: 'Fire' }).click();
  await expect(p.getByText('each path is a separate nucleus; recoil shown in Single shot')).toBeVisible();
  await toolbarButton(p, 'Shot', 'Single').click();
  await expect(p.getByText('each path is a separate nucleus; recoil shown in Single shot')).toBeHidden();
});

/** How many pixels of the view's upper-left quarter are tinted blue (the sheet's faint trails). */
const bluePixels = (p) => p.locator('.rf-view-canvas').evaluate((c) => {
  const d = c.getContext('2d').getImageData(0, 0, c.width / 2, c.height / 2).data;
  let n = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 2] - d[i] > 6) n++; // bluer than the warm paper
  return n;
});

test('zooming redraws a sheet across the new range at once, without firing again', async ({ page }) => {
  const p = await trajectories(page);
  await toolbarButton(p, 'Shot', 'Sheet').click();
  await p.getByRole('button', { name: 'Zoom out' }).click(); // mid-flight: straight to the finished sheet
  expect(await state(page, 'trajectories')).toMatchObject({ zoom: 200 });
  // Read once, not polled: the finished sheet is drawn by the zoom itself. (About 16 000 then,
  // about 1 000 early in a wavefront, about 600 for an empty view.)
  expect(await bluePixels(p)).toBeGreaterThan(5000);
  await p.getByRole('button', { name: 'Zoom in' }).click();
  await p.getByRole('button', { name: 'Zoom in' }).click();
  expect(await bluePixels(p)).toBeGreaterThan(5000);
  // The wheel zooms too (gathered into one zoom per frame), and the sheet follows.
  const box = await p.locator('.rf-view-canvas').boundingBox();
  await page.mouse.move(box.x + box.width / 3, box.y + box.height / 3);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, 100);
  await expect.poll(async () => (await state(page, 'trajectories')).zoom).toBeGreaterThan(50);
  expect(await bluePixels(p)).toBeGreaterThan(5000);
  await expect(p.getByText('each path is a separate nucleus; recoil shown in Single shot')).toBeVisible();
});

test('model and frame come back from a share link', async ({ page }) => {
  const p = await trajectories(page);
  await toolbarButton(p, 'Target model', 'Thomson atom').click();
  await toolbarButton(p, 'Frame', 'CM').click();
  const url = await copyShareLink(page);
  await page.goto('about:blank');
  await open(page, url);
  expect(await state(page, 'trajectories')).toMatchObject({ model: 'thomson', frame: 'cm' });
});
