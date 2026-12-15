import { test, expect } from '@playwright/test';
import { copyShareLink } from './helpers/share-link.js';

// The Electron Diffraction Tool's Standalone page. The physics is the engine's
// (tests/unit/electron-diffraction/engine.test.js); this checks the wiring only.

const PAGE = '/tools/electron-diffraction/';
const MODES = ['davisson-germer', 'transmission', 'tem'];
const SETUP_KEYS = ['V', 'azimuth', 'phi', 'sweepFrom', 'sweepTo'];

async function open(page, url = PAGE) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const state = (page, mode = 'davisson-germer') => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MODES.indexOf(mode));
const panel = (page, mode = 'davisson-germer') => page.locator(`[data-mode="${mode}"]`);
const modeTabs = (page) => page.locator('.fw-tabs').getByRole('tab');

test('the Standalone page opens on the Davisson–Germer Mode, with the apparatus, the meter and the layer waves open', async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle('Electron Diffraction');
  await expect(modeTabs(page)).toHaveText(['Davisson–Germer', 'Transmission', 'TEM']);
  expect(await page.evaluate(() => window.toolHost.modes.map((m) => m.id))).toEqual(MODES);
  const dg = panel(page);
  await expect(dg.locator('[data-display="apparatus"]')).toBeVisible();
  await expect(dg.getByRole('meter', { name: /Collector current/ })).toBeVisible();
  await expect(dg.getByRole('button', { name: 'Waves from each layer' })).toHaveAttribute('aria-expanded', 'true');
  await expect(dg.getByRole('img', { name: /Waves from 4 layers/ })).toBeVisible();
  // D is given; λ never shown.
  await expect(dg).toContainText('0.215');
  await expect(dg).not.toContainText('λ');
  const s = await state(page);
  expect(s).toMatchObject({ mode: 'davisson-germer', V: 54, azimuth: 0, sweepFrom: 20, sweepTo: 90 });
  expect(typeof s.current).toBe('number');
  // In Standalone mode the azimuth Controls are there.
  await expect(dg.getByRole('button', { name: 'Sweep azimuth' })).toBeVisible();
});

test('the angle Control moves the collector, and the layer waves minimize', async ({ page }) => {
  await open(page);
  const dg = panel(page);
  await dg.getByRole('spinbutton', { name: 'Angle φ (°)' }).fill('51');
  await dg.getByRole('spinbutton', { name: 'Angle φ (°)' }).press('Enter');
  expect((await state(page)).phi).toBe(51);
  await expect(dg.getByRole('img', { name: /collector at 51\.0 degrees/ })).toBeAttached();
  await dg.getByRole('button', { name: 'Waves from each layer' }).click();
  await expect(dg.getByRole('button', { name: 'Waves from each layer' })).toHaveAttribute('aria-expanded', 'false');
});

test('Sweep locks the Setup, swings the arm from stop to stop and records nothing', async ({ page }) => {
  await open(page);
  const dg = panel(page);
  const from = dg.getByRole('spinbutton', { name: 'Sweep from (°)' });
  await from.fill('40');
  await from.press('Enter');
  const to = dg.getByRole('spinbutton', { name: 'Sweep to (°)' });
  await to.fill('42'); // under 5° from the other stop: that one is pushed back to 37
  await to.press('Enter');
  expect(await state(page)).toMatchObject({ sweepFrom: 37, sweepTo: 42 });
  await dg.getByRole('button', { name: 'Sweep', exact: true }).click();
  await expect(dg.getByRole('button', { name: 'Stop: Sweep' })).toBeVisible();
  await expect(dg.getByRole('spinbutton', { name: 'Voltage V (V)' })).toBeDisabled();
  await expect(dg.getByRole('button', { name: 'Sweep azimuth' })).toBeDisabled();
  await expect(dg.getByRole('button', { name: 'Sweep', exact: true })).toBeVisible({ timeout: 6000 });
  await expect(dg.getByRole('spinbutton', { name: 'Voltage V (V)' })).toBeEnabled();
  expect((await state(page)).phi).toBe(42);
});

test('a Sweep stop refuses a value that is not a number', async ({ page }) => {
  await open(page);
  const set = (key, v) => page.evaluate(([k, x]) => window.toolHost.instances[0].controls.get(k).set(x), [key, v]);
  await set('sweepFrom', 40);
  await set('sweepTo', 60);
  for (const bad of ['', '  ', null, true, false, 'forty', [], '1e']) {
    await set('sweepFrom', bad);
    await set('sweepTo', bad);
  }
  expect(await state(page)).toMatchObject({ sweepFrom: 40, sweepTo: 60 });
  await expect(panel(page).getByRole('spinbutton', { name: 'Sweep from (°)' })).toHaveValue('40');
  await set('sweepFrom', '45');
  expect((await state(page)).sweepFrom).toBe(45);
});

test('a share link carries only the Setup keys and restores them', async ({ page }) => {
  await open(page);
  const dg = panel(page);
  const volts = dg.getByRole('spinbutton', { name: 'Voltage V (V)' });
  await volts.fill('65');
  await volts.press('Enter');
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared.mode).toBe('davisson-germer');
  expect(Object.keys(shared.state).sort()).toEqual(SETUP_KEYS);
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect((await state(page)).V).toBe(65);
});

test('the Transmission Mode shows one Flake and its spots; a spot is picked by keyboard, and a share link restores the pick', async ({ page }) => {
  await open(page);
  await modeTabs(page).filter({ hasText: 'Transmission' }).click();
  const tr = panel(page, 'transmission');
  await expect(tr.locator('[data-display="flake"] canvas')).toBeVisible();
  await expect(tr.locator('[data-display="detector"] canvas')).toBeVisible();
  await expect(tr).toContainText('very thin');
  for (const absent of ['λ', 'θ', 'ruler']) await expect(tr).not.toContainText(absent);
  expect(await state(page, 'transmission')).toEqual({ mode: 'transmission', V: 3, rotation: 0, flakes: 1, reflection: '10', spot: 0 });
  // The arrow keys move around a ring and out to the next one; the live region names the planes.
  const detector = tr.getByRole('application', { name: /Detector/ });
  await detector.focus();
  await detector.press('ArrowUp');
  await detector.press('ArrowLeft');
  await detector.press('ArrowLeft');
  expect(await state(page, 'transmission')).toMatchObject({ reflection: '11', spot: 2 });
  await expect(tr.locator('[aria-live="polite"]')).toHaveText(/\(11\).*0\.123 nm apart/);
  const rotation = tr.getByRole('spinbutton', { name: 'Rotation (°)' });
  await rotation.fill('40');
  await rotation.press('Enter');
  const volts = tr.getByRole('spinbutton', { name: 'Voltage V (kV)' });
  await volts.fill('4.5');
  await volts.press('Enter');
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared).toEqual({ mode: 'transmission', state: { V: 4.5, rotation: 40, flakes: 1, reflection: '11', spot: 2 } });
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect(await state(page, 'transmission')).toEqual({ mode: 'transmission', V: 4.5, rotation: 40, flakes: 1, reflection: '11', spot: 2 });
});

test('the Transmission Mode\'s Flakes step up to 1000 and stay responsive; the picked ring and the side view follow the pick', async ({ page }) => {
  await open(page);
  await modeTabs(page).filter({ hasText: 'Transmission' }).click();
  const tr = panel(page, 'transmission');
  const side = tr.getByRole('img', { name: /Side view/ });
  await expect(side).toBeVisible();
  await expect(tr.locator('[data-display="side"]')).toContainText('angles exaggerated');
  await expect(tr).toContainText('Brightness is rescaled for each number of Flakes');
  const count = tr.getByRole('group', { name: 'Number of Flakes' });
  await expect(count.getByRole('button')).toHaveText(['1', '3', '10', '100', '1000']);
  await count.getByRole('button', { name: '1000' }).click();
  await expect(count.getByRole('button', { name: '1000' })).toHaveAttribute('aria-pressed', 'true');
  expect(await state(page, 'transmission')).toMatchObject({ flakes: 1000 });
  await expect(tr.locator('[aria-live="polite"]')).toHaveText(/whole \(10\) ring/);
  // Turning the selected Flake at 1000 Flakes keeps up: about a frame per step.
  const ms = await page.evaluate(async (i) => {
    const rotation = window.toolHost.instances[i].controls.get('rotation');
    const frame = () => new Promise((done) => requestAnimationFrame(() => done()));
    await frame();
    const t0 = performance.now();
    for (let r = 1; r <= 30; r++) { rotation.set(r); await frame(); }
    return (performance.now() - t0) / 30;
  }, MODES.indexOf('transmission'));
  expect(ms).toBeLessThan(100);
  // The side view follows the picked reflection.
  const detector = tr.getByRole('application', { name: /Detector/ });
  await detector.focus();
  await detector.press('ArrowUp');
  await expect(side).toHaveAttribute('aria-label', /\(11\) planes/);
  const url = await copyShareLink(page);
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect(await state(page, 'transmission')).toEqual({ mode: 'transmission', V: 3, rotation: 30, flakes: 1000, reflection: '11', spot: 0 });
});

test('the TEM Mode: the pattern stays in view, the aperture and the Display tabs change what is shown, and a share link restores the aperture and Show atoms', async ({ page }) => {
  await open(page);
  await modeTabs(page).filter({ hasText: 'TEM' }).click();
  const tem = panel(page, 'tem');
  await expect(tem).toContainText('200 kV');
  await expect(tem).toContainText('ideal');
  await expect(tem).toContainText('absorbing');
  const pattern = tem.locator('[data-display="pattern"]');
  await expect(pattern).toContainText('Diffraction pattern');
  await expect(pattern).toContainText('in the back focal plane');
  const s = await state(page, 'tem');
  expect(s).toMatchObject({ mode: 'tem', apertureR: 0, apertureTheta: 0, apertureRadius: 16, showAtoms: false });
  const image = tem.getByRole('img', { name: /^Image/ });
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute('aria-label', /central beam and the \(10\) beams/);
  // A preset aperture changes the image and what the pattern shows.
  await tem.getByRole('radio', { name: 'Central beam only' }).check();
  expect((await state(page, 'tem')).apertureRadius).toBe(6.4);
  await expect(image).toHaveAttribute('aria-label', /central beam only: uniform/);
  await tem.getByRole('radio', { name: '+ (11)' }).check();
  expect((await state(page, 'tem')).apertureRadius).toBe(22);
  await tem.getByRole('checkbox', { name: 'Show atoms' }).check();
  expect((await state(page, 'tem')).showAtoms).toBe(true);
  // The Display tabs: Ray diagram beside the pattern, which stays in view.
  await tem.getByRole('tab', { name: 'Ray diagram' }).click();
  const ray = tem.getByRole('img', { name: /^Ray diagram/ });
  await expect(ray).toBeVisible();
  await expect(image).not.toBeVisible();
  await expect(pattern).toBeVisible();
  await expect(tem.locator('[data-display="ray"]')).toContainText('11.8');
  await expect(tem.locator('[data-display="ray"]')).toContainText('0.57°');
  await expect(tem.locator('[data-display="ray"]')).toContainText('central + (10) + (11)');
  await tem.getByRole('radio', { name: 'Central beam only' }).check();
  await expect(tem.locator('[data-display="ray"]')).toContainText('Through the aperture: central');
  await expect(tem.locator('[data-display="ray"] [data-stopped]')).toHaveCount(4);
  await tem.getByRole('radio', { name: '+ (11)' }).check();
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared).toEqual({ mode: 'tem', state: { apertureR: 0, apertureTheta: 0, apertureRadius: 22, showAtoms: true, magnification: 'high', panelV: 200, corrector: false } });
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect(await state(page, 'tem')).toMatchObject({ apertureRadius: 22, showAtoms: true });
  await expect(panel(page, 'tem').getByRole('radio', { name: '+ (11)' })).toBeChecked();
});

test('the TEM Mode, Standalone only: off-centre presets, the manual aperture and dragging stay in step; low magnification; a share link restores them', async ({ page }) => {
  await open(page);
  await modeTabs(page).filter({ hasText: 'TEM' }).click();
  const tem = panel(page, 'tem');
  const image = tem.getByRole('img', { name: /^Image/ });
  const ray = tem.locator('[data-display="ray"]');
  const number = (name) => tem.getByRole('spinbutton', { name, exact: true });
  // One (10) beam only: dark field. The sliders follow, and the ray diagram passes only that beam.
  await tem.getByRole('radio', { name: 'One (10) beam only' }).check();
  expect(await state(page, 'tem')).toMatchObject({ apertureR: 11.8, apertureTheta: 8, apertureRadius: 1.5 });
  await expect(number('Centre r (mrad)')).toHaveValue('11.8');
  await expect(number('Centre θ (°)')).toHaveValue('8');
  await expect(number('Radius (mrad)')).toHaveValue('1.5');
  await expect(tem.getByRole('radio', { name: '+ (10)' })).not.toBeChecked();
  await expect(tem).toContainText('Dark field: screen brightened');
  await expect(ray).toContainText('Through the aperture: 1 of 6 (10) from Flake 1');
  await expect(ray.locator('[data-passed="10"]')).not.toHaveCount(0);
  await expect(ray.locator('[data-passed="0"]')).toHaveCount(0);
  // Central + one (10) beam: line fringes in Flake 1.
  await tem.getByRole('radio', { name: 'Central + one (10) beam' }).check();
  await expect(ray).toContainText('Through the aperture: central + 1 of 6 (10) from Flake 1');
  await expect(ray.locator('[data-passed="0"]')).not.toHaveCount(0);
  await expect(image).toHaveAttribute('aria-label', /line fringes/);
  // The manual Controls move the aperture, and its handle on the pattern.
  const handle = tem.getByRole('group', { name: 'Aperture position' });
  await number('Centre r (mrad)').fill('20');
  await number('Centre r (mrad)').press('Enter');
  await number('Centre θ (°)').fill('90');
  await number('Centre θ (°)').press('Enter');
  expect(await state(page, 'tem')).toMatchObject({ apertureR: 20, apertureTheta: 90 });
  await expect(handle).toContainText('x = 0.0 mrad, y = 20.0 mrad');
  await expect(tem.getByRole('radio', { name: 'Central + one (10) beam' })).not.toBeChecked();
  // The keyboard moves the handle, and the sliders follow.
  await handle.focus();
  await page.keyboard.press('ArrowDown');
  expect((await state(page, 'tem')).apertureR).toBeCloseTo(19.5, 5);
  await expect(number('Centre r (mrad)')).toHaveValue('19.5');
  // A drag on the pattern: the aperture goes back to the centre.
  const box = await handle.boundingBox();
  const patternBox = await tem.locator('[data-display="pattern"] .ed-tem-body').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(patternBox.x + patternBox.width / 2 + 20, patternBox.y + patternBox.height / 2, { steps: 4 });
  await page.mouse.move(patternBox.x + patternBox.width / 2, patternBox.y + patternBox.height / 2, { steps: 4 });
  await page.mouse.up();
  const dragged = await state(page, 'tem');
  expect(dragged.apertureR).toBeLessThan(1);
  await expect(number('Centre r (mrad)')).toHaveValue(dragged.apertureR.toFixed(1));
  // Low magnification: a mosaic of Flakes, and Show atoms is unavailable.
  await tem.getByRole('radio', { name: 'One (10) beam only' }).check();
  await tem.getByRole('radio', { name: /^Low/ }).check();
  expect((await state(page, 'tem')).magnification).toBe('low');
  await expect(tem.getByRole('checkbox', { name: 'Show atoms' })).toBeDisabled();
  await expect(image).toHaveAttribute('aria-label', /low magnification.*only the Flakes diffracting into the aperture light up/);
  await expect(tem).toContainText('20 nm');
  // The share link carries the aperture and the magnification, and restores them.
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared).toEqual({ mode: 'tem', state: { apertureR: 11.8, apertureTheta: 8, apertureRadius: 1.5, showAtoms: false, magnification: 'low', panelV: 200, corrector: false } });
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect(await state(page, 'tem')).toMatchObject({ apertureR: 11.8, apertureTheta: 8, apertureRadius: 1.5, magnification: 'low' });
  await expect(panel(page, 'tem').getByRole('radio', { name: 'One (10) beam only' })).toBeChecked();
  await expect(panel(page, 'tem').getByRole('radio', { name: /^Low/ })).toBeChecked();
});

test('the TEM Mode\'s resolution panel: minimized at first under the rays, with its own V and corrector, and it never changes the image', async ({ page }) => {
  await open(page);
  await modeTabs(page).filter({ hasText: 'TEM' }).click();
  const tem = panel(page, 'tem');
  // The image's pixels, once its frame has been painted.
  const imageNow = () => page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done));
    return document.querySelector('[data-mode="tem"] [data-display="image"] canvas').toDataURL();
  });
  await expect(tem.getByRole('img', { name: /^Image/ })).toBeVisible();
  const before = await imageNow();
  await tem.getByRole('tab', { name: 'Ray diagram' }).click();
  const ray = tem.locator('[data-display="ray"]');
  const res = ray.locator('[data-display="resolution"]');
  const bar = res.getByRole('button', { name: /Resolution of a real lens/ });
  await expect(bar).toHaveAttribute('aria-expanded', 'false');
  await expect(res).toContainText('Does not change the image');
  await expect(res.getByRole('slider', { name: /V/ })).not.toBeVisible();
  await bar.click();
  await expect(bar).toHaveAttribute('aria-expanded', 'true');
  await expect(tem.getByRole('img', { name: /^Ray diagram/ })).toBeVisible();
  const plot = res.getByRole('img', { name: /Resolution against aperture angle/ });
  await expect(plot).toBeVisible();
  await expect(plot).toContainText('0.213');
  await expect(plot).toContainText('0.123');
  // 200 kV: λ 2.51 pm relativistic, 2.74 pm Newtonian; best 0.232 nm near 7.7 mrad, so (10) is not resolved.
  await expect(res).toContainText(/2\.51\s*pm relativistic/);
  await expect(res).toContainText(/2\.74\s*pm Newtonian/);
  await expect(res).toContainText(/Best 0\.232\s*nm at 7\.7\s*mrad/);
  await expect(res).toContainText(/\(10\) not resolved/);
  await res.getByRole('checkbox', { name: 'Aberration corrector' }).check();
  await expect(res).toContainText(/Best 0\.124\s*nm at 17\s*mrad/);
  await expect(res).toContainText(/\(10\) resolved/);
  expect(await state(page, 'tem')).toMatchObject({ panelV: 200, corrector: true });
  await res.locator('input[type="number"]').fill('300');
  await res.locator('input[type="number"]').press('Enter');
  await expect.poll(async () => (await state(page, 'tem')).panelV).toBe(300);
  await expect(res).toContainText(/\(11\) resolved/);
  // The image keeps an ideal lens, and the page says so.
  await expect(res).toContainText('ideal lens');
  await tem.getByRole('tab', { name: 'Image' }).click();
  expect(await imageNow() === before, 'the image is unchanged').toBe(true);
  expect(await state(page, 'tem')).toMatchObject({ apertureR: 0, apertureRadius: 16 });
  // The panel is a Revealable layer: hiding it hides the panel.
  await page.evaluate(() => window.toolHost.instances[2].controls.get('resolution').hide());
  await tem.getByRole('tab', { name: 'Ray diagram' }).click();
  await expect(res).toBeHidden();
});

test('the TEM Mode\'s resolution panel V and corrector are saved: a reload and a share link restore them, and unreadable values are ignored', async ({ page }) => {
  await open(page);
  await modeTabs(page).filter({ hasText: 'TEM' }).click();
  const set = (key, v) => page.evaluate(([k, x]) => window.toolHost.instances[2].controls.get(k).set(x), [key, v]);
  await set('panelV', 120);
  await set('corrector', true);
  expect(await state(page, 'tem')).toMatchObject({ panelV: 120, corrector: true });
  // A reload restores them from the autosave.
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page, 'tem')).toMatchObject({ panelV: 120, corrector: true });
  // A share link carries them.
  await modeTabs(page).filter({ hasText: 'TEM' }).click();
  const url = await copyShareLink(page);
  const shared = JSON.parse(Buffer.from(url.split('#s=')[1], 'base64url').toString('utf8'));
  expect(shared.state).toMatchObject({ panelV: 120, corrector: true });
  await page.evaluate(() => localStorage.clear());
  await open(page, url);
  expect(await state(page, 'tem')).toMatchObject({ panelV: 120, corrector: true });
  // restore() ignores what it can't read.
  const after = await page.evaluate(() => {
    const tem = window.toolHost.instances[2];
    tem.restore({ panelV: 'lots', corrector: 'yes' });
    const a = tem.state.snapshot();
    tem.restore({ panelV: 900, corrector: 1 });
    const b = tem.state.snapshot();
    tem.restore({ panelV: '75', corrector: false });
    return [a, b, tem.state.snapshot()];
  });
  expect(after[0]).toMatchObject({ panelV: 120, corrector: true });
  expect(after[1]).toMatchObject({ panelV: 120, corrector: true });
  expect(after[2]).toMatchObject({ panelV: 75, corrector: false });
});
