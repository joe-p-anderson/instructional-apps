import { test, expect } from '@playwright/test';

// The aether Tool's Moving medium Mode: the Aether wind toggle and the lab-orientation dial
// (ticket 17). The physics of the wind is unit-tested on the engine (aetherDrift).

const MEDIUM = 1; // the Mode's index on the Standalone page

async function open(page) {
  await page.goto('/tools/aether/');
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Moving medium', exact: true }).click();
}

const call = (page, fn, arg) => page.evaluate(([src, i, a]) => {
  const tool = window.toolHost.instances[i];
  return new Function('tool', 'a', `return (${src})(tool, a);`)(tool, a);
}, [fn.toString(), MEDIUM, arg]);
const state = (page) => call(page, (tool) => tool.state.snapshot());

test('the aether wind is off by default; the toggle turns it on, which the State records', async ({ page }) => {
  await open(page);
  const wind = page.getByRole('button', { name: 'Aether wind' });
  await expect(wind).toHaveAttribute('aria-pressed', 'false');
  expect(await state(page)).toMatchObject({ wind: false, windAngle: 0 });
  await wind.click();
  await expect(wind).toHaveAttribute('aria-pressed', 'true');
  expect((await state(page)).wind).toBe(true);
});

test('the dial is a focusable slider that arrow keys turn in small steps, wrapping round', async ({ page }) => {
  await open(page);
  const dial = page.getByRole('slider', { name: /Earth.s motion/ });
  await dial.focus();
  await expect(dial).toBeFocused();
  await dial.press('ArrowUp');
  await dial.press('ArrowUp');
  expect((await state(page)).windAngle).toBe(10);
  await expect(dial).toHaveAttribute('aria-valuenow', '10');
  await expect(dial).toHaveAttribute('aria-valuetext', /.+/);
  await dial.press('ArrowDown');
  await dial.press('ArrowDown');
  await dial.press('ArrowDown');
  expect((await state(page)).windAngle).toBe(355);
});

test('dragging round the dial points Earth at the pointer: up on the dial is ψ = 90°', async ({ page }) => {
  await open(page);
  const box = await page.getByRole('slider', { name: /Earth.s motion/ }).boundingBox();
  const cx = box.x + box.width / 2; const cy = box.y + box.height / 2;
  await page.mouse.move(cx + box.width * 0.4, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - box.height * 0.4, { steps: 6 });
  await page.mouse.up();
  expect((await state(page)).windAngle).toBe(90);
});

test('locked, the dial and the toggle ignore the student; an Activity can still set them', async ({ page }) => {
  await open(page);
  await call(page, (tool) => { tool.controls.get('windAngle').lock(); tool.controls.get('wind').lock(); });
  const dial = page.getByRole('slider', { name: /Earth.s motion/ });
  await expect(dial).toHaveAttribute('aria-disabled', 'true');
  await dial.press('ArrowUp');
  const box = await dial.boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + 4);
  await expect(page.getByRole('button', { name: 'Aether wind' })).toBeDisabled();
  expect(await state(page)).toMatchObject({ wind: false, windAngle: 0 });
  await call(page, (tool) => { tool.controls.get('wind').set(true); tool.controls.get('windAngle').set(180); });
  expect(await state(page)).toMatchObject({ wind: true, windAngle: 180 });
});

test('serialize and restore carry the wind and its angle', async ({ page }) => {
  await open(page);
  await call(page, (tool) => { tool.controls.get('wind').set(true); tool.controls.get('windAngle').set(135); });
  const saved = await call(page, (tool) => tool.serialize());
  expect(saved).toMatchObject({ wind: true, windAngle: 135 });
  await call(page, (tool) => { tool.controls.get('wind').set(false); tool.controls.get('windAngle').set(0); });
  await call(page, (tool, s) => tool.restore(s), saved);
  expect(await state(page)).toMatchObject({ wind: true, windAngle: 135 });
  await expect(page.getByRole('slider', { name: /Earth.s motion/ })).toHaveAttribute('aria-valuenow', '135');
});

