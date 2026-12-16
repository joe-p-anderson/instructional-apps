import { test, expect } from '@playwright/test';

const PAGE = '/tools/gaussian-stats/';

async function open(page) {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  await page.getByRole('tab', { name: 'Tests' }).click();
}

/** The Tests Mode's instance, wherever its tab sits. */
const call = (page, fn, arg) => page.evaluate(([src, a]) => {
  const host = window.toolHost;
  const inst = host.instances[host.modes.findIndex((m) => m.id === 'tests')];
  return new Function('i', 'a', `return (${src})(i, a);`)(inst, a);
}, [fn.toString(), arg]);
const state = (page) => call(page, (i) => i.state.snapshot());
const mode = (page) => page.locator('[data-tool="gaussian-stats"][data-mode="tests"]');
const decision = (page) => mode(page).getByRole('status', { name: 'Decision' });

test('the Tests Mode tab opens on a one-sample test of 5 timings at a 2σ Cut, with every Display drawn', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('tab', { name: 'Tests' })).toHaveAttribute('aria-selected', 'true');
  const st = await state(page);
  expect(st).toMatchObject({ mode: 'tests', testType: 'one-sample', cut: 2, nA: 5 });
  expect(st.alpha).toBeCloseTo(0.0455, 4);
  expect(Number.isInteger(st.seed)).toBe(true);
  expect(Math.abs(st.gA - 9.8)).toBeLessThan(0.2);
  expect(st.z).toBeCloseTo((st.gA - 9.8) / st.sigmaA, 9);
  expect([0, 1]).toContain(st.reject);

  const info = await call(page, (i) => i.state.describe());
  for (const key of Object.keys(st)) expect(info[key], key).toMatchObject({ label: expect.any(String), unit: expect.any(String) });

  const ids = await call(page, (i) => i.controls.ids());
  expect(ids.sort()).toEqual(['cut', 'nA', 'nB', 'newExperiment', 'offset', 'repeat', 'sigmaSource', 'testType']);

  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(5);
  await expect(mode(page).locator('[data-display="g"] [data-mark="accepted"]')).toHaveCount(1);
  await expect(mode(page).locator('[data-display="g"] [data-mark="g"]')).toHaveCount(1);
  await expect(mode(page).locator('[data-display="gaussian"] [data-tail]')).toHaveCount(2);
  await expect(mode(page).locator('[data-display="gaussian"] [data-cut]')).toHaveCount(2);
  await expect(mode(page).getByRole('status', { name: 'Disagreement' })).toHaveText(/^disagrees by \d[\d.]*σ$/);
  await expect(mode(page).getByRole('status', { name: 'p (two-tailed)' })).toHaveText(/^p = /);
  await expect(mode(page).locator('.gs-formula')).toContainText('σg = 2g·σT̄ / T̄ = ');
});

test('the ruler between g and 9.80 is marked in units of σ_g, one mark per whole σ', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 170, nA: 5 })); // z ≈ +2.46
  const marks = await mode(page).locator('[data-display="g"] [data-ruler-mark]').evaluateAll((els) => els.map((e) => e.dataset.rulerMark));
  expect(marks).toEqual(['1', '2']);
  await expect(mode(page).getByRole('status', { name: 'Disagreement' })).toHaveText('disagrees by 2.5σ');
});

test('New experiment times a fresh set: the seed moves on by one and g changes', async ({ page }) => {
  await open(page);
  const before = await state(page);
  await mode(page).getByRole('button', { name: 'New experiment' }).click();
  const after = await state(page);
  expect(after.seed).toBe(before.seed % 2147483647 + 1);
  expect(after.gA).not.toBe(before.gA);
});

test('n sets the number of timings, 2 … 20, and the dots follow', async ({ page }) => {
  await open(page);
  const box = mode(page).getByRole('spinbutton', { name: 'Timings n' });
  await box.fill('12');
  await box.press('Enter');
  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(12);
  expect((await state(page)).nA).toBe(12);
  await box.fill('1');
  await box.press('Enter');
  expect((await state(page)).nA).toBe(2);
});

test('changing the Cut changes α, the Cut lines and the decision', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 120, nA: 5 })); // z ≈ −2.33
  await expect(decision(page)).toHaveText('Reject H₀ at 2σ');
  expect((await state(page)).reject).toBe(1);

  const cut = mode(page).getByRole('combobox', { name: 'Cut' });
  await cut.selectOption('3');
  await expect(decision(page)).toHaveText('Don’t reject H₀ at 3σ');
  const st = await state(page);
  expect(st).toMatchObject({ cut: 3, reject: 0 });
  expect(st.alpha).toBeCloseTo(0.0027, 4);
  await expect(mode(page).locator('[data-display="gaussian"] [data-cut="3"]')).toHaveCount(2);
  await expect(cut.locator('option')).toHaveText(['2σ (α = 0.0455)', '3σ (α = 0.00270)', '5σ (α = 5.73 × 10⁻⁷)']);
});

test('a reload brings back the same experiment, Cut and n', async ({ page }) => {
  await open(page);
  await mode(page).getByRole('combobox', { name: 'Cut' }).selectOption('5');
  await mode(page).getByRole('button', { name: 'New experiment' }).click();
  const before = await state(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
});

for (const [testType, sigmaSource] of [['one-sample', 'known'], ['two-sample', 'known'], ['one-sample', 't'], ['two-sample', 't']]) test(`at 1366×768 the ${testType} test with ${sigmaSource === 't' ? 't' : 'σ known'} fits without scrolling, and its Display text is at least 13 px`, async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await call(page, (i, [t, src]) => i.restore({ testType: t, sigmaSource: src, nA: 20, nB: 20 }), [testType, sigmaSource]);
  await mode(page).getByRole('button', { name: 'Repeat ×1000' }).click();
  await expect.poll(async () => (await state(page)).repeats).toBe(1000);
  const small = await mode(page).locator('.fw-displays text, .fw-displays .fw-metric, .fw-displays .gs-formula').evaluateAll((els) =>
    els.filter((e) => e.getClientRects().length && parseFloat(getComputedStyle(e).fontSize) < 13).map((e) => e.textContent));
  expect(small).toEqual([]);
  const overflow = await mode(page).locator('.fw-display').evaluateAll((els) => els.map((e) => e.scrollHeight - e.clientHeight));
  for (const o of overflow) expect(o).toBeLessThanOrEqual(1);
});

// ── The two-sample test (ticket 09) ──

test('switching the test type to group B shows B: its n, its timings, its g and the combined σ', async ({ page }) => {
  await open(page);
  const nB = mode(page).getByRole('spinbutton', { name: 'Timings n (group B)' });
  const offset = mode(page).getByRole('spinbutton', { name: /offset/i });
  await expect(nB).toBeHidden();
  await expect(offset).toBeHidden();

  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('two-sample');
  await expect(nB).toBeVisible();
  await expect(offset).toBeVisible();
  await expect(offset).toHaveValue('0.0');
  await nB.fill('8');
  await nB.press('Enter');

  const st = await state(page);
  expect(st).toMatchObject({ testType: 'two-sample', nA: 5, nB: 8, offset: 0 });
  const sigma = Math.hypot(st.sigmaA, st.sigmaB);
  expect(st.z).toBeCloseTo((st.gA - st.gB) / sigma, 9);

  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(13);
  await expect(mode(page).locator('[data-display="timings"] [data-group="B"] [data-dot]')).toHaveCount(8);
  await expect(mode(page).locator('[data-display="g"] [data-mark="gB"]')).toHaveCount(1);
  await expect(mode(page).locator('[data-display="g"] [data-mark="accepted"]')).toHaveCount(0);
  const unit = Number(await mode(page).locator('[data-display="g"] [data-mark="ruler"]').getAttribute('data-unit'));
  expect(unit).toBeCloseTo(sigma, 9);
  await expect(mode(page).getByRole('status', { name: 'g_B' })).toHaveText(/ m\/s²$/);
  await expect(mode(page).getByRole('status', { name: '√(σ_A² + σ_B²)' })).toHaveText(/^0\.0\d+ m\/s²$/);

  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('one-sample');
  await expect(nB).toBeHidden();
  await expect(mode(page).locator('[data-display="timings"] [data-dot]')).toHaveCount(5);
});

test('the offset Control runs 0 … 3 cm; moving it shifts only g_B, keeping the same random errors', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 42, testType: 'two-sample', nB: 5 }));
  const before = await state(page);
  const box = mode(page).getByRole('spinbutton', { name: /offset/i });
  await box.fill('1.5');
  await box.press('Enter');
  const after = await state(page);
  expect(after.offset).toBe(1.5);
  expect(after.gA).toBe(before.gA);
  expect(after.seed).toBe(before.seed);
  expect(after.gB - before.gB).toBeCloseTo(-0.1448, 3);
  await box.fill('5');
  await box.press('Enter');
  expect((await state(page)).offset).toBe(3);
});

test('a reload brings back the two-sample test with B\'s n and the offset', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ testType: 'two-sample', nB: 7, offset: 2 }));
  const before = await state(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
});

test('with the offset set by a Setup and its Control hidden, nothing on the page mentions it', async ({ page }) => {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  // What the Activity runner does: mount the Mode with the Part's Setup, then a Task hides the Control.
  const st = await page.evaluate(async () => {
    document.body.replaceChildren();
    const host = document.createElement('div');
    host.style.cssText = 'width: 1100px; height: 700px; display: flex;';
    document.body.append(host);
    const mode = await import('/tools/gaussian-stats/modes/tests.js');
    const inst = mode.mount(host, { testType: 'two-sample', nA: 5, nB: 5, offset: 1.5, seed: 42 });
    inst.controls.get('offset').hide();
    inst.controls.get('testType').hide();
    window.hiddenOffset = inst;
    return inst.state.snapshot();
  });
  expect(st).toMatchObject({ testType: 'two-sample', offset: 1.5 });
  expect(Math.abs(st.z)).toBeGreaterThan(2); // the offset is there: the groups disagree

  const root = page.locator('[data-mode="tests"]');
  await expect(root.locator('[data-display="g"] [data-mark="gB"]')).toHaveCount(1);
  await root.getByRole('button', { name: 'Repeat ×1000' }).click();
  await expect.poll(() => page.evaluate(() => window.hiddenOffset.state.snapshot().repeats)).toBe(1000);
  await expect(root.locator('[data-display="repeats"] [data-bar]').first()).toBeAttached();
  const leak = /offset|longer|shorter|systematic|true length|mis-?measur|hidden|\bcm\b|1\.5|0\.015|1\.015/i;
  const visible = await root.innerText();
  expect(visible).not.toMatch(leak);
  expect(await root.ariaSnapshot()).not.toMatch(leak);
  const attrs = await root.evaluate((el) => [...el.querySelectorAll('*')]
    .filter((e) => e.getClientRects().length)
    .flatMap((e) => ['aria-label', 'title', 'aria-valuetext', 'placeholder'].map((a) => e.getAttribute(a)).filter(Boolean)));
  for (const a of attrs) expect(a).not.toMatch(leak);
  const svgText = await root.locator('svg text, svg title').allTextContents();
  for (const t of svgText) expect(t).not.toMatch(leak);
});

// ── Repeat ×1000 under H₀ (ticket 10) ──

const repeatBtn = (page) => mode(page).getByRole('button', { name: 'Repeat ×1000' });
const repeated = async (page) => { await expect.poll(async () => (await state(page)).repeats).toBe(1000); return state(page); };
const barCounts = (page) => mode(page).locator('[data-display="repeats"] [data-bar]').evaluateAll((els) =>
  els.map((e) => ({ lo: Number(e.dataset.lo), count: Number(e.dataset.count), rejected: e.dataset.rejected === '1' })));
const offAxis = (page) => mode(page).locator('[data-display="repeats"] [data-off]').evaluateAll((els) =>
  els.reduce((k, e) => k + Number(e.dataset.count), 0));

test('Repeat ×1000 reports the rejected count and fraction, and the histogram holds all 1000 z values, rejected ones coloured', async ({ page }) => {
  await open(page);
  const before = await state(page);
  expect(before).toMatchObject({ repeats: 0, rejectionFraction: null });
  await expect(mode(page).locator('[data-display="repeats"] [data-bar]')).toHaveCount(0);

  await repeatBtn(page).click();
  const st = await repeated(page);
  expect(st.rejectionFraction).toBeGreaterThan(0.015);
  expect(st.rejectionFraction).toBeLessThan(0.08);
  expect(st.seed).toBe(before.seed); // the student's own experiment is untouched
  expect(st.z).toBe(before.z);

  const status = mode(page).getByRole('status', { name: 'Repeats' });
  const k = Math.round(st.rejectionFraction * 1000);
  await expect(status).toHaveText(`${k} of 1000 rejected at 2σ (${(k / 10).toFixed(1)}%)`);

  const bars = await barCounts(page);
  const off = await offAxis(page);
  expect(bars.reduce((s, b) => s + b.count, 0) + off).toBe(1000);
  // Rejected bars are the ones beyond the Cut, and they (plus any off the axis) hold the rejected count.
  for (const b of bars) expect(b.rejected, `bar at ${b.lo}`).toBe(b.lo >= 2 || b.lo < -2);
  expect(bars.filter((b) => b.rejected).reduce((s, b) => s + b.count, 0) + off).toBe(k);
  await expect(mode(page).locator('[data-display="repeats"] [data-curve]')).toHaveCount(1);
});

test('changing the Cut recounts the same 1000 values without a new run', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 31 }));
  await repeatBtn(page).click();
  const at2 = await repeated(page);
  const bars2 = (await barCounts(page)).map((b) => [b.lo, b.count]);
  await mode(page).getByRole('combobox', { name: 'Cut' }).selectOption('3');
  const at3 = await state(page);
  expect(at3.repeats).toBe(1000);
  expect(at3.rejectionFraction).toBeLessThan(at2.rejectionFraction);
  expect((await barCounts(page)).map((b) => [b.lo, b.count])).toEqual(bars2);
  await expect(mode(page).getByRole('status', { name: 'Repeats' })).toContainText('rejected at 3σ');
  const bars3 = await barCounts(page);
  for (const b of bars3) expect(b.rejected).toBe(b.lo >= 3 || b.lo < -3);
});

test('changing the test type or either n clears the repeats; a new experiment or the Cut does not', async ({ page }) => {
  await open(page);
  await repeatBtn(page).click();
  await repeated(page);
  await mode(page).getByRole('button', { name: 'New experiment' }).click();
  expect((await state(page)).repeats).toBe(1000);

  const nBox = mode(page).getByRole('spinbutton', { name: 'Timings n' });
  await nBox.fill('7');
  await nBox.press('Enter');
  expect(await state(page)).toMatchObject({ repeats: 0, rejectionFraction: null });
  await expect(mode(page).locator('[data-display="repeats"] [data-bar]')).toHaveCount(0);
  await expect(mode(page).getByRole('status', { name: 'Repeats' })).toBeHidden();

  await repeatBtn(page).click();
  await repeated(page);
  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('two-sample');
  expect((await state(page)).repeats).toBe(0);

  await repeatBtn(page).click();
  const two = await repeated(page);
  expect(two.rejectionFraction).toBeLessThan(0.08);
  const nB = mode(page).getByRole('spinbutton', { name: 'Timings n (group B)' });
  await nB.fill('9');
  await nB.press('Enter');
  expect((await state(page)).repeats).toBe(0);
});

test('each Repeat runs a fresh, seeded set; a reload brings back the same one', async ({ page }) => {
  await open(page);
  await repeatBtn(page).click();
  const first = (await repeated(page)).rejectionFraction;
  const firstBars = await barCounts(page);
  await repeatBtn(page).click();
  await expect.poll(async () => JSON.stringify(await barCounts(page))).not.toBe(JSON.stringify(firstBars));
  const before = await state(page);
  expect(before.repeats).toBe(1000);
  const bars = await barCounts(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
  await page.getByRole('tab', { name: 'Tests' }).click();
  await expect.poll(() => barCounts(page)).toEqual(bars);
  expect(typeof first).toBe('number');
});

test('the histogram shares the test\'s axis, and values off it are counted, not dropped', async ({ page }) => {
  await open(page);
  // At the 5σ Cut nothing is rejected; at a seed whose own z is large the shared axis widens.
  await call(page, (i) => i.restore({ seed: 170 }));
  await repeatBtn(page).click();
  await repeated(page);
  const axis = (sel) => mode(page).locator(`[data-display="${sel}"] svg`).getAttribute('data-reach');
  expect(await axis('repeats')).toBe(await axis('gaussian'));
  const bars = await barCounts(page);
  const reach = Number(await axis('repeats'));
  for (const b of bars) expect(Math.abs(b.lo)).toBeLessThan(reach);
  const off = await offAxis(page);
  expect(bars.reduce((s, b) => s + b.count, 0) + off).toBe(1000);
});

test('with the offset visible the repeats say it is set aside; with no offset they say nothing of it', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ testType: 'two-sample', offset: 1.5 }));
  await repeatBtn(page).click();
  const st = await repeated(page);
  expect(st.rejectionFraction).toBeLessThan(0.08); // H₀ true despite the offset
  const text = () => mode(page).locator('[data-display="repeats"] svg text').allTextContents();
  expect((await text()).join(' ')).toMatch(/offset set aside/i); // the note's two lines, joined;
  await call(page, (i) => i.restore({ offset: 0 }));
  expect((await text()).join(' ')).not.toMatch(/offset/i);
});

test('the page stays responsive while Repeat runs: it works in chunks, and the button can\'t start a second run meanwhile', async ({ page }) => {
  await open(page);
  const result = await call(page, async (i) => {
    const btn = document.querySelector('[data-mode="tests"] [aria-label="Repeat ×1000"]');
    let ticks = 0;
    let done = false;
    const tick = () => { if (!done) { ticks += 1; setTimeout(tick, 0); } };
    setTimeout(tick, 0);
    btn.click();
    const busy = btn.disabled;
    btn.click(); // ignored while running
    while (i.state.snapshot().repeats !== 1000) await new Promise((r) => setTimeout(r, 0));
    done = true;
    return { ticks, busy, enabled: !btn.disabled };
  });
  expect(result.busy).toBe(true);
  expect(result.enabled).toBe(true);
  expect(result.ticks).toBeGreaterThan(1); // other tasks ran between the chunks
});

test('on a narrow frame the test and the repeats are tabs, and Repeat brings its tab forward', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await open(page);
  const tabs = mode(page).getByRole('tablist', { name: 'Test or repeats' });
  await expect(tabs).toBeVisible();
  const gaussian = mode(page).locator('[data-display="gaussian"]');
  const repeats = mode(page).locator('[data-display="repeats"]');
  await expect(gaussian).toBeVisible();
  await expect(repeats).toBeHidden();
  await repeatBtn(page).click();
  await repeated(page);
  await expect(repeats).toBeVisible();
  await expect(gaussian).toBeHidden();
  await expect(tabs.getByRole('tab', { name: '1000 repeats' })).toHaveAttribute('aria-selected', 'true');
  await tabs.getByRole('tab', { name: 'Your test' }).click();
  await expect(gaussian).toBeVisible();
  await expect(repeats).toBeHidden();
});

test('on a wide frame the repeats sit beside the test, with no tabs', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await open(page);
  await expect(mode(page).getByRole('tablist', { name: 'Test or repeats' })).toBeHidden();
  const g = await mode(page).locator('[data-display="gaussian"]').boundingBox();
  const r = await mode(page).locator('[data-display="repeats"]').boundingBox();
  expect(r.x).toBeGreaterThan(g.x + g.width - 1);
  expect(Math.abs(r.y - g.y)).toBeLessThan(2);
  expect(Math.abs(r.height - g.height)).toBeLessThan(2);
});

// ── σ known, s from the sample, or t (ticket 11) ──

const sigmaSource = (page) => mode(page).getByRole('combobox', { name: 'σ from' });

test('the σ selector offers σ known (the default), s from the sample and t, and State carries it with the degrees of freedom', async ({ page }) => {
  await open(page);
  await expect(sigmaSource(page).locator('option')).toHaveText(['σ known', 's from the sample', 't (Student)']);
  await expect(sigmaSource(page)).toHaveValue('known');
  expect(await state(page)).toMatchObject({ sigmaSource: 'known', nA: 5, df: 4 });
  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('two-sample');
  expect((await state(page)).df).toBe(8);
});

test('with t the curve becomes Student\'s t with its d.o.f., the Cut moves out to keep α, and the decision and p follow t', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ seed: 120, nA: 5 })); // σ known: z ≈ −2.33; with s, about −2.37
  const gaussian = mode(page).locator('[data-display="gaussian"]');
  await expect(gaussian.locator('[data-curve]')).toHaveAttribute('data-df', '');
  await expect(decision(page)).toHaveText('Reject H₀ at 2σ');

  await sigmaSource(page).selectOption('s');
  let st = await state(page);
  expect(st).toMatchObject({ sigmaSource: 's', reject: 1 });
  expect(st.z).toBeCloseTo(-2.37, 1);
  await expect(gaussian.locator('[data-cut="2"]')).toHaveCount(2);
  await expect(mode(page).getByRole('status', { name: 'Disagreement' })).toHaveText('disagrees by 2.4 estimated σ');

  await sigmaSource(page).selectOption('t');
  const t = await state(page);
  expect(t).toMatchObject({ sigmaSource: 't', df: 4, reject: 0 });
  expect(t.z).toBe(st.z); // the same statistic, read against t
  expect(t.p).toBeGreaterThan(st.p);
  expect(t.p).toBeCloseTo(0.077, 3);
  await expect(gaussian.locator('[data-curve]')).toHaveAttribute('data-df', '4');
  const cuts = await gaussian.locator('[data-cut]').evaluateAll((els) => els.map((e) => Number(e.dataset.cut)));
  expect(cuts).toHaveLength(2);
  for (const c of cuts) expect(c).toBeCloseTo(2.869, 3);
  await expect(gaussian.locator('text', { hasText: '4 d.o.f.' })).toHaveCount(1);
  await expect(decision(page)).toHaveText('Don’t reject H₀ at 2σ’s α (|t| > 2.87)');
  await expect(mode(page).getByRole('status', { name: 'Disagreement' })).toHaveText('t = −2.4: disagrees by 2.4 estimated σ');
  await expect(mode(page).locator('.gs-formula')).toContainText('sT');
  await expect(mode(page).locator('.gs-formula')).toContainText('from the sample');
  await expect(mode(page).locator('.gs-formula')).not.toContainText('known');

  // Two samples: pooled s, n_A + n_B − 2 d.o.f., and the readout writes s for σ.
  await mode(page).getByRole('combobox', { name: 'Test type' }).selectOption('two-sample');
  expect((await state(page)).df).toBe(8);
  await expect(gaussian.locator('[data-curve]')).toHaveAttribute('data-df', '8');
  await expect(mode(page).locator('.gs-test-values')).toContainText('√(sA² + sB²)');
  await expect(mode(page).locator('.gs-formula')).toContainText('pooled');
});

test('changing the σ source clears the repeats; Repeat with t draws t over the bars and its Cut', async ({ page }) => {
  await open(page);
  await call(page, (i) => i.restore({ nA: 3 }));
  await repeatBtn(page).click();
  await repeated(page);
  await sigmaSource(page).selectOption('s');
  expect(await state(page)).toMatchObject({ repeats: 0, rejectionFraction: null });

  await repeatBtn(page).click();
  const s = await repeated(page);
  expect(s.rejectionFraction).toBeGreaterThan(0.11); // about 18% at n = 3
  await sigmaSource(page).selectOption('t');
  expect((await state(page)).repeats).toBe(0);
  await repeatBtn(page).click();
  const t = await repeated(page);
  expect(t.rejectionFraction).toBeLessThan(0.08);
  const hist = mode(page).locator('[data-display="repeats"]');
  await expect(hist.locator('[data-curve]')).toHaveAttribute('data-df', '2');
  const cuts = await hist.locator('[data-cut]').evaluateAll((els) => els.map((e) => Number(e.dataset.cut)));
  for (const c of cuts) expect(c).toBeCloseTo(4.527, 2);
  const at = cuts[0] - 1e-6; // bin edges sit on the threshold, up to rounding
  // The rejected bars are those beyond the t threshold, and they hold the rejected count.
  const bars = await hist.locator('[data-bar]').evaluateAll((els) => els.map((e) => ({ lo: Number(e.dataset.lo), hi: Number(e.dataset.hi),
    count: Number(e.dataset.count), rejected: e.dataset.rejected === '1' })));
  for (const b of bars) expect(b.rejected, `bar at ${b.lo}`).toBe(b.lo >= at || b.hi <= -at);
  const off = await offAxis(page);
  expect(bars.filter((b) => b.rejected).reduce((k, b) => k + b.count, 0) + off).toBe(Math.round(t.rejectionFraction * 1000));
  await expect(mode(page).getByRole('status', { name: 'Repeats' })).toContainText('rejected at 2σ’s α');
});

test('a reload brings back the σ source', async ({ page }) => {
  await open(page);
  await sigmaSource(page).selectOption('t');
  const before = await state(page);
  await page.reload();
  await page.waitForFunction(() => window.toolHost);
  expect(await state(page)).toEqual(before);
  await page.getByRole('tab', { name: 'Tests' }).click();
  await expect(sigmaSource(page)).toHaveValue('t');
});

test('a Task can hide the σ selector; the test then uses what the Setup gave (σ known by default)', async ({ page }) => {
  await page.goto(PAGE);
  await page.waitForFunction(() => window.toolHost);
  const st = await page.evaluate(async () => {
    document.body.replaceChildren();
    const host = document.createElement('div');
    host.style.cssText = 'width: 1100px; height: 700px; display: flex;';
    document.body.append(host);
    const mode = await import('/tools/gaussian-stats/modes/tests.js');
    const inst = mode.mount(host, { nA: 5, seed: 120 });
    inst.controls.get('sigmaSource').hide();
    return inst.state.snapshot();
  });
  expect(st.sigmaSource).toBe('known');
  const root = page.locator('[data-mode="tests"]');
  await expect(root.getByRole('combobox', { name: 'σ from' })).toBeHidden();
  await expect(root.getByRole('combobox', { name: 'Cut' })).toBeVisible();
  expect(await root.innerText()).not.toMatch(/estimated|Student|d\.o\.f\./);
});
