import { test, expect } from '@playwright/test';

// Michelson–Morley Mode's slab, turned by dragging it: it follows the pointer and snaps to the
// nearest of the 16 marks on release, drawing fresh noise only on arriving at a different mark.
// The drag is locked with Next mark (the prediction Task in the Activity).

const MM = 3; // the Standalone page's Mode order: interference, medium, fizeau, mm

const state = (page) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), MM);
const shot = (page, display) => page.evaluate(([i, d]) => window.toolHost.instances[i].displays.find((x) => x.id === d).snapshot(),
  [MM, display]);
/** A short hash of the slab canvas's pixels, so a failed comparison prints a number, not an image. */
const pixels = (scope) => scope.locator('[data-display="slab"] canvas').evaluate((c) => {
  let h = 0;
  for (const ch of c.toDataURL()) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0;
  return h;
});

/**
 * Presses on the slab `radius` px right of its middle and moves round its middle by `degrees`
 * (counterclockwise), releasing unless `release` is false. The pointer turns about the canvas's
 * middle, close enough to the slab's centre for these angles.
 */
async function turnSlab(page, scope, degrees, { radius = 90, release = true } = {}) {
  const box = await scope.locator('[data-display="slab"] canvas').boundingBox();
  const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
  const at = (d) => [cx + radius * Math.cos((d * Math.PI) / 180), cy - radius * Math.sin((d * Math.PI) / 180)];
  await page.mouse.move(...at(0));
  await page.mouse.down();
  for (let k = 1; k <= 10; k += 1) await page.mouse.move(...at((degrees * k) / 10));
  if (release) await page.mouse.up();
}

async function openStandalone(page) {
  await page.goto('/tools/aether/');
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Michelson–Morley', exact: true }).click();
  return page.locator('[data-mode="mm"]');
}

test('dragging the slab turns it with the pointer, and on release it snaps to the nearest mark', async ({ page }) => {
  const mm = await openStandalone(page);
  const before = await pixels(mm);
  await turnSlab(page, mm, 90, { release: false });
  expect(await pixels(mm)).not.toBe(before); // the slab follows the pointer
  expect(await state(page)).toMatchObject({ mark: 1, theta: 0 }); // State moves only on release
  await page.mouse.up();
  expect(await state(page)).toMatchObject({ mark: 5, theta: 90 });

  await turnSlab(page, mm, -135);
  expect(await state(page)).toMatchObject({ mark: 15, theta: 315 });
});

test('releasing on a different mark draws fresh noise; releasing on the same mark does not', async ({ page }) => {
  const mm = await openStandalone(page);
  const start = await shot(page, 'eyepiece');
  await turnSlab(page, mm, 8);
  expect(await state(page)).toMatchObject({ mark: 1 });
  expect(await shot(page, 'eyepiece')).toBe(start);

  await turnSlab(page, mm, 22.5);
  expect(await state(page)).toMatchObject({ mark: 2 });
  expect(await shot(page, 'eyepiece')).not.toBe(start); // nature has no shift: only the noise moves it
});

test('Record and Copy CSV take the mark the slab was dragged to', async ({ page }) => {
  const mm = await openStandalone(page);
  await turnSlab(page, mm, 45);
  await mm.getByRole('button', { name: 'Record' }).click();
  await expect(mm.locator('.ae-readings tbody tr td')).toHaveText(['1', '3', '45.0', /^−?\d+\.\d{3}$/]); // #, mark, θ, reading
  expect((await state(page)).readings).toBe(1);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await mm.getByRole('button', { name: 'Copy CSV' }).click();
  await page.waitForFunction(async () => (await navigator.clipboard.readText()) !== '');
  const lines = (await page.evaluate(() => navigator.clipboard.readText())).split(/\r?\n/);
  expect(lines[2]).toMatch(/^3,45,-?\d/);
});

test('in the Activity the slab cannot be dragged until the prediction Task unlocks Next mark', async ({ page }) => {
  await page.goto('/tools/aether/activities/aether-experiments.html');
  await page.waitForFunction(() => window.activityHost);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('tab', { name: /Part 3: Michelson–Morley/ }).click();
  const part = page.getByRole('tabpanel', { name: /Part 3: Michelson–Morley/ });
  await expect(part.getByRole('button', { name: 'Next mark' })).toBeDisabled();

  const locked = await pixels(part);
  await turnSlab(page, part, 90, { release: false });
  expect(await pixels(part)).toBe(locked);
  await page.mouse.up();
  expect(await pixels(part)).toBe(locked);

  const models = ['Stationary aether, no drag (strawman)', 'Total drag by all matter (strawman)',
    'Fresnel partial drag', 'Lorentz (contraction + Fresnel drag) / Einstein'];
  const k = ['1', '0', '1', '0'];
  for (const [i, label] of models.entries()) await part.getByRole('textbox', { name: `Your M–M shift, ${label}` }).fill(k[i]);
  await part.getByRole('button', { name: 'Submit Task 3.1' }).click();
  await expect(part.getByRole('button', { name: 'Next mark' })).toBeEnabled();
  await turnSlab(page, part, 90);
  expect(await pixels(part)).not.toBe(locked);
});
