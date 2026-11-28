import { test, expect } from '@playwright/test';
import { installCanvasTextRecorder, canvasTextBoxes } from './helpers/display-text.js';

// Junction Mode's bias (ticket 08): the bias slider, the battery across the contacts, the
// contacts' water-level ticks, the flow arrows and recombination.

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
const setBias = (page, v) => page.evaluate(([i, b]) => window.toolHost.instances[i].controls.get('bias').set(b), [JUNCTION, v]);
const biasSlider = (page) => junction(page).getByRole('slider', { name: 'Bias (× V_bi)', exact: true });

test('the State publishes the bias with the barrier, depletion width and edges and the flows; bias is a Setup key with its own Control', async ({ page }) => {
  await openJunction(page);
  const { s, info, ids, keys } = await page.evaluate(async (i) => {
    const m = window.toolHost.instances[i];
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    return { s: m.state.snapshot(), info: m.state.describe(), ids: m.controls.ids(),
      keys: tool.modes.find((x) => x.id === 'junction').setupKeys };
  }, JUNCTION);
  expect(s).toMatchObject({ bias: 0, joined: true, tau: 1 });
  expect(info.bias.label).toBeTruthy();
  expect(info.qV.label).toBeTruthy();
  expect(ids).toContain('bias');
  expect(keys).toContain('bias');
  await expect(junction(page).locator('[data-control-id="bias"]')).toBeVisible();

  await setBias(page, 0.7);
  const f = await state(page);
  expect(f.bias).toBe(0.7);
  expect(f.barrier).toBeLessThan(s.barrier);
  expect(f.depletionWidth).toBeLessThan(s.depletionWidth);
  expect(f.depletionWidth).toBeGreaterThan(0);
  expect(f.climber).toBeGreaterThan(1e6 * f.roller);
  expect(f.roller).toBeCloseTo(s.roller, 25);
  expect(f.netFlow).toBeGreaterThan(0);
  expect(f.qV).toBeCloseTo(0.7 * s.barrier, 9);
  await setBias(page, -1.5);
  const r = await state(page);
  expect(r.depletionWidth).toBeGreaterThan(s.depletionWidth);
  expect(r.netFlow).toBeLessThan(0);
});

test('the bias slider drives the profile and the battery across the contacts flips across 0, off at 0', async ({ page }) => {
  await openJunction(page);
  const battery = async () => (await geometry(page))[1].battery;
  expect(await battery()).toMatchObject({ on: false, plus: null });
  // From the keyboard: forward (the p side, on the right, to the + terminal).
  await biasSlider(page).focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  const fwd = await state(page);
  expect(fwd.bias).toBeGreaterThan(0);
  expect(await battery()).toMatchObject({ on: true, plus: 'right' });
  const b = await battery();
  expect(b.contacts.find((c) => c.side === 'right').sign).toBe('+');
  expect(b.label.text).toMatch(/forward/i);
  // Reverse: + on the n side (left).
  await setBias(page, -1);
  expect(await battery()).toMatchObject({ on: true, plus: 'left' });
  expect((await battery()).label.text).toMatch(/reverse/i);
  await setBias(page, 0);
  expect(await battery()).toMatchObject({ on: false, plus: null });
});

test('water-level ticks at the two contacts, qV apart; no water-level line inside the junction under bias', async ({ page }) => {
  await openJunction(page);
  expect((await geometry(page))[0].waterTable).toBe(true);
  await setBias(page, 0.7);
  const [band] = await geometry(page);
  const s = await state(page);
  expect(band.waterTable).toBe(false);
  expect(band.contacts.length).toBe(2);
  const [l, r] = band.contacts;
  expect(l.x0).toBe(band.plot.L);
  expect(r.x1).toBe(band.plot.R);
  expect(r.y).toBeGreaterThan(l.y); // the p side's level lower on screen (forward)
  expect(s.qV).toBeGreaterThan(0);
});

test('the flow arrows follow the flows: the climber swells forward, a thin fixed roller in reverse', async ({ page }) => {
  await openJunction(page);
  const eq = (await geometry(page))[0].flows;
  await setBias(page, 0.8);
  const fwd = (await geometry(page))[0].flows;
  expect(fwd.climber.width).toBeGreaterThan(3 * eq.climber.width);
  expect(fwd.roller.width).toBe(eq.roller.width);
  await setBias(page, -1);
  const rev = (await geometry(page))[0];
  expect(rev.flows.climber.width).toBe(0);
  expect(rev.flows.roller.width).toBe(eq.roller.width);
  expect(rev.labels.map((l) => l.text)).toEqual(['rollers']);
});

test('forward bias: recombination drops and photons past each depletion edge, labelled with the photon energy', async ({ page }) => {
  await openJunction(page);
  expect((await geometry(page))[0].recombination.drops).toEqual([]);
  await setBias(page, 0.7);
  const [band] = await geometry(page);
  const { drops, photons } = band.recombination;
  expect(drops.some((d) => d.x < band.edges[0])).toBe(true);
  expect(drops.some((d) => d.x > band.edges[1])).toBe(true);
  expect(photons.length).toBeGreaterThan(0);
  expect(band.labels.map((l) => l.text)).toContain('hν ≈ E_g');
});

test('bias applies only once joined and settled: apart or mid-timeline it is held at 0 and its slider disabled', async ({ page }) => {
  await openJunction(page);
  await setBias(page, 0.6);
  await restore(page, { joined: false });
  const apart = await state(page);
  expect(apart.bias).toBe(0);
  await expect(biasSlider(page)).toBeDisabled();
  await restore(page, { joined: true, tau: 1, bias: 0.6 });
  expect((await state(page)).bias).toBe(0.6);
  await expect(biasSlider(page)).toBeEnabled();
});

test('serialize and restore round-trip the bias; the Water/Textbook toggle keeps the geometry under bias', async ({ page }) => {
  await openJunction(page);
  await restore(page, { bias: -1.5, view: 'water', paused: true });
  const saved = await page.evaluate((i) => window.toolHost.instances[i].serialize(), JUNCTION);
  expect(saved).toMatchObject({ bias: -1.5 });
  expect((await state(page)).bias).toBe(-1.5);
  const water = await geometry(page);
  await restore(page, { view: 'textbook' });
  expect(await geometry(page)).toEqual(water);
  // A fresh mount from that Setup.
  const s = await page.evaluate(async () => {
    const { default: tool } = await import('/tools/semiconductors/semiconductors.js');
    const box = document.createElement('div'); box.style.cssText = 'width:700px;height:600px';
    document.body.append(box);
    const m = tool.mount(box, 'junction', { bias: 0.5 });
    const out = m.state.snapshot();
    m.destroy(); box.remove();
    return out;
  });
  expect(s.bias).toBe(0.5);
});

// Overlapping by more than a pixel: a symbol's subscript may kiss its letter's ink.
const overlaps = (a, b) => a.L < b.R - 1 && b.L < a.R - 1 && a.T < b.B - 1 && b.T < a.B - 1;
const overlapping = (boxes) => boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => overlaps(a, b))
  .map((b) => `${a.text} / ${b.text}`));
const outside = ({ boxes, W, H }) => boxes.filter((b) => b.L < -0.5 || b.T < -0.5 || b.R > W + 0.5 || b.B > H + 0.5)
  .map((b) => b.text);

for (const [w, hgt] of [[1366, 768], [560, 880]]) {
  test(`at ${w}×${hgt}, forward and reverse, in both views: the stack fits and no text collides or leaves its canvas`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: hgt });
    await installCanvasTextRecorder(page);
    await openJunction(page);
    for (const view of ['water', 'textbook']) {
      for (const bias of [0.9, 0.7, -1.5, -2]) {
        await restore(page, { view, bias, paused: true });
        for (const d of ['junction', 'row', 'rho', 'field']) {
          const t = await canvasTextBoxes(page, `[data-mode="junction"] [data-display="${d}"] canvas`);
          expect(overlapping(t.boxes), `${view} ${bias} ${d}: overlapping text`).toEqual([]);
          expect(outside(t), `${view} ${bias} ${d}: text outside`).toEqual([]);
        }
        expect(await page.locator('.fw-displays:visible').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
      }
    }
  });
}
