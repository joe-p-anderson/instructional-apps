import { test, expect } from '@playwright/test';

// Junction Mode's join timeline (ticket 07): the slabs apart, Join, then play or scrub τ.

const PAGE = '/tools/semiconductors/';
const JUNCTION = 2;

async function openJunction(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Junction' }).click();
}
const junction = (page) => page.locator('[data-mode="junction"]');
const state = (page) => page.evaluate((i) => window.toolHost.instances[i].state.snapshot(), JUNCTION);
const restore = (page, saved) => page.evaluate(([i, s]) => window.toolHost.instances[i].restore(s), [JUNCTION, saved]);
const geometry = (page) => page.evaluate((i) => window.toolHost.instances[i].displays.map((d) => d.geometry()), JUNCTION);
const joinBtn = (page) => junction(page).getByRole('button', { name: 'Join', exact: true });
const playBtn = (page) => junction(page).getByRole('button', { name: 'Play the join' });
const scrubber = (page) => junction(page).getByRole('slider', { name: 'Time since joining τ', exact: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('Junction State publishes joined and τ, each described; by default the junction is joined at τ = 1', async ({ page }) => {
  await openJunction(page);
  const { s, info, ids, keys } = await page.evaluate(async (i) => {
    const m = window.toolHost.instances[i];
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    return { s: m.state.snapshot(), info: m.state.describe(), ids: m.controls.ids(),
      keys: tool.modes.find((x) => x.id === 'junction').setupKeys };
  }, JUNCTION);
  expect(s).toMatchObject({ joined: true, tau: 1, netFlow: 0 });
  expect(info.joined.label).toBeTruthy();
  expect(info.tau.label).toBeTruthy();
  expect(ids).toEqual(expect.arrayContaining(['join', 'play', 'tau']));
  expect(keys).toEqual(expect.arrayContaining(['joined', 'tau']));
});

test('a Setup with the slabs apart: two flat Bulk slabs with a gap, water tables at different heights, the timeline disabled', async ({ page }) => {
  await openJunction(page);
  await restore(page, { joined: false });
  const s = await state(page);
  expect(s).toMatchObject({ joined: false, tau: 0, barrier: 0, netFlow: 0, depletionWidth: 0 });
  const [band] = await geometry(page);
  expect(band.gap[1]).toBeGreaterThan(band.gap[0]);
  expect(band.gap[0] < band.junction && band.junction < band.gap[1]).toBe(true);
  expect(band.water.n).toBeLessThan(band.water.p); // the n side's water table is higher (smaller y)
  const c = band.slab.bands.find((b) => b.id === 'conduction');
  expect(c.top).toBeCloseTo(c.topRight, 6); // flat, aligned
  await expect(playBtn(page)).toBeDisabled();
  await expect(scrubber(page)).toBeDisabled();
  await expect(joinBtn(page)).toBeEnabled();
});

test('Join (from the keyboard) joins the slabs and enables the timeline; scrubbing changes τ', async ({ page }) => {
  await openJunction(page);
  await restore(page, { joined: false });
  await joinBtn(page).focus();
  await page.keyboard.press('Enter');
  expect(await state(page)).toMatchObject({ joined: true, tau: 0 });
  const [band] = await geometry(page);
  expect(band.gap).toBeNull();
  await expect(scrubber(page)).toBeEnabled();
  await expect(playBtn(page)).toBeEnabled();
  const before = await state(page);
  await scrubber(page).focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const after = await state(page);
  expect(after.tau).toBeGreaterThan(0);
  expect(after.barrier).toBeGreaterThan(before.barrier);
  expect(after.netFlow).toBeLessThan(before.netFlow);
  await scrubber(page).fill('0.5');
  expect((await state(page)).tau).toBeCloseTo(0.5, 6);
  // The water tables close in, and meet at τ = 1.
  await page.keyboard.press('End');
  const end = await state(page);
  expect(end.tau).toBe(1);
  expect(end.netFlow).toBe(0);
  expect((await geometry(page))[0].water.n).toBeCloseTo((await geometry(page))[0].water.p, 6);
});

test('Play advances τ, pause stops it; the play loop is cancelled on destroy', async ({ page }) => {
  await openJunction(page);
  await restore(page, { joined: true, tau: 0 });
  await playBtn(page).press('Enter');
  await expect(playBtn(page)).toHaveAttribute('aria-pressed', 'true');
  await wait(400);
  const t1 = (await state(page)).tau;
  expect(t1).toBeGreaterThan(0);
  await playBtn(page).press('Space');
  await expect(playBtn(page)).toHaveAttribute('aria-pressed', 'false');
  const t2 = (await state(page)).tau;
  await wait(300);
  expect((await state(page)).tau).toBe(t2);

  const frames = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    const box = document.createElement('div');
    box.style.cssText = 'width:700px;height:600px';
    document.body.append(box);
    const m = tool.mount(box, 'junction', { joined: true, tau: 0, paused: true });
    m.controls.get('play').set(true);
    await new Promise((r) => setTimeout(r, 100));
    const playing = m.controls.get('play').get();
    m.destroy(); box.remove();
    for (const k of [1, 2]) window.toolHost.instances[k].controls.get('pause').set(true);
    let n = 0;
    const raf = window.requestAnimationFrame;
    window.requestAnimationFrame = (fn) => { n += 1; return raf(fn); };
    await new Promise((r) => setTimeout(r, 200));
    window.requestAnimationFrame = raf;
    return { playing, n };
  });
  expect(frames).toEqual({ playing: true, n: 0 });
});

test('Play runs to τ = 1 and stops there', async ({ page }) => {
  await openJunction(page);
  await restore(page, { joined: true, tau: 0.95 });
  await playBtn(page).click();
  await expect.poll(async () => (await state(page)).tau, { timeout: 4000 }).toBe(1);
  await expect(playBtn(page)).toHaveAttribute('aria-pressed', 'false');
});

test('serialize and restore round-trip joined and τ; a Setup can start apart', async ({ page }) => {
  await openJunction(page);
  await restore(page, { joined: true, tau: 0.3 });
  const saved = await page.evaluate((i) => window.toolHost.instances[i].serialize(), JUNCTION);
  expect(saved).toMatchObject({ joined: true, tau: 0.3 });
  const r = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    const box = document.createElement('div');
    box.style.cssText = 'width:700px;height:600px';
    document.body.append(box);
    const a = tool.mount(box, 'junction', { joined: false });
    const b = tool.mount(box, 'junction', { joined: true, tau: 0.25 });
    const out = { a: a.state.snapshot(), b: b.state.snapshot() };
    a.restore({ joined: 'junk', tau: 'x' });
    out.junk = a.state.snapshot();
    a.destroy(); b.destroy(); box.remove();
    return out;
  });
  expect(r.a).toMatchObject({ joined: false, tau: 0 });
  expect(r.b).toMatchObject({ joined: true, tau: 0.25 });
  expect(r.junk).toMatchObject({ joined: false, tau: 0 });
});

test('under reduced motion Play steps τ instead of animating', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openJunction(page);
  await restore(page, { joined: true, tau: 0 });
  await playBtn(page).click();
  const t = (await state(page)).tau;
  expect(t).toBeGreaterThan(0);
  expect(t).toBeLessThan(1);
  await wait(300);
  expect((await state(page)).tau).toBe(t);
  await expect(playBtn(page)).toHaveAttribute('aria-pressed', 'false');
});
