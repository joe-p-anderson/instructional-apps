import { test, expect } from '@playwright/test';
import { TOOLS } from '../../framework/v1/tool-list.js';

// The header on narrow frames (framework ticket 26): as the frame narrows the header folds in a
// planned order (the Part tabs collapse, the tabs take their own row, the course hides, the name
// and save status move into ⋯, then Download Report, and last the title truncates), and widening
// undoes it.

const PHASORS = '/tools/phasors/activities/phasors-impedance.html';

async function openActivity(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.activityHost);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Test Student');
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByRole('tablist')).toBeVisible();
}

const banner = (page) => page.getByRole('banner');
const box = (locator) => locator.evaluate((e) => {
  const r = e.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
});

/**
 * The boxes of what the header shows on screen: each heading, tab, button, note, status and other
 * text holder outside the ⋯ menu, skipping visually hidden text.
 */
const shownItems = (page) => banner(page).evaluate((header) => {
  const items = new Set();
  for (const el of header.querySelectorAll('*')) {
    if (el.closest('[role="menu"]')) continue;
    const holdsText = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim());
    if (!holdsText) continue;
    items.add(el.closest('h1, [role="tab"], button, [role="note"], [role="status"]') ?? el);
  }
  return [...items].map((el) => {
    const r = el.getBoundingClientRect();
    return { text: el.textContent.trim().slice(0, 30), top: r.top, bottom: r.bottom, left: r.left, right: r.right };
  }).filter((r) => r.right - r.left > 2 && r.bottom - r.top > 2);
});

/** Pairs of header items whose boxes overlap by more than a pixel. */
async function overlaps(page) {
  const items = await shownItems(page);
  const out = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > 1 && y > 1) out.push([a.text, b.text]);
    }
  }
  return out;
}

/** Every tab's box sits inside the tablist, which sits below the title: the tabs' own row. */
async function expectTabsOwnRow(page) {
  const title = await box(banner(page).getByRole('heading', { level: 1 }));
  const tablist = await box(banner(page).getByRole('tablist'));
  expect(tablist.top).toBeGreaterThanOrEqual(title.bottom - 1);
  for (const tab of await banner(page).getByRole('tab').all()) {
    const t = await box(tab);
    expect(t.left).toBeGreaterThanOrEqual(tablist.left - 1);
    expect(t.right).toBeLessThanOrEqual(tablist.right + 1);
    expect(t.top).toBeGreaterThanOrEqual(tablist.top - 1);
    expect(t.bottom).toBeLessThanOrEqual(tablist.bottom + 3); // the tabs sit 2 px over the header's rule
  }
}

test('Phasors and Impedance at 683×768: the Part tabs take their own row and nothing in the header overlaps', async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 768 });
  await openActivity(page, PHASORS);
  await expect.poll(() => overlaps(page)).toEqual([]);
  await expectTabsOwnRow(page);
});

const FOURIER = '/tools/fourier/activities/fourier-series.html';
const menuButton = (page) => page.getByRole('button', { name: 'More actions' });
const status = (page) => banner(page).getByRole('note', { name: 'Save status' });

/** The title, the tablist and the actions start on one row. */
async function expectOneRow(page) {
  const title = await box(banner(page).getByRole('heading', { level: 1 }));
  const tablist = await box(banner(page).getByRole('tablist'));
  const more = await box(menuButton(page));
  expect(tablist.top).toBeLessThan(title.bottom);
  expect(tablist.left).toBeGreaterThanOrEqual(title.right - 1);
  expect(more.top).toBeLessThan(title.bottom);
}

test('Phasors and Impedance at 1366×768: one header row, as before', async ({ page }) => {
  await openActivity(page, PHASORS);
  await expectOneRow(page);
  await expect(banner(page).getByRole('note', { name: 'Student' })).toBeVisible();
  await expect(banner(page).getByRole('button', { name: 'Download Report' })).toBeVisible();
  expect(await overlaps(page)).toEqual([]);
});

test('Phasors and Impedance at 600×800: the tabs keep their own row, the course hides, and nothing overlaps', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await openActivity(page, PHASORS);
  await expect.poll(() => overlaps(page)).toEqual([]);
  await expectTabsOwnRow(page);
  await expect(banner(page).getByText('PHY/EGR 3120', { exact: true })).toBeHidden();
  // Measured: its short title leaves room for the name and save status on the row.
  await expect(banner(page).getByRole('note', { name: 'Student' })).toBeVisible();
  await expect(status(page)).toBeVisible();
});

test('Fourier Series at 600×800: the name and save status move into ⋯', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await openActivity(page, FOURIER);
  await expect.poll(() => overlaps(page)).toEqual([]);
  await expectTabsOwnRow(page);
  await expect(banner(page).getByRole('note', { name: 'Student' })).toBeHidden();
  await expect(status(page)).toBeHidden();
  await menuButton(page).click();
  const menu = page.getByRole('menu');
  await expect(menu).toContainText('Test Student');
  await expect(menu).toContainText(/Saved \d{2}:\d{2}/);
});

test('Fourier Series at 600×800 keeps Download Report on the row; at 520×800 it moves into ⋯ and downloads the Report', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 800 });
  await openActivity(page, FOURIER);
  await expect(banner(page).getByRole('note', { name: 'Student' })).toBeHidden();
  await expect(banner(page).getByRole('button', { name: 'Download Report' })).toBeVisible();
  await page.setViewportSize({ width: 520, height: 800 });
  await expect.poll(() => overlaps(page)).toEqual([]);
  await expect(banner(page).getByRole('button', { name: 'Download Report' })).toBeHidden();
  await menuButton(page).click();
  const items = page.getByRole('menu').getByRole('menuitem');
  await expect(items).toHaveText(['Download Report', 'Start over', 'Print', 'Not Test Student? Sign out']);
  const download = page.waitForEvent('download');
  await items.nth(0).click();
  expect((await download).suggestedFilename()).toMatch(/\.json$/);
});

test('the ⋯ note shows the name and save status, is the menu\'s description, and the keyboard never lands on it', async ({ page }) => {
  await page.setViewportSize({ width: 520, height: 800 });
  await openActivity(page, FOURIER);
  await menuButton(page).focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu');
  await expect(menu).toHaveAccessibleDescription(/^Test Student\s*Saved \d{2}:\d{2}$/);
  const items = menu.getByRole('menuitem');
  await expect(items.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await expect(items.last()).toBeFocused();
  await page.keyboard.press('Home');
  await expect(items.nth(0)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowDown');
  await expect(items.nth(0)).toBeFocused();
});

test('at 1366×768 the ⋯ menu has no note and no Download Report item', async ({ page }) => {
  await openActivity(page, FOURIER);
  await menuButton(page).click();
  const menu = page.getByRole('menu');
  await expect(menu.getByRole('menuitem')).toHaveText(['Start over', 'Print', 'Not Test Student? Sign out']);
  await expect(menu.getByText('Test Student', { exact: true })).toBeHidden();
  await expect(menu).not.toHaveAttribute('aria-describedby', /./);
});

test('narrowing and then widening returns the header to one row', async ({ page }) => {
  await openActivity(page, FOURIER);
  await page.setViewportSize({ width: 600, height: 800 });
  await expect(banner(page).getByRole('note', { name: 'Student' })).toBeHidden();
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(banner(page).getByRole('note', { name: 'Student' })).toBeVisible();
  await expectOneRow(page);
  expect(await overlaps(page)).toEqual([]);
});

test('a failed save at 600 px shows "Not saved" on the top row, and the full warning in ⋯', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
  });
  await page.setViewportSize({ width: 600, height: 800 });
  await openActivity(page, PHASORS);
  const short = banner(page).getByText('Not saved', { exact: true });
  await expect(short).toBeVisible();
  expect(await short.evaluate((el) => getComputedStyle(el).color)).toBe('rgb(184, 28, 28)');
  const title = await box(banner(page).getByRole('heading', { level: 1 }));
  const s = await box(short);
  expect(s.top).toBeLessThan(title.bottom);
  await menuButton(page).click();
  await expect(page.getByRole('menu')).toContainText('Not saved: download your Report');
  expect(await overlaps(page)).toEqual([]);
});

test('Accelerators in Standalone mode at 683×768: the Mode tabs take their own row, on one line, with full names', async ({ page }) => {
  await page.setViewportSize({ width: 683, height: 768 });
  await page.goto('/tools/accelerators/');
  await page.waitForFunction(() => window.toolHost);
  await expect.poll(() => overlaps(page)).toEqual([]);
  await expectTabsOwnRow(page);
  const tabs = banner(page).getByRole('tab');
  const names = await page.evaluate(() => window.toolHost.modes.map((m) => m.title));
  await expect(tabs).toHaveText(names);
  const bottoms = await tabs.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().bottom)));
  expect(new Set(bottoms).size).toBe(1);
});

test('at 375×812 nothing in the header is cut off or overlaps', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openActivity(page, FOURIER);
  await expect.poll(() => overlaps(page)).toEqual([]);
  const width = await page.evaluate(() => innerWidth);
  for (const item of await shownItems(page)) expect(item.right).toBeLessThanOrEqual(width + 1);
  // The title truncates, with its full text as a tooltip.
  await expect(banner(page).getByRole('heading', { level: 1 })).toHaveAttribute('title', 'Frequency Domain: Fourier Series');
});

const ALL_ACTIVITIES = ['aether/activities/aether-experiments', 'aether/activities/interferometry-prelab',
  'diodes/activities/diodes-load-line', 'electrostatics/activities/conductor-properties', 'fourier/activities/fourier-series',
  'oscilloscope/activities/phase-period-amplitude', 'phasors/activities/phasors-impedance',
  'semiconductors/activities/energy-bands-and-doping', 'semiconductors/activities/pn-junction', 'spacetime/activities/lab10',
  'spectrometer/activities/spectrometer-setup',
  'spectrometer/activities/condenser']
  .map((p) => `/tools/${p}.html`);
const ALL_TOOLS = TOOLS.map((t) => `/tools/${t.id}/`);

/** Header text under 13 px, any sideways scroll, and overlaps, at the current size. */
async function expectTidyHeader(page) {
  await expect.poll(() => overlaps(page)).toEqual([]);
  const small = await banner(page).evaluate((header) => [...header.querySelectorAll('*')]
    .filter((el) => !el.closest('[role="menu"]') && el.getClientRects().length)
    .filter((el) => [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim()))
    .map((el) => [el.textContent.trim().slice(0, 30), parseFloat(getComputedStyle(el).fontSize)])
    .filter(([, size]) => size < 13));
  expect(small).toEqual([]);
  expect(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth)).toBe(true);
}

for (const size of [{ width: 683, height: 768 }, { width: 600, height: 800 }]) {
  test(`at ${size.width}×${size.height} every Activity's and every Tool's header is tidy`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize(size);
    await page.addInitScript(() => localStorage.clear()); // each Activity starts at its name gate
    for (const url of ALL_ACTIVITIES) {
      await test.step(url, async () => {
        await openActivity(page, url);
        await expectTidyHeader(page);
      });
    }
    for (const url of ALL_TOOLS) {
      await test.step(url, async () => {
        await page.goto(url);
        await page.waitForFunction(() => window.toolHost);
        await expectTidyHeader(page);
      });
    }
  });
}
