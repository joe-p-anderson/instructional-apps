import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';
import { focusWithEyeAside, modeOverflow } from './helpers/spectrometer-steps.js';
import { displayTexts, installCanvasTextRecorder } from './helpers/display-text.js';

// The Spectrometer Tool's Standalone page. The optics are the engine's (tests/unit/spectrometer/);
// this checks the wiring only.

const PAGE = '/tools/spectrometer/';
const MODES = ['focus', 'condenser'];
const TITLES = ['Focus and align', 'Condenser'];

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
const slit = (page) => page.getByRole('slider', { name: 'Slit (A) (mm)' });
const setSlit = async (page, mm) => {
  const box = page.getByRole('spinbutton', { name: 'Slit (A) (mm)' });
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
  await expect(page.locator('.sp-focus').getByText('Goal:')).toBeVisible();
});

test('every Setup value a Mode obeys is one of its Setup keys or Setup options', async ({ page }) => {
  await open(page);
  const undeclared = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/spectrometer/spectrometer.js');
    const box = document.createElement('div');
    box.style.cssText = 'width: 1000px; height: 700px';
    document.body.append(box);
    const serialized = (mode, setup) => { const m = tool.mount(box, mode, setup), s = m.serialize(); m.destroy(); return s; };
    const changed = (v) => (typeof v === 'boolean' ? !v : typeof v === 'number' ? v + 1
      : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, changed(x)])) : v);
    return tool.modes.map(({ id, setupKeys, setupOptions = [] }) => {
      const before = serialized(id, { seed: 5 }), asked = { ...changed(before), step: before.step, seed: before.seed, start: before.start };
      if (asked.arrived) asked.arrived = Object.fromEntries(Object.keys(asked.arrived).map((k) => [k, asked[k]]));
      const after = serialized(id, asked), text = JSON.stringify;
      return Object.keys(before).filter((k) => text(after[k]) !== text(before[k]) && ![...setupKeys, ...setupOptions].includes(k));
    });
  });
  expect(undeclared).toEqual([[], []]);
});

for (const mode of MODES) {
  test(`${mode}: no step scrolls inside itself at 1366 × 768, whatever it shows`, async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await open(page);
    await page.getByRole('banner').getByRole('tab', { name: TITLES[MODES.indexOf(mode)] }).click();
    await focusWithEyeAside(page, MODES.indexOf(mode));
    const buttons = page.getByRole('group', { name: 'Step' }).getByRole('button');
    for (let i = 0; i < await buttons.count(); i += 1) {
      await buttons.nth(i).click();
      for (const box of await page.getByRole('checkbox').all()) {
        const name = await box.evaluate((el) => el.getAttribute('aria-label') ?? '');
        if (!/card|Rock/.test(name) && await box.isVisible() && await box.isEnabled()) await box.check();
      }
      const check = page.getByRole('button', { name: 'Check' });
      if (await check.isVisible()) await check.click();
      expect(await modeOverflow(page), await buttons.nth(i).textContent()).toBeLessThanOrEqual(0);
    }
  });
}

test('the pictures’ text follows the theme’s plot text size, and never goes under 13 px', async ({ page }) => {
  await open(page);
  const sizes = async (token) => {
    await page.evaluate((size) => {
      document.documentElement.style.setProperty('--fw-plot-font-size', size);
      for (const instance of window.toolHost.instances) instance.resize();
    }, token);
    return [...new Set((await displayTexts(page)).filter((t) => t.where.startsWith('canvas')).map((t) => t.px))];
  };
  for (const name of ['Eyepiece', 'Squaring']) {
    await chooseStep(page, name);
    expect(await sizes('16px'), name).toEqual([16]);
    expect(await sizes('9px'), name).toEqual([13]);
  }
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
  await expect(slit(page)).toBeDisabled();
  await chooseStep(page, 'Telescope');
  expect((await state(page)).step).toBe('telescope');
  await expect(eyepiece(page)).toBeDisabled();
  await expect(ring).toBeEnabled();
  await expect(slit(page)).toBeDisabled();
  await chooseStep(page, 'Collimator');
  expect((await state(page)).step).toBe('collimator');
  await expect(page.getByText('Without touching the telescope, make the slit sharp and still.')).toBeVisible();
  await expect(eyepiece(page)).toBeDisabled();
  await expect(ring).toBeDisabled();
  await expect(slit(page)).toBeEnabled();
});

test('the collimator step shows the slit in place of the Reflection, with the prism and the card gone', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Telescope');
  await page.getByRole('checkbox', { name: 'Block the light with a card' }).check();
  await chooseStep(page, 'Collimator');
  await expect(page.getByRole('checkbox', { name: 'Block the light with a card' })).toBeHidden();
  const shown = await drawn(page);
  expect(shown).toEqual(expect.arrayContaining(['cross hairs', 'slit', 'slit image', 'A']));
  expect(shown).not.toContain('reflection');
  expect(letters(shown)).not.toContain('C');
  await expect(page.getByText('The beam isn’t parallel.')).toContainText(/as if from a point|toward a point/);

  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  const hidden = await drawn(page);
  expect(letters(hidden)).toEqual(letters(shown));
  expect(hidden).toEqual(expect.arrayContaining(['cross hairs', 'slit']));
  expect(hidden.join()).not.toMatch(/focal plane|slit image/);
  await expect(page.getByText('The beam isn’t parallel.')).toBeHidden();
});

test('dragging the slit moves it 1 mm per 130 px', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Collimator');
  await setSlit(page, 4);
  const b = await page.locator('.sp-close-up .sp-grip:visible').boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 130, b.y + b.height / 2, { steps: 5 }); // away from the lens: out
  await page.mouse.up();
  expect((await state(page)).collimator).toBeCloseTo(5, 2);
});

test('with the telescope left off, the slit’s parallax can go and Check says that the beam isn’t parallel', async ({ page }) => {
  await open(page);
  await page.evaluate(() => { // the eyepiece where the cross hairs look sharp, as a student leaves it
    const { controls, state: s } = window.toolHost.instances[0];
    for (let mm = 6; s.snapshot().eyepieceFocus !== 'in focus'; mm -= 0.1) controls.get('eyepiece').set(mm);
  });
  await chooseStep(page, 'Collimator');
  await page.evaluate(() => {
    const { controls, state: s } = window.toolHost.instances[0];
    for (let mm = 0; s.snapshot().collimatorFocus !== 'in focus' && mm < 8; mm += 0.05) controls.get('collimator').set(mm);
  });
  expect(await state(page)).toMatchObject({ telescopeFocus: 'blurred', collimatorFocus: 'in focus' });
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('status', { name: 'Check' })).toHaveText('The slit doesn’t slide, but the beam isn’t parallel.');
  await slit(page).press('ArrowRight');
  await expect(page.getByRole('status', { name: 'Check' })).toHaveText('');
});

test('with an eyepiece that just counts as set, the view’s words agree with State and Check in every step', async ({ page }) => {
  await open(page);
  const seen = await page.evaluate(async () => {
    const { drawStart } = await import('/tools/spectrometer/engine.js');
    const { default: tool } = await import('/tools/spectrometer/spectrometer.js');
    const { focus } = drawStart(5, 1), box = document.createElement('div');
    box.style.cssText = 'width: 1000px; height: 700px';
    document.body.append(box);
    const instance = tool.mount(box, 'focus', { seed: 5, eyepiece: focus.eyepiece + 0.45 });
    const set = (id, value) => instance.controls.get(id).set(value);
    const out = [];
    for (const step of ['telescope', 'squaring', 'collimator']) {
      const part = step === 'collimator' ? 'collimator' : 'telescope';
      set('step', step);
      set('telescope', focus.telescope);
      for (const off of [-0.6, -0.4, -0.2, 0.05, 0.2, 0.3, 0.6]) {
        set(part, Number((focus[part] + off).toFixed(2)));
        if (step !== 'squaring') set('eye', 2);
        set('check');
        const state = instance.state.snapshot();
        out.push({ at: `${step} ${off}`, step, eyepiece: state.eyepieceFocus, word: state[`${part}Focus`],
          view: box.querySelector('.sp-view canvas').getAttribute('aria-label'), check: box.querySelector('.sp-answer').textContent });
      }
    }
    instance.destroy();
    box.remove();
    return out;
  });
  expect(new Set(seen.map((s) => s.word)).size).toBe(3);
  for (const s of seen) {
    expect(s.eyepiece, s.at).toBe('in focus');
    const blurred = s.word === 'blurred';
    expect(/(reflection|slit) looks blurred|, and blurred/.test(s.view), `${s.at}: ${s.view}`).toBe(blurred && !/out of view/.test(s.view));
    expect(/is blurred/.test(s.check), `${s.at}: ${s.check}`).toBe(blurred);
    if (s.step === 'squaring') continue;
    expect(/in line with/.test(s.view), `${s.at}: ${s.view}`).toBe(s.word === 'in focus');
    expect(/doesn’t slide/.test(s.check), `${s.at}: ${s.check}`).toBe(s.word === 'in focus');
  }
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
  expect(second).toMatchObject({ start: 2, seed: first.seed, step: 'eyepiece', eyepieceFocus: 'blurred', telescopeFocus: 'blurred', collimatorFocus: 'blurred' });
  expect(second.telescope).not.toBe(first.telescope);
  expect(second.collimator).not.toBe(first.collimator);
  await chooseStep(page, 'Telescope');
  await page.getByRole('slider', { name: 'Ring (M) (mm)' }).press('ArrowRight');
  await chooseStep(page, 'Collimator');
  await slit(page).press('ArrowRight');
  const moved = await state(page);
  const url = await copyShareLink(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(moved);
  expect(moved).toMatchObject({ step: 'collimator', collimator: Number((second.collimator + 0.01).toFixed(2)) });
  // The slider's reset goes back to this start.
  await chooseStep(page, 'Telescope');
  await page.getByRole('group', { name: 'Ring (M) (mm)' }).getByRole('button', { name: /Reset to/ }).click();
  expect((await state(page)).telescope).toBe(second.telescope);

  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs)).toEqual(moved);
  await other.close();
});

// ── Squaring ──

const screwP = (page) => page.getByRole('slider', { name: 'Telescope screw P' });
const screwO = (page, face) => page.getByRole('slider', { name: `Table screw O, face ${face}` });
const turnToFace = (page, n) => page.getByRole('group', { name: 'Face toward the telescope' }).getByRole('button', { name: `Face ${n}` }).click();
const tilts = async (page) => { const s = await state(page); return [s.telescopeTilt, s.tableTilt1, s.tableTilt2, s.tableTilt3]; };
const inFocus = (page) => page.evaluate(() => { // the eyepiece and the telescope where they are in focus
  const { controls, state: s } = window.toolHost.instances[0];
  for (const [part, word] of [['eyepiece', 'eyepieceFocus'], ['telescope', 'telescopeFocus']]) {
    for (let mm = 6; s.snapshot()[word] !== 'in focus' && mm > 0; mm -= 0.05) controls.get(part).set(mm);
  }
});
/** Brings the Reflection onto the Cross hairs at this face, a share of the way with screw P. */
const correct = (page, share) => page.evaluate((part) => {
  const { controls, state: s } = window.toolHost.instances[0];
  const { face, telescopeTilt, ...rest } = s.snapshot();
  const off = telescopeTilt + rest[`tableTilt${face}`];
  controls.get('telescopeScrew').set(part * off / 20);
  controls.get('tableScrew').set(-(1 - part) * off / 20);
}, share);

test('Squaring: matching face 1 proves nothing, and sharing the correction squares it', async ({ page }) => {
  await open(page);
  await inFocus(page);
  await chooseStep(page, 'Squaring');
  const answer = page.getByRole('status', { name: 'Check' });
  expect(await state(page)).toMatchObject({ step: 'squaring', face: 1, square: false });
  await correct(page, 0);
  expect(await state(page)).toMatchObject({ reflection: 'on the cross hairs', square: false });
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(answer).toContainText('Face 1 matches. That doesn’t prove');

  await turnToFace(page, 2);
  await expect(answer).toHaveText('');
  await expect(screwO(page, 2)).toHaveValue('0');
  const second = await state(page);
  expect(second.face).toBe(2);
  expect(second.reflection).toMatch(/above|below/);
  await expect(page.getByRole('img', { name: `Eyepiece view, face 2. The reflection is ${second.reflection}` })).toBeVisible();

  for (let trip = 0; trip < 3; trip += 1) {
    for (const face of [2, 3, 1]) {
      await turnToFace(page, face);
      await correct(page, 0.5);
    }
  }
  expect(await state(page)).toMatchObject({ square: true, reflection: 'on the cross hairs' });
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(answer).toHaveText('Square. The reflection stays on the cross hairs at all three faces.');
  await chooseStep(page, 'Telescope');
  await expect(page.getByText('The reflection lies on the cross hairs because the telescope and the prism are square.')).toBeVisible();
});

test('Squaring: raising P or O by its slider or by dragging moves only its own tilts', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Squaring');
  const [t, p1, p2, p3] = await tilts(page);
  await screwP(page).press('ArrowRight');
  await screwO(page, 1).press('ArrowRight');
  const near = async (expected) => (await tilts(page)).forEach((v, i) => expect(v).toBeCloseTo(expected[i], 1));
  await near([t - 0.2, p1 + 0.2, p2 - 0.1, p3 - 0.1]);
  const grip = page.locator('.sp-squaring .sp-grip[data-part="telescope"]');
  const b = await grip.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await expect(grip).toHaveAttribute('data-hot', '');
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 - 40, { steps: 4 }); // 160 px a turn
  await page.mouse.up();
  await near([t - 5.2, p1 + 0.2, p2 - 0.1, p3 - 0.1]);
  await page.locator('.sp-squaring .sp-grip[data-part="face"]').click(); // the table seen from above
  expect((await state(page)).face).toBe(2);
});

test('Squaring: the tilts start hidden, and hiding them leaves the instrument drawn', async ({ page }) => {
  await open(page);
  await chooseStep(page, 'Squaring');
  const show = page.getByRole('checkbox', { name: 'Show the tilts' });
  await expect(show).not.toBeChecked();
  const hidden = await drawn(page);
  expect(hidden).toEqual(expect.arrayContaining(['telescope screw P', 'table screw O', 'hinge', 'from above', '1', '2', '3', 'face 1']));
  expect(hidden).not.toContain('square to the face');
  await show.check();
  expect(await drawn(page)).toEqual(expect.arrayContaining([...hidden, 'square to the face']));
  await expect(page.getByText('Tilts are drawn 12 times too large.')).toBeVisible();
  await page.evaluate(() => window.toolHost.instances[0].controls.get('tilts').hide());
  expect(await drawn(page)).not.toContain('square to the face');
});

test('Squaring: a reload and a share link restore the face, the tilts and the turns so far', async ({ page, browser }) => {
  await open(page);
  await chooseStep(page, 'Squaring');
  await turnToFace(page, 3);
  await screwP(page).fill('0.3');
  await screwO(page, 3).fill('-0.25');
  await page.getByRole('checkbox', { name: 'Show the tilts' }).check();
  const before = await state(page);
  const url = await copyShareLink(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
  await expect(screwP(page)).toHaveValue('0.3');
  await expect(screwO(page, 3)).toHaveValue('-0.25');
  await expect(page.getByRole('checkbox', { name: 'Show the tilts' })).toBeChecked();
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs)).toEqual(before);
  await other.close();
});

test('Squaring: work saved before it existed opens at its own step, with the seed’s tilts', async ({ page }) => {
  await open(page);
  const saved = { step: 'collimator', seed: 42, start: 3, eyepiece: 2.5, telescope: 3.8, collimator: 4.4, eye: 0.5, card: false, rays: false, rock: false };
  const after = await page.evaluate((old) => {
    const instance = window.toolHost.instances[0];
    instance.restore(old);
    return instance.state.snapshot();
  }, saved);
  const { rays, rock, ...parts } = saved;
  expect(after).toMatchObject({ ...parts, face: 1, square: false });
  await expect(page.getByRole('button', { name: '4 Collimator' })).toHaveAttribute('aria-pressed', 'true');
  expect(Math.abs(after.telescopeTilt)).toBeGreaterThanOrEqual(10);
});

test('Squaring: a Setup can begin it in focus without a seed, and New start keeps the step and the focus', async ({ page }) => {
  await open(page);
  const seen = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/spectrometer/spectrometer.js');
    const box = document.createElement('div');
    box.style.cssText = 'width: 1000px; height: 700px';
    document.body.append(box);
    const instance = tool.mount(box, 'focus', { step: 'squaring', focused: true });
    const first = instance.state.snapshot();
    instance.controls.get('new-start').set();
    const second = instance.state.snapshot();
    instance.destroy();
    return [first, second];
  });
  for (const s of seen) expect(s).toMatchObject({ step: 'squaring', eyepieceFocus: 'in focus', telescopeFocus: 'in focus', collimatorFocus: 'blurred', square: false, face: 1 });
  expect(seen[1].start).toBe(2);
  expect(seen[1].telescopeTilt).not.toBe(seen[0].telescopeTilt);
});

test('Squaring: a Task’s locks hold in its step, and nothing frees the screws outside it', async ({ page }) => {
  await open(page);
  const operable = (calls) => page.evaluate((list) => {
    const { controls } = window.toolHost.instances[0];
    for (const [id, does, value] of list) controls.get(id)[does](value);
    return ['eyepiece', 'telescope', 'telescopeScrew', 'tableScrew'].filter((id) => !controls.get(id).isLocked());
  }, calls);
  expect(await operable([['telescopeScrew', 'show'], ['telescopeScrew', 'unlock']])).toEqual(['eyepiece']);
  await expect(page.getByRole('slider', { name: /screw/ })).toHaveCount(0);
  expect(await operable([['step', 'set', 'squaring']])).toEqual(['telescopeScrew', 'tableScrew']);
  expect(await operable([['telescopeScrew', 'lock']])).toEqual(['tableScrew']);
  expect(await drawn(page)).toContain('telescope screw P (locked)');
});

// ── Condenser Mode ──

const openCondenser = async (page, url) => {
  await open(page, url);
  await page.getByRole('banner').getByRole('tab', { name: 'Condenser' }).click();
};
const step = (page, name) => page.getByRole('group', { name: 'Step' }).getByRole('button', { name });
const tube = (page) => page.getByRole('slider', { name: 'Tube to slit (mm)' });
const flame = (page) => page.getByRole('slider', { name: 'Flame to slit (mm)' });
const condenserGrip = (page) => page.locator('.sp-condenser .sp-grip:visible');

test('Condenser: each step opens with its goal, and shows and moves only its own source', async ({ page }) => {
  await openCondenser(page);
  expect(await state(page, 'condenser')).toMatchObject({ step: 'tube', collimatorLens: 'not filled' });
  await expect(page.getByText('Fill the collimator lens with light from the discharge tube.')).toBeVisible();
  await expect(tube(page)).toBeVisible();
  await expect(flame(page)).toBeHidden();
  await expect(condenserGrip(page)).toHaveCount(1);
  expect(await drawn(page)).toContain('25\u202Fmm collimator lens');

  await step(page, 'Flame').press('Enter');
  expect(await state(page, 'condenser')).toMatchObject({ step: 'flame' });
  await expect(page.getByText('Fill as much of the collimator lens as you can with the flame alone.')).toBeVisible();
  await expect(tube(page)).toBeHidden();
  await expect(flame(page)).toBeVisible();
  await expect(condenserGrip(page)).toHaveCount(1);
});

test('Condenser: a step’s own source stays the only one open whatever a Task shows, and a Task can lock it', async ({ page }) => {
  await openCondenser(page);
  await page.evaluate(() => {
    const { controls } = window.toolHost.instances[1];
    for (const id of controls.ids()) { controls.get(id).show(); controls.get(id).unlock(); } // as a Task does
  });
  await expect(flame(page)).toBeHidden();
  await page.evaluate(() => window.toolHost.instances[1].controls.get('tube').lock());
  await step(page, 'Flame').click();
  await expect(flame(page)).toBeEnabled();
  await step(page, 'Tube').click();
  await expect(tube(page)).toBeDisabled();
  const before = await state(page, 'condenser');
  const b = await condenserGrip(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 60, b.y + b.height / 2, { steps: 3 });
  await page.mouse.up();
  expect(await state(page, 'condenser')).toEqual(before);
});

test('Condenser: dragging the tube to its limit fills the collimator lens, and Check says so in words', async ({ page }) => {
  await openCondenser(page);
  const answer = page.getByRole('status', { name: 'Check' });
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(answer).toHaveText('Not filled yet. The tube is too narrow for its distance.');
  const b = await condenserGrip(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 + 500, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  await expect(answer).toHaveText('');
  expect(await state(page, 'condenser')).toMatchObject({ tube: 10, collimatorLens: 'filled' });
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(answer).toHaveText(/^Filled\./);
});

test('Condenser: a reload and a share link restore the Setup', async ({ page, browser }) => {
  await openCondenser(page);
  await tube(page).press('ArrowLeft');
  await step(page, 'Flame').click();
  await flame(page).press('Home');
  await page.getByRole('checkbox', { name: 'Flame’s wedge' }).uncheck();
  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  const url = await copyShareLink(page);
  const before = await state(page, 'condenser');
  expect(before).toMatchObject({ step: 'flame', tube: 49.5, flame: 150 });
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page, 'condenser')).toEqual(before);

  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs, 'condenser')).toEqual(before);
  await expect(theirs.getByRole('checkbox', { name: 'Collimator’s wedge' })).toBeChecked();
  await expect(theirs.getByRole('checkbox', { name: 'Flame’s wedge' })).not.toBeChecked();
  await expect(theirs.getByRole('checkbox', { name: 'Show the rays' })).not.toBeChecked();
  await other.close();
});

test('Condenser: the flame flickers, and is still when the system asks for reduced motion', async ({ page }) => {
  await openCondenser(page);
  await step(page, 'Flame').click();
  const picture = () => page.locator('.sp-rail canvas').evaluate((cv) => cv.toDataURL());
  const first = await picture();
  await expect.poll(async () => (await picture()) !== first).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  const still = await picture();
  await page.waitForTimeout(400);
  expect(await picture()).toBe(still);
});

const lens = (page) => page.getByRole('slider', { name: 'Lens to slit (mm)' });
const setLens = async (page, mm) => {
  const box = page.getByRole('spinbutton', { name: 'Lens to slit (mm)' });
  await box.fill(String(mm));
  await box.press('Enter');
};

test('Condenser: its step opens with its goal and the jaws, moves only the lens, and starts blurred', async ({ page }) => {
  await openCondenser(page);
  const jaws = page.getByRole('heading', { name: 'On the slit’s jaws' });
  await expect(jaws).toBeHidden();
  await step(page, 'Condenser').click();
  await expect(page.getByText('Put a sharp image of the flame on the slit, tall enough to cover it.')).toBeVisible();
  expect(await state(page, 'condenser')).toMatchObject({ step: 'condenser', image: 'blurred' });
  await expect(jaws).toBeVisible();
  await expect(lens(page)).toBeVisible();
  await expect(flame(page)).toBeHidden();
  await expect(condenserGrip(page)).toHaveCount(1);
  await expect(page.getByRole('checkbox', { name: 'Condenser’s wedge' })).toBeChecked();
  expect(await drawn(page)).toEqual(expect.arrayContaining(['flame', '25\u202Fmm lens', 'seen from the side']));
});

test('Condenser: Check names what is wrong with the image, then passes', async ({ page }) => {
  await openCondenser(page);
  await step(page, 'Condenser').click();
  const answer = page.getByRole('status', { name: 'Check' });
  const check = page.getByRole('button', { name: 'Check' });
  await check.click();
  await expect(answer).toHaveText(/^The image on the slit is blurred\. The collimator lens is filled, but/);
  await setLens(page, 75);
  await expect(answer).toHaveText('');
  await check.click();
  await expect(answer).toHaveText('The image is sharp, but too short to cover the slit.');
  await setLens(page, 149);
  await lens(page).press('ArrowRight');
  expect(await state(page, 'condenser')).toMatchObject({ lens: 150, image: 'sharp and covers the slit', collimatorLens: 'filled' });
  await check.click();
  await expect(answer).toHaveAttribute('data-ok', '');
});

test('Condenser: the foci are marked only while the rays show', async ({ page }) => {
  await openCondenser(page);
  await step(page, 'Condenser').click();
  const foci = async () => (await drawn(page)).filter((t) => t === 'F').length / 2; // each has its halo
  expect(await foci()).toBe(2);
  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  expect(await foci()).toBe(0);
  expect(await drawn(page)).toContain('25\u202Fmm lens');
});

test('Condenser: a reload and a share link restore the lens', async ({ page, browser }) => {
  await openCondenser(page);
  await step(page, 'Condenser').click();
  const b = await condenserGrip(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 50, b.y + b.height / 2, { steps: 5 }); // toward the flame
  await page.mouse.up();
  const url = await copyShareLink(page);
  const before = await state(page, 'condenser');
  expect(before.lens).toBeGreaterThan(110);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page, 'condenser')).toEqual(before);
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  expect(await state(theirs, 'condenser')).toEqual(before);
  await other.close();
});

const diameter = (page) => page.getByRole('slider', { name: 'Lens diameter (mm)' });
const setDiameter = async (page, mm) => {
  const box = page.getByRole('spinbutton', { name: 'Lens diameter (mm)' });
  await box.fill(String(mm));
  await box.press('Enter');
};

test('Condenser: the Lens width step has a diameter and a distance, no Check, and its rays start off', async ({ page }) => {
  await openCondenser(page);
  await page.getByRole('button', { name: 'Check' }).click();
  await step(page, 'Lens width').click();
  await expect(page.getByText('Find the narrowest lens that fills the collimator lens. Then move the lens and find it again.')).toBeVisible();
  await expect(page.getByText('The flame moves by itself to keep the image sharp.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Check' })).toBeHidden();
  await expect(page.getByRole('status', { name: 'Check' })).toBeHidden();
  await expect(diameter(page)).toBeVisible();
  await expect(lens(page)).toHaveCount(1);
  await expect(condenserGrip(page)).toHaveCount(1);
  expect(await state(page, 'condenser')).toMatchObject({ step: 'lensWidth', lensWidth: 'too narrow', image: 'sharp and covers the slit' });

  // Both widths and both rulers are there to compare.
  await setDiameter(page, 31);
  expect(await state(page, 'condenser')).toMatchObject({ lensDiameter: 31, lensPosition: 220, lensWidth: 'just wide enough' });
  expect(await drawn(page)).toEqual(expect.arrayContaining(['31\u202Fmm lens', '25\u202Fmm collimator lens', '200', '180']));
  await diameter(page).press('ArrowRight');
  await diameter(page).press('ArrowRight');
  expect(await state(page, 'condenser')).toMatchObject({ lensDiameter: 33, lensWidth: 'wider than needed' });

  const rays = page.getByRole('checkbox', { name: 'Show the rays' });
  await expect(rays).not.toBeChecked();
  expect(await drawn(page)).not.toContain('F');
  await rays.check();
  expect(await drawn(page)).toContain('F');
  // The rays are kept for each step.
  await step(page, 'Condenser').click();
  await expect(rays).toBeChecked();
  await rays.uncheck();
  await step(page, 'Lens width').click();
  await expect(rays).toBeChecked();
});

test('Condenser: dragging the lens in the Lens width step moves the flame too, and leaves the Condenser step’s lens alone', async ({ page }) => {
  await openCondenser(page);
  await step(page, 'Lens width').click();
  const rail = page.getByRole('img', { name: /^The rail/ });
  await expect(rail).toHaveAttribute('aria-label', /the flame 334 mm from the slit, the 15 mm lens 220 mm/);
  const b = await condenserGrip(page).boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2 - 600, b.y + b.height / 2, { steps: 8 });
  await page.mouse.up();
  expect(await state(page, 'condenser')).toMatchObject({ lens: 110, lensPosition: 350, image: 'sharp and covers the slit' });
  await expect(rail).toHaveAttribute('aria-label', /the flame 445 mm/);
});

test('Condenser: a Task’s unlock-all shows no Check in the Lens width step, and a Task can lock the distance and the step', async ({ page }) => {
  await openCondenser(page);
  await step(page, 'Lens width').click();
  await page.evaluate(() => {
    const { controls } = window.toolHost.instances[1];
    for (const id of controls.ids()) { controls.get(id).show(); controls.get(id).unlock(); }
    for (const id of ['step', 'lensPosition']) controls.get(id).lock();
  });
  await expect(page.getByRole('button', { name: 'Check' })).toBeHidden();
  await expect(lens(page)).toBeDisabled();
  await expect(diameter(page)).toBeEnabled();
  await expect(step(page, 'Tube')).toBeDisabled();
});

test('Condenser: a reload and a share link restore the Lens width step, each step’s rays included', async ({ page, browser }) => {
  await openCondenser(page);
  await step(page, 'Condenser').click();
  await page.getByRole('checkbox', { name: 'Show the rays' }).uncheck();
  await step(page, 'Lens width').click();
  await page.getByRole('checkbox', { name: 'Show the rays' }).check();
  await setDiameter(page, 42);
  await setLens(page, 300);
  const url = await copyShareLink(page);
  const before = await state(page, 'condenser');
  expect(before).toMatchObject({ step: 'lensWidth', lensDiameter: 42, lensPosition: 300, lensWidth: 'just wide enough', collimatorLens: 'filled' });
  const restored = async (p) => {
    expect(await state(p, 'condenser')).toEqual(before);
    await expect(p.getByRole('checkbox', { name: 'Show the rays' })).toBeChecked();
    await step(p, 'Condenser').click();
    await expect(p.getByRole('checkbox', { name: 'Show the rays' })).not.toBeChecked();
  };
  const other = await browser.newContext();
  const theirs = await other.newPage();
  await open(theirs, url);
  await restored(theirs);
  await other.close();
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('banner').getByRole('tab', { name: 'Condenser' }).click();
  await restored(page);
});
