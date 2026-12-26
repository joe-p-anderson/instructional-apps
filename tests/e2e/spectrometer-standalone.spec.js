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
const chooseStep = (page, name) => page.getByRole('group', { name: 'Step' }).getByRole('button', { name }).click();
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
  const grip = page.locator('.sp-close-up .sp-grip:visible');
  const slider = page.locator('.sp-part', { has: eyepiece(page) });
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

test('each step moves only its own part, and Standalone mode does not free the others', async ({ page }) => {
  await open(page);
  const ring = page.getByRole('slider', { name: 'Ring (M) (mm)' });
  await expect(eyepiece(page)).toBeEnabled();
  await expect(ring).toBeDisabled();
  await chooseStep(page, 'Telescope');
  expect((await state(page)).step).toBe('telescope');
  await expect(eyepiece(page)).toBeDisabled();
  await expect(ring).toBeEnabled();
});

test('a Task’s locks hold in the part’s own step, and its unlocks free nothing outside it', async ({ page }) => {
  await open(page);
  const operable = (calls) => page.evaluate((list) => {
    const { controls } = window.toolHost.instances[0];
    for (const [id, does, value] of list) controls.get(id)[does](value);
    return ['eyepiece', 'telescope'].filter((id) => !controls.get(id).isLocked());
  }, calls);
  expect(await operable([['telescope', 'show'], ['telescope', 'unlock']])).toEqual(['eyepiece']);
  expect(await operable([['telescope', 'lock'], ['step', 'set', 'telescope']])).toEqual([]);
  expect(await operable([['step', 'set', 'eyepiece'], ['telescope', 'unlock']])).toEqual(['eyepiece']);
  expect(await operable([['step', 'set', 'telescope']])).toEqual(['telescope']);
});

test('dragging ring M up turns it 1 mm per 80 px', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Telescope');
  await page.getByRole('spinbutton', { name: 'Ring (M) (mm)' }).fill('4');
  await page.getByRole('spinbutton', { name: 'Ring (M) (mm)' }).press('Enter');
  const b = await page.locator('.sp-close-up .sp-grip:visible').boundingBox();
  await page.mouse.move(b.x + 20, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 20, b.y + b.height / 2 - 80, { steps: 5 });
  await page.mouse.up();
  expect((await state(page)).telescope).toBeCloseTo(5, 2);
});

test('the card takes the Reflection away and leaves the Cross hairs', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Telescope');
  expect(await drawn(page)).toEqual(expect.arrayContaining(['cross hairs', 'reflection']));
  await page.getByRole('checkbox', { name: 'Block the light with a card' }).check();
  const texts = await drawn(page);
  expect(texts).toContain('cross hairs');
  expect(texts).not.toContain('reflection');
  expect((await state(page)).card).toBe(true);
});

test('hiding the rays leaves the telescope step’s instrument and both sets of hairs', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Telescope');
  const shown = await drawn(page);
  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  const hidden = await drawn(page);
  expect(letters(hidden)).toEqual(letters(shown));
  expect(hidden).toEqual(expect.arrayContaining(['cross hairs', 'reflection']));
  expect(shown.join()).toContain('focal plane');
  expect(hidden.join()).not.toContain('focal plane');
});

test('the eye rocks only when asked, and taking hold of it stops it', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Telescope');
  const rock = page.getByRole('checkbox', { name: 'Rock your eye while you adjust' });
  const grip = page.locator('.sp-eye .sp-grip');
  const left = () => grip.evaluate((el) => el.style.left);
  await expect(rock).not.toBeChecked();
  const still = await left();
  await rock.check();
  await expect.poll(left).not.toBe(still);
  const b = await page.locator('.sp-track').boundingBox();
  // It passes the middle again and again: press there until it is caught.
  await expect(async () => {
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await expect(rock).not.toBeChecked({ timeout: 50 });
  }).toPass();
  const caught = await left();
  await page.waitForTimeout(200);
  expect(await left()).toBe(caught);
  await page.getByRole('spinbutton', { name: 'Eye position (mm)' }).fill('1');
  await page.getByRole('spinbutton', { name: 'Eye position (mm)' }).press('Enter');
  expect((await state(page)).eye).toBe(1);
});

test('a saved rocking eye does not start by itself under reduced motion', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Telescope');
  const rock = page.getByRole('checkbox', { name: 'Rock your eye while you adjust' });
  await rock.check();
  await page.reload();
  await expect(rock).toBeChecked();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.getByRole('slider', { name: 'Ring (M) (mm)' })).toBeEnabled();
  await expect(rock).not.toBeChecked();
});

test('New start draws another start, and a reload and a share link find the same one', async ({ page, browser }) => {
  await open(page);
  const first = await state(page);
  await page.reload(); // even a start nothing has touched yet is kept
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(first);

  await page.getByRole('button', { name: 'New start' }).click();
  const second = await state(page);
  expect(second).toMatchObject({ start: 2, seed: first.seed, step: 'eyepiece', eyepieceFocus: 'blurred', telescopeFocus: 'blurred' });
  expect(second.telescope).not.toBe(first.telescope);
  await chooseStep(page, 'Telescope');
  await page.getByRole('slider', { name: 'Ring (M) (mm)' }).press('ArrowRight');
  const moved = await state(page);
  const url = await copyShareLink(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(moved);
  // The slider's reset goes back to this start.
  await page.getByRole('group', { name: 'Ring (M) (mm)' }).getByRole('button', { name: /Reset to/ }).click();
  expect((await state(page)).telescope).toBe(second.telescope);

  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs)).toEqual(moved);
  await other.close();
});
