import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';
import { displayTexts, installCanvasTextRecorder } from './helpers/display-text.js';

// The Spectrometer Tool's Standalone page. The optics are the engine's (tests/unit/spectrometer/);
// this checks the wiring only.

const PAGE = '/tools/spectrometer/';
const MODES = ['focus'];
const TITLES = ['Focus and align'];

async function open(page, url = PAGE) {
  await installCanvasTextRecorder(page);
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}
const state = (page, mode = 'focus') => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const eyepiece = (page) => page.getByRole('slider', { name: 'Eyepiece (L) (mm)' });
const setEyepiece = async (page, mm) => {
  const box = page.getByRole('spinbutton', { name: 'Eyepiece (L) (mm)' });
  await box.fill(String(mm));
  await box.press('Enter');
};
const drawn = async (page) => (await displayTexts(page)).filter((t) => t.where.startsWith('canvas')).map((t) => t.text);
const letters = (texts) => texts.filter((t) => /^[A-Z]$/.test(t)).sort();

test('the page loads the Modes in order, opening on the eyepiece step, nearly pulled out and blurred', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Spectrometer');
  await expect(page.getByRole('banner').getByRole('tab')).toHaveText(TITLES);
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  expect(await state(page)).toMatchObject({ step: 'eyepiece', eyepieceFocus: 'blurred' });
  await expect(page.getByText('Goal:')).toBeVisible();
});

test('hiding the rays hides the eye’s label and leaves the instrument drawn', async ({ page }) => {
  await open(page);
  await setEyepiece(page, 0.3);
  const shown = await drawn(page);
  expect(shown).toContain('eye straining');
  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  const hidden = await drawn(page);
  expect(hidden).not.toContain('eye straining');
  expect(letters(hidden)).toEqual(letters(shown));
  // The legend names exactly the letters drawn.
  const named = await page.getByRole('list', { name: 'What the letters name' }).locator('b').allTextContents();
  expect(named.sort()).toEqual([...new Set(letters(hidden))]);
});

test('dragging the eyepiece moves it 1 mm per 65 px, and it and its slider highlight each other', async ({ page }) => {
  await open(page);
  const before = (await state(page)).eyepiece;
  const grip = page.locator('.sp-grip');
  const slider = page.getByRole('group', { name: 'Eyepiece (L) (mm)' });
  await eyepiece(page).focus();
  await expect(grip).toHaveAttribute('data-hot', '');
  const b = await grip.boundingBox();
  await page.mouse.move(b.x + 20, b.y + b.height / 2);
  await expect(slider).toHaveAttribute('data-hot', '');
  await page.mouse.down();
  await page.mouse.move(b.x + 20 + 130, b.y + b.height / 2, { steps: 5 }); // toward the objective: in
  await page.mouse.up();
  expect((await state(page)).eyepiece).toBeCloseTo(before - 2, 2);
});

test('Check answers in words, and clears when the eyepiece moves', async ({ page }) => {
  await open(page);
  const answer = page.getByRole('status', { name: 'Check' });
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(answer).toHaveText('The cross hairs are blurred.');
  await eyepiece(page).press('ArrowLeft');
  await expect(answer).toHaveText('');
});

test('a reload and a share link restore the Setup', async ({ page, browser }) => {
  await open(page);
  await setEyepiece(page, 1.23);
  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  const url = await copyShareLink(page);
  const before = await state(page);
  expect(before.eyepiece).toBe(1.23);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);

  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs)).toEqual(before);
  await expect(theirs.getByRole('checkbox', { name: 'Show the rays' })).not.toBeChecked();
  await other.close();
});
