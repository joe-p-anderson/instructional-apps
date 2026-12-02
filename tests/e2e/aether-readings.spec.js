import { test, expect } from '@playwright/test';

// The recorded readings in the reading Modes (Fizeau, Michelson–Morley) on the Standalone page:
// several M–M readings per mark (one per visit), deleting one reading or all of them, and the
// plot and the readings table sharing one pane with Plot | Readings (n) tabs.

const PAGE = '/tools/aether/';
const MODES = ['interference', 'medium', 'fizeau', 'mm'];

async function open(page, tab) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: tab, exact: true }).click();
}

const state = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode) => page.locator(`[data-mode="${mode}"]`);
const rows = (page, mode) => panel(page, mode).locator('.ae-readings tbody tr');
const plotShot = (page, mode) => page.evaluate((i) => window.toolHost.instances[i].displays.find((d) => d.id === 'plot').snapshot(),
  MODES.indexOf(mode));

async function copyCsv(page, mode) {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await panel(page, mode).getByRole('button', { name: 'Copy CSV' }).click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()) !== '');
  return (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, '');
}

/** Sets the Mode's micrometer drum through its Control. */
const setDrum = (page, mode, value) => page.evaluate(([i, v]) => window.toolHost.instances[i].controls.get('drum').set(v),
  [MODES.indexOf(mode), value]);

test('M–M keeps one reading per visit to a mark: Record again in the same visit corrects it, a later turn adds another', async ({ page }) => {
  await open(page, 'Michelson–Morley');
  const mm = panel(page, 'mm');
  const record = mm.getByRole('button', { name: 'Record' });

  await setDrum(page, 'mm', 0.2);
  await record.click();
  await setDrum(page, 'mm', 0.25);
  await record.click(); // the same visit: replaces 0.2
  expect((await state(page, 'mm')).readings).toBe(1);

  // A full turn of 16 marks comes back to mark 1: a new visit, so a second reading there.
  for (let i = 0; i < 16; i += 1) await mm.getByRole('button', { name: 'Next mark' }).click();
  expect((await state(page, 'mm')).mark).toBe(1);
  await setDrum(page, 'mm', 0.31);
  await record.click();

  expect((await state(page, 'mm')).readings).toBe(2);
  await expect(mm.getByRole('tab', { name: 'Readings (2)' })).toBeVisible();
  const csv = (await copyCsv(page, 'mm')).split('\n').slice(2);
  expect(csv).toEqual(['1,0,0.25', '1,0,0.31']);
});

test('the plot and the readings share a pane: Plot | Readings (n) tabs, starting on Plot and staying put on Record', async ({ page }) => {
  await open(page, 'Michelson–Morley');
  const mm = panel(page, 'mm');
  const plotTab = mm.getByRole('tab', { name: 'Plot', exact: true });
  await expect(plotTab).toHaveAttribute('aria-selected', 'true');
  await expect(mm.getByRole('tabpanel', { name: 'Plot' })).toBeVisible();
  await expect(mm.getByRole('region', { name: 'Readings' })).toBeHidden();

  await mm.getByRole('button', { name: 'Record' }).click();
  await expect(plotTab).toHaveAttribute('aria-selected', 'true');
  await expect(mm.getByRole('tab', { name: 'Readings (1)' })).toBeVisible();

  const shownPlot = await plotShot(page, 'mm');
  await mm.getByRole('tab', { name: 'Readings (1)' }).click();
  await expect(mm.getByRole('region', { name: 'Readings' })).toBeVisible();
  await mm.getByRole('button', { name: 'Record' }).click(); // same visit: still one reading
  await expect(mm.getByRole('tab', { name: 'Readings (1)' })).toHaveAttribute('aria-selected', 'true');
  // A report can still snapshot the plot while its tab is hidden, at the size it is shown.
  expect(await plotShot(page, 'mm')).toBe(shownPlot);
});

test('a reading can be deleted by its row, and Clear all asks once before emptying the table', async ({ page }) => {
  await open(page, 'Michelson–Morley');
  const mm = panel(page, 'mm');
  for (const v of [0.1, 0.2, 0.3]) {
    await setDrum(page, 'mm', v);
    await mm.getByRole('button', { name: 'Record' }).click();
    await mm.getByRole('button', { name: 'Next mark' }).click();
  }
  await mm.getByRole('tab', { name: 'Readings (3)' }).click();
  await mm.getByRole('button', { name: 'Delete reading 2' }).click();
  await expect(rows(page, 'mm')).toHaveCount(2);
  expect((await state(page, 'mm')).readings).toBe(2);
  expect((await copyCsv(page, 'mm')).split('\n').slice(2)).toEqual(['1,0,0.1', '3,45,0.3']);

  const clear = mm.getByRole('button', { name: 'Clear all' });
  await clear.click();
  await expect(clear).toHaveText('Clear all readings? Yes');
  await expect(rows(page, 'mm')).toHaveCount(2);
  await clear.click();
  await expect(rows(page, 'mm')).toHaveText(['No readings yet']);
  expect((await state(page, 'mm')).readings).toBe(0);
  await expect(clear).toHaveText('Clear all');
  await expect(mm.getByRole('tab', { name: 'Readings (0)' })).toBeVisible();
});

test('Fizeau readings can be deleted by row and cleared too', async ({ page }) => {
  await open(page, 'Fizeau');
  const fizeau = panel(page, 'fizeau');
  const fRecord = async () => {
    await fizeau.getByRole('button', { name: 'Reverse flow' }).click();
    const record = fizeau.getByRole('button', { name: 'Record' });
    await expect(record).toBeEnabled(); // once the fringes have settled
    await record.click();
  };
  await fRecord();
  await fRecord();
  await fizeau.getByRole('tab', { name: 'Readings (2)' }).click();
  await fizeau.getByRole('button', { name: 'Delete reading 1' }).click();
  expect((await state(page, 'fizeau')).readings).toBe(1);
  await fizeau.getByRole('button', { name: 'Clear all' }).click();
  await fizeau.getByRole('button', { name: 'Clear all readings? Yes' }).click();
  expect((await state(page, 'fizeau')).readings).toBe(0);
  await expect(rows(page, 'fizeau')).toHaveText(['No readings yet']);
});
