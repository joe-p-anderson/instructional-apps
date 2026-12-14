import { test, expect } from '@playwright/test';

// Per-Tool panel layouts (side, strip, banner): the frame applies the Tool's layout in the
// Activity runner and in Standalone mode. tests/e2e/fixtures/layouts.html mounts the
// oscilloscope under any layout; the real pages show the oscilloscope's own (side).

const LAYOUTS = ['side', 'strip', 'banner'];
const fixture = (layout, page = 'activity') => `/tests/e2e/fixtures/layouts.html?layout=${layout}&page=${page}`;

async function openActivity(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.activityHost);
  await page.getByRole('textbox', { name: 'Your name' }).fill('Ada Lovelace');
  await page.getByRole('button', { name: 'Start' }).click();
}

async function openStandalone(page, url) {
  await page.goto(url);
  await page.waitForFunction(() => window.toolHost);
}

const part = (page, n) => page.getByRole('tabpanel', { name: new RegExp(`Part ${n}`) });
const box = (locator) => locator.evaluate((e) => {
  const r = e.getBoundingClientRect();
  return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height };
});

async function setNumber(scope, name, value) {
  const field = scope.getByRole('spinbutton', { name, exact: true });
  await field.fill(String(value));
  await field.press('Enter');
}

test('the oscilloscope declares the side layout, on its Activity and Standalone pages', async ({ page }) => {
  await openActivity(page, '/tools/oscilloscope/activities/phase-period-amplitude.html');
  await expect(page.locator('.fw-app')).toHaveClass(/\bfw-layout-side\b/);
  await openStandalone(page, '/tools/oscilloscope/');
  await expect(page.locator('.fw-app')).toHaveClass(/\bfw-layout-side\b/);
});

for (const layout of LAYOUTS) {
  test(`${layout}: the page fits 1366×768 with no page scroll and the current Task's Submit in view`, async ({ page }) => {
    await openActivity(page, fixture(layout));
    await expect(page.locator('.fw-app')).toHaveClass(new RegExp(`\\bfw-layout-${layout}\\b`));
    const noPageScroll = () => page.evaluate(() => {
      const s = document.scrollingElement;
      return s.scrollHeight <= innerHeight && s.scrollWidth <= innerWidth;
    });

    // Part 1 with the Hint showing, then Part 1's next Task, then Part 2.
    const p1 = part(page, 1);
    const submit11 = p1.getByRole('button', { name: 'Submit Task 1.1' });
    // Three different misses (an identical repeat would be refused, and not count).
    for (const dt of [0.1, 0.2, 0.3]) { await setNumber(p1, 'Δt (s)', dt); await submit11.click(); }
    await expect(p1.getByText(/Hint:/)).toBeVisible();
    expect(await noPageScroll()).toBe(true);
    await expect(submit11).toBeInViewport({ ratio: 1 });

    await setNumber(p1, 'Δt (s)', 0.5);
    await submit11.click();
    await expect(p1.getByRole('button', { name: 'Submit Task 1.2' })).toBeInViewport({ ratio: 1 });

    await page.getByRole('tab', { name: /Part 2/ }).click();
    expect(await noPageScroll()).toBe(true);
    await expect(part(page, 2).getByRole('button', { name: 'Submit Task 2.1' })).toBeInViewport({ ratio: 1 });
  });
}

const display = (scope) => scope.locator('.fw-displays');
const controls = (scope) => scope.locator('.fw-controls');
const tasks = (scope) => scope.locator('.fw-part-tasks');
const card = (scope, n) => scope.getByRole('region', { name: `Task ${n}` });
const BLUE = 'rgb(27, 79, 138)';

/** How many lines of text an element renders. */
const lines = (locator) => locator.evaluate((e) => {
  const range = document.createRange();
  range.selectNodeContents(e);
  return new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top))).size;
});

for (const layout of LAYOUTS) {
  test(`${layout}: each locked Task says, in at most two lines, which Task unlocks it`, async ({ page }) => {
    await openActivity(page, fixture(layout));
    const p1 = part(page, 1);
    for (const [n, previous] of [['1.2', '1.1'], ['1.3', '1.2']]) {
      const reason = card(p1, n).getByText(`Locked until Task ${previous} is done`);
      await expect(reason).toBeVisible();
      expect(await lines(reason)).toBeLessThanOrEqual(2);
    }
    await expect(card(p1, '1.1').getByText(/^Locked until/)).toBeHidden();
  });
}

test('side: Tasks in a 330 px column right of the Display; finished Tasks show title and result, locked ones one line why', async ({ page }) => {
  await openActivity(page, fixture('side'));
  const p1 = part(page, 1);
  const d = await box(display(p1));
  const t = await box(tasks(p1));
  expect(t.width).toBe(330);
  expect(t.left).toBeGreaterThanOrEqual(d.right);
  expect(t.top).toBeLessThanOrEqual(d.top);
  expect((await box(controls(p1))).right).toBeLessThanOrEqual(d.left);

  // The current Task is outlined in blue; the others are not.
  await expect(card(p1, '1.1')).toHaveCSS('border-top-color', BLUE);
  await expect(card(p1, '1.1')).toHaveCSS('border-top-style', 'solid');
  await expect(card(p1, '1.2')).not.toHaveCSS('border-top-color', BLUE);

  // Locked: the title and one line saying why, nothing else.
  const locked = card(p1, '1.3');
  await expect(locked.getByText('Locked until Task 1.2 is done')).toBeVisible();
  await expect(locked.locator('.fw-task-prompt')).toBeHidden();
  await expect(locked.locator('.fw-question')).toBeHidden();
  await expect(locked.getByRole('button', { name: 'Submit Task 1.3' })).toBeHidden();
  expect(await lines(locked.getByText('Locked until Task 1.2 is done'))).toBe(1);

  // Finished: the title and the result only.
  await setNumber(p1, 'Δt (s)', 0.5);
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
  const done = card(p1, '1.1');
  await expect(done).toHaveAttribute('data-status', 'passed');
  await expect(done.getByRole('status', { name: 'Task 1.1 feedback' })).toBeVisible();
  await expect(done.locator('.fw-task-prompt')).toBeHidden();
  await expect(card(p1, '1.2')).toHaveCSS('border-top-color', BLUE);
});

test('strip: Tasks in a row across the bottom, under Controls | Display', async ({ page }) => {
  await openActivity(page, fixture('strip'));
  const p1 = part(page, 1);
  const d = await box(display(p1));
  expect((await box(controls(p1))).right).toBeLessThanOrEqual(d.left);
  expect((await box(tasks(p1))).top).toBeGreaterThanOrEqual(d.bottom);
  const [a, b] = [await box(card(p1, '1.1')), await box(card(p1, '1.2'))];
  expect(b.top).toBe(a.top);
  expect(b.left).toBeGreaterThanOrEqual(a.right);
});

/** Full-width Display with the Controls' sections side by side below it. */
async function expectBannerTool(scope) {
  const panel = await box(scope);
  const d = await box(display(scope));
  expect(d.width).toBeGreaterThan(panel.width - 40);
  const c = await box(controls(scope));
  expect(c.top).toBeGreaterThanOrEqual(d.bottom);
  const sections = await scope.locator('.fw-controls > .fw-section').evaluateAll((els) => els.map((e) => {
    const r = e.getBoundingClientRect();
    return { top: r.top, left: r.left, right: r.right };
  }));
  expect(sections.length).toBeGreaterThan(1);
  for (let i = 1; i < sections.length; i++) {
    expect(sections[i].top).toBe(sections[0].top);
    expect(sections[i].left).toBeGreaterThanOrEqual(sections[i - 1].right - 1);
  }
}

test('banner: the current Task is a banner above a full-width Display; the others are compact steps', async ({ page }) => {
  await openActivity(page, fixture('banner'));
  const p1 = part(page, 1);
  await expectBannerTool(p1);
  expect((await box(tasks(p1))).bottom).toBeLessThanOrEqual((await box(display(p1))).top);

  const current = await box(card(p1, '1.1'));
  for (const n of ['1.2', '1.3']) {
    const step = card(p1, n);
    expect((await box(step)).width).toBeLessThan(current.width);
    expect((await box(step)).top).toBe(current.top);
    await expect(step.locator('.fw-task-prompt')).toBeHidden();
    await expect(step.locator('.fw-question')).toBeHidden();
  }
  await expect(card(p1, '1.1').locator('.fw-task-prompt')).toBeVisible();

  // Passing Task 1.1 makes Task 1.2 the banner.
  await setNumber(p1, 'Δt (s)', 0.5);
  await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(card(p1, '1.2').locator('.fw-task-prompt')).toBeVisible();
  await expect(card(p1, '1.1').locator('.fw-task-prompt')).toBeHidden();
});

test('banner in Standalone mode: full-width Display with the Controls in a strip below', async ({ page }) => {
  await openStandalone(page, fixture('banner', 'standalone'));
  await expect(page.locator('.fw-app')).toHaveClass(/\bfw-layout-banner\b/);
  await expectBannerTool(page.getByRole('tabpanel'));
  expect(await page.evaluate(() => document.scrollingElement.scrollHeight <= innerHeight)).toBe(true);
});

test('side in Standalone mode: Controls | Display, as before', async ({ page }) => {
  await openStandalone(page, fixture('side', 'standalone'));
  const panel = page.getByRole('tabpanel');
  const d = await box(display(panel));
  expect((await box(controls(panel))).right).toBeLessThanOrEqual(d.left);
  expect(d.right).toBeGreaterThan((await box(panel)).right - 40);
});

for (const layout of LAYOUTS) {
  test(`${layout}: each Part tab shows a progress badge, filled when the Part is complete`, async ({ page }) => {
    await openActivity(page, fixture(layout));
    // The badge shows "1/3"; the tab's accessible name says it in words, apart from the title.
    const tab1 = page.getByRole('tab', { name: /Part 1/ });
    await expect(tab1).toHaveAccessibleName('Part 1: Phase Shift (0 of 3 Tasks done)');
    await expect(page.getByRole('tab', { name: /Part 2/ })).toHaveAccessibleName(/^Part 2: Period and Amplitude \(0 of \d+ Tasks done\)$/);
    const badge = (text) => tab1.getByText(text, { exact: true });
    await expect(badge('0/3')).toBeVisible();
    const title = await box(tab1.getByText('Part 1: Phase Shift'));
    expect((await box(badge('0/3'))).left).toBeGreaterThan(title.right + 4);
    const empty = await badge('0/3').evaluate((e) => getComputedStyle(e).backgroundColor);

    const p1 = part(page, 1);
    await setNumber(p1, 'Δt (s)', 0.5);
    await p1.getByRole('button', { name: 'Submit Task 1.1' }).click();
    await expect(tab1).toHaveAccessibleName('Part 1: Phase Shift (1 of 3 Tasks done)');
    await expect(badge('1/3')).toHaveCSS('background-color', empty);

    await setNumber(p1, 'f (Hz)', 0.25);
    await p1.getByRole('button', { name: 'Submit Task 1.2' }).click();
    await p1.getByRole('textbox', { name: /difficult to measure/ }).fill('The traces must be lined up by eye.');
    await p1.getByRole('button', { name: 'Submit Task 1.3' }).click();
    await expect(tab1).toHaveAccessibleName('Part 1: Phase Shift (3 of 3 Tasks done)');
    await expect(badge('3/3')).toHaveCSS('background-color', 'rgb(42, 110, 42)');
  });
}

// ── The Controls bar: on a narrow frame a Tool's Controls move into a bar above its Display
// (ticket 16), whenever the Display beside the Controls column would be narrower than the
// Tool's minDisplayWidth. Every layout but banner. ──

const NARROW = { width: 683, height: 768 };
const controlsBar = (scope) => scope.getByRole('group', { name: 'Controls', exact: true });
const allToggle = (scope) => controlsBar(scope).getByRole('button', { name: /^Controls/ });
const groupToggle = (scope, name) => controlsBar(scope).getByRole('button', { name, exact: true });
const bar = (scope) => scope.getByRole('group', { name: 'Current Task' }); // the Task drawer's bar
const shownSections = (scope) => scope.locator('.fw-controls > .fw-section:visible');

test('side in Standalone mode: at 683 px the Controls move into the Controls bar; at 1366 the column is unchanged', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openStandalone(page, fixture('side', 'standalone'));
  const panel = page.getByRole('tabpanel');
  await expect(page.locator('.fw-app')).toHaveAttribute('data-tool-form', 'stacked');
  await expect(controlsBar(panel)).toBeVisible();
  await expect(allToggle(panel)).toHaveAttribute('aria-expanded', 'false');
  await expect(shownSections(panel)).toHaveCount(0);
  // The bar sits above the Display, which takes the whole width.
  const d = await box(display(panel));
  expect((await box(controlsBar(panel))).bottom).toBeLessThanOrEqual(d.top);
  expect(d.width).toBeGreaterThan(NARROW.width - 40);

  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('.fw-app')).toHaveAttribute('data-tool-form', 'beside');
  await expect(controlsBar(panel)).toBeHidden();
  expect((await box(controls(panel))).width).toBe(250);
  expect((await box(controls(panel))).right).toBeLessThanOrEqual((await box(display(panel))).left);
});

test('the Controls bar opens one group, some or all; Escape closes them, a click on the Display does not', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openStandalone(page, fixture('side', 'standalone'));
  const panel = page.getByRole('tabpanel');
  const groups = ['Parameters', 'Live Metrics', 'Legend'];
  for (const name of groups) await expect(groupToggle(panel, name)).toHaveAttribute('aria-pressed', 'false');

  // One group: only it is shown, over the top of the Display, which keeps its size.
  const before = await box(display(panel));
  await groupToggle(panel, 'Parameters').click();
  await expect(groupToggle(panel, 'Parameters')).toHaveAttribute('aria-pressed', 'true');
  await expect(shownSections(panel)).toHaveCount(1);
  await expect(panel.getByRole('spinbutton', { name: 'Δt (s)', exact: true })).toBeVisible();
  await expect(allToggle(panel)).toHaveAttribute('aria-expanded', 'true');
  await expect(allToggle(panel)).toHaveText(/1 of 3/);
  expect(await box(display(panel))).toEqual(before);
  expect((await box(controls(panel))).top).toBeGreaterThanOrEqual((await box(controlsBar(panel))).bottom);

  // Two groups, in their usual order.
  await groupToggle(panel, 'Legend').click();
  await expect(shownSections(panel)).toHaveCount(2);
  await expect(shownSections(panel).first()).toContainText('Parameters');
  await expect(allToggle(panel)).toHaveText(/2 of 3/);

  // A click on the Display closes nothing; Escape closes every group.
  await display(panel).click({ position: { x: 20, y: (await box(display(panel))).height - 20 } });
  await expect(shownSections(panel)).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(shownSections(panel)).toHaveCount(0);
  await expect(allToggle(panel)).toHaveAttribute('aria-expanded', 'false');
  await expect(allToggle(panel)).toHaveText(/^\W*Controls$/);

  // "Controls" opens every group, then closes them all.
  await allToggle(panel).click();
  await expect(shownSections(panel)).toHaveCount(3);
  for (const name of groups) await expect(groupToggle(panel, name)).toHaveAttribute('aria-pressed', 'true');
  await allToggle(panel).click();
  await expect(shownSections(panel)).toHaveCount(0);

  // Escape from inside an open group puts focus back on the bar.
  await groupToggle(panel, 'Parameters').click();
  await panel.getByRole('spinbutton', { name: 'Δt (s)', exact: true }).focus();
  await page.keyboard.press('Escape');
  await expect(shownSections(panel)).toHaveCount(0);
  await expect(groupToggle(panel, 'Parameters')).toBeFocused();
});

test('side with Tasks: narrowing goes Tasks column → Task drawer → Controls bar, and widening reverses it; no Tool is remounted', async ({ page }) => {
  await openActivity(page, fixture('side'));
  const app = page.locator('.fw-app');
  const p1 = part(page, 1);
  const forms = async () => [await app.getAttribute('data-side-form'), await app.getAttribute('data-tool-form')];
  const steps = [
    [1366, ['column', 'beside']], // 1366 − 330 − 250 ≥ 480
    [900, ['drawer', 'beside']], // 900 − 330 − 250 < 480, 900 − 250 ≥ 480
    [683, ['drawer', 'stacked']], // 683 − 250 < 480
  ];
  // A typed value in a Control, not yet committed, survives every switch.
  const dt = p1.getByRole('spinbutton', { name: 'Δt (s)', exact: true });
  await dt.fill('0.37');
  for (const [width, expected] of [...steps, ...steps.slice(0, -1).reverse()]) {
    await page.setViewportSize({ width, height: 768 });
    await expect.poll(forms, `at ${width} px`).toEqual(expected);
    await expect(controlsBar(p1)).toBeVisible({ visible: expected[1] === 'stacked' });
    if (expected[1] === 'stacked') {
      // The Task drawer bar first, then the Controls bar, then the Display.
      expect((await box(bar(p1))).bottom).toBeLessThanOrEqual((await box(controlsBar(p1))).top);
      expect((await box(controlsBar(p1))).bottom).toBeLessThanOrEqual((await box(display(p1))).top);
      await groupToggle(p1, 'Parameters').click();
    }
    await expect(dt).toHaveValue('0.37');
  }
});

test('the open groups are kept per Part while the page is open, and all closed after a reload', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openActivity(page, fixture('side'));
  const p1 = part(page, 1);
  await groupToggle(p1, 'Legend').click();
  await page.getByRole('tab', { name: /Part 2/ }).click();
  const p2 = part(page, 2);
  await expect(groupToggle(p2, 'Legend')).toHaveAttribute('aria-pressed', 'false');
  await groupToggle(p2, 'Parameters').click();
  await page.getByRole('tab', { name: /Part 1/ }).click();
  await expect(groupToggle(p1, 'Legend')).toHaveAttribute('aria-pressed', 'true');
  await expect(groupToggle(p1, 'Parameters')).toHaveAttribute('aria-pressed', 'false');
  await expect(shownSections(p1)).toHaveCount(1);

  await page.reload();
  await openActivity(page, fixture('side'));
  await expect(controlsBar(part(page, 1))).toBeVisible();
  await expect(shownSections(part(page, 1))).toHaveCount(0);
  await expect(groupToggle(part(page, 1), 'Legend')).toHaveAttribute('aria-pressed', 'false');
});

test('a Task that hides every Control in a group takes that group out of the Controls bar until a Task shows them', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openActivity(page, fixture('side') + '&hide=Va,f,Dt');
  const p1 = part(page, 1);
  await expect(controlsBar(p1)).toBeVisible();
  await expect(groupToggle(p1, 'Parameters')).toBeHidden();
  // Live Metrics keeps T and Pk-pk though Task 1.1 hides φ and Δt / T.
  await expect(groupToggle(p1, 'Live Metrics')).toBeVisible();
  await allToggle(p1).click();
  await expect(shownSections(p1)).toHaveCount(2);

  // Task 1.2 shows them again.
  await page.evaluate(() => window.activityHost.instances.phase.controls.get('Dt').set(0.5));
  await bar(p1).getByRole('button', { name: 'Submit Task 1.1' }).click();
  await expect(groupToggle(p1, 'Parameters')).toBeVisible();
  await expect(groupToggle(p1, 'Parameters')).toHaveAttribute('aria-pressed', 'false');
  await expect(allToggle(p1)).toHaveText(/2 of 3/);
});

test('strip: at 683 px the Controls move into the Controls bar and the Tasks row stays at the bottom', async ({ page }) => {
  await page.setViewportSize(NARROW);
  await openActivity(page, fixture('strip'));
  const p1 = part(page, 1);
  await expect(page.locator('.fw-app')).toHaveAttribute('data-tool-form', 'stacked');
  await expect(controlsBar(p1)).toBeVisible();
  const d = await box(display(p1));
  expect((await box(controlsBar(p1))).bottom).toBeLessThanOrEqual(d.top);
  expect((await box(tasks(p1))).top).toBeGreaterThanOrEqual(d.bottom);
  await expect(card(p1, '1.1')).toBeVisible();

  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(page.locator('.fw-app')).toHaveAttribute('data-tool-form', 'beside');
  await expect(controlsBar(p1)).toBeHidden();
});

test('banner is unchanged at every width: no Controls bar, the Controls strip below a full-width Display', async ({ page }) => {
  await openActivity(page, fixture('banner'));
  const p1 = part(page, 1);
  for (const width of [1366, 900, 683, 600]) {
    await page.setViewportSize({ width, height: 768 });
    await expect(page.locator('.fw-app')).not.toHaveAttribute('data-tool-form', /./);
    await expect(p1.locator('.fw-controls-bar')).toHaveCount(0);
    await expectBannerTool(p1);
  }
});
