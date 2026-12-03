import { test, expect } from '@playwright/test';

// The Interference Mode's two eyepiece views: Microscope (the magnified straight fringes, the
// crosshair and the micrometer drum) and Full pattern (the whole bullseye, for looking only).

const PAGE = '/tools/aether/';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
}

const interference = (page) => page.locator('[data-mode="interference"]');
const state = (page) => page.evaluate(() => window.toolHost.instances[0].state.snapshot());
const eyepieceShot = (page) => page.evaluate(() => window.toolHost.instances[0].displays.find((d) => d.id === 'eyepiece').snapshot());

test('the eyepiece opens on Microscope; Full pattern shows the bullseye and hides the drum, which keeps its reading', async ({ page }) => {
  await open(page);
  const mode = interference(page);
  const microscope = mode.getByRole('button', { name: 'Microscope', exact: true });
  const full = mode.getByRole('button', { name: 'Full pattern', exact: true });
  await expect(microscope).toHaveAttribute('aria-pressed', 'true');
  await expect(full).toHaveAttribute('aria-pressed', 'false');
  expect(await state(page)).toMatchObject({ view: 'microscope' });
  await expect(mode.locator('.ae-drum')).toBeVisible();

  await page.evaluate(() => window.toolHost.instances[0].controls.get('drum').set(0.37));
  const microShot = await eyepieceShot(page);
  await full.click();
  await expect(full).toHaveAttribute('aria-pressed', 'true');
  expect(await state(page)).toMatchObject({ view: 'full', reading: 0.37 });
  await expect(mode.locator('.ae-drum')).toBeHidden();
  expect(await eyepieceShot(page)).not.toBe(microShot);

  await microscope.click();
  await expect(mode.locator('.ae-drum')).toBeVisible();
  expect(await state(page)).toMatchObject({ view: 'microscope', reading: 0.37 });
  expect(await eyepieceShot(page)).toBe(microShot);
});

test('the view is saved and restored, and a Setup can open the Mode on the Full pattern', async ({ page }) => {
  await open(page);
  const inst = 'window.toolHost.instances[0]';
  await interference(page).getByRole('button', { name: 'Full pattern', exact: true }).click();
  const saved = await page.evaluate(`${inst}.serialize()`);
  expect(saved).toMatchObject({ view: 'full' });
  await page.evaluate(`${inst}.restore({ view: 'microscope' })`);
  expect(await state(page)).toMatchObject({ view: 'microscope' });
  await page.evaluate(`${inst}.restore({ view: 'sideways' })`); // not a view: ignored
  expect(await state(page)).toMatchObject({ view: 'microscope' });

  const fromSetup = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/aether/aether.js');
    const box = document.createElement('div');
    document.body.append(box);
    const instance = tool.mount(box, 'interference', { view: 'full' });
    const view = instance.state.snapshot().view;
    const described = instance.state.describe().view;
    instance.destroy();
    return { view, described };
  });
  expect(fromSetup.view).toBe('full');
  expect(fromSetup.described).toMatchObject({ label: 'Eyepiece view' });
});
