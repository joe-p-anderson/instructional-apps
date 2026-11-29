import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIAS_MAX, BIAS_MIN, DIFFUSION_LENGTH, EPS, JUNCTION_N, junctionProfile, pnJunction } from '../../../tools/semiconductors/engine.js';

// The symmetric p–n junction under bias (ticket 08): bias in units of V_bi, + forward (the p side's
// water level lowered below the n side's by qV, so the hill drops).
const EQ = junctionProfile();
const at = (bias) => junctionProfile({ ...pnJunction(), bias });
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);
const contact = (J, id) => J.contacts.find((c) => c.id === id);

test('the contact water levels are separated by qV, the n side\'s higher in forward bias', () => {
  for (const bias of [-2, -1, -0.3, 0.3, 0.7, 0.9]) {
    const J = at(bias);
    const qV = bias * EQ.Vbi;
    near(contact(J, 'n').EF - contact(J, 'p').EF, qV, 1e-12, `bias ${bias}`);
    near(J.qV, qV, 1e-12, `qV at bias ${bias}`);
    assert.equal(J.bias, bias);
  }
  const J0 = at(0);
  assert.equal(contact(J0, 'n').EF, contact(J0, 'p').EF);
});

test("the profile carries each side's water level, the contacts' levels, at every bias", () => {
  for (const bias of [-2, -0.3, 0, 0.3, 0.9]) {
    const J = at(bias);
    assert.deepEqual(J.water, { n: contact(J, 'n').EF, p: contact(J, 'p').EF }, `bias ${bias}`);
  }
  assert.deepEqual(EQ.water, { n: EQ.EF, p: EQ.EF });
});

test('forward bias lowers the barrier by qV and narrows the depletion region without closing it; reverse widens it', () => {
  const biases = [];
  for (let k = 0; k <= 29; k++) biases.push(Math.round((BIAS_MIN + k * 0.1) * 10) / 10);
  let last = Infinity;
  for (const bias of biases) {
    const J = at(bias);
    near(J.barrier, EQ.Vbi - bias * EQ.Vbi, 1e-9, `barrier at ${bias}`);
    near(J.Ec(1) - J.Ec(0), J.barrier, 1e-9, `the hill in E_c at ${bias}`);
    assert.ok(J.depletion.width < last, `W shrinks as the bias rises (${bias})`);
    assert.ok(J.depletion.width > 0.1 * EQ.depletion.width, `W stays open at ${bias}: ${J.depletion.width}`);
    last = J.depletion.width;
  }
  assert.ok(at(-1).depletion.width > 1.3 * EQ.depletion.width, 'reverse widens it');
  assert.ok(at(0.7).depletion.width < 0.6 * EQ.depletion.width, 'forward narrows it');
  // The slider's range is the engine's: past it the bias is clamped.
  assert.equal(at(5).bias, BIAS_MAX);
  assert.equal(at(-5).bias, BIAS_MIN);
  assert.equal(at('junk').bias, 0);
});

test('under forward bias the depletion region keeps its exposed ions: carriers stay well below the doping there', () => {
  const J = at(BIAS_MAX);
  const [a, b] = J.depletion.edges;
  const mid = J.junctions[0].at;
  assert.ok(J.n(mid) < JUNCTION_N / 2 && J.p(mid) < JUNCTION_N / 2, 'scarce compared with the ions');
  assert.ok(J.n(mid) > 1e3 * EQ.n(mid), 'yet far more carriers than at equilibrium (the film runs over the ions)');
  assert.ok(J.rho((a + mid) / 2) > 0.3 * JUNCTION_N, `exposed donors: ${J.rho((a + mid) / 2)}`);
  assert.ok(J.rho((b + mid) / 2) < -0.3 * JUNCTION_N, `exposed acceptors: ${J.rho((b + mid) / 2)}`);
});

test('the climber flow grows as e^(qV/kT) and the roller flow does not depend on the bias', () => {
  for (const bias of [-2, -0.5, 0.2, 0.5, 0.9]) {
    const J = at(bias);
    near(Math.log(J.flows.climber / EQ.flows.climber), J.qV / J.kT, 1e-6 * Math.max(1, Math.abs(J.qV / J.kT)), `climber at ${bias}`);
    near(J.flows.roller, EQ.flows.roller, 1e-9 * EQ.flows.roller, `roller at ${bias}`);
    near(J.flows.net, J.flows.climber - J.flows.roller, 1e-12 * Math.max(J.flows.climber, J.flows.roller), `net at ${bias}`);
  }
  assert.ok(at(0.9).flows.climber > 1e10 * at(0.9).flows.roller, 'a big swell forward');
  const R = at(-2);
  near(R.flows.net, -R.flows.roller, 1e-9 * R.flows.roller, 'reverse: only the rollers, the saturation flow');
});

test('past each edge the minority density decays over the diffusion length back to its equilibrium value', () => {
  const J = at(0.6);
  const [, b] = J.depletion.edges;
  const L = DIFFUSION_LENGTH;
  const excess = (x) => J.n(x) - EQ.n(1);
  assert.ok(J.n(b + 0.01) > 1e6 * EQ.n(1), 'injected electrons just past the p-side edge');
  const ratio = excess(b + 2 * L) / excess(b + L);
  assert.ok(ratio > Math.exp(-1) - 0.06 && ratio < Math.exp(-1) + 0.03, `decay over L: ${ratio}`);
  near(J.n(1), EQ.n(1), 1e-6 * EQ.n(1), 'back to equilibrium at the p contact');
  near(J.p(0), EQ.p(0), 1e-6 * EQ.p(0), 'and the holes at the n contact');
  // Reverse: the minority film is drained near the edge and recovers over L.
  const R = at(-1);
  const rb = R.depletion.edges[1];
  assert.ok(R.n(rb + 0.005) < 0.1 * EQ.n(1), 'drained at the edge');
  assert.ok(R.n(rb + 3 * L) > 0.7 * EQ.n(1), 'recovered a few L out');
});

test('recombination peaks just outside each depletion edge, fades over the diffusion length, and its photon has energy ≈ E_g', () => {
  const J = at(0.7);
  const [a, b] = J.depletion.edges;
  const L = DIFFUSION_LENGTH;
  const LD = Math.sqrt((EPS * J.kT) / JUNCTION_N);
  const xs = Array.from({ length: 4001 }, (_, i) => i / 4000);
  for (const x of xs) if (x > a && x < b) assert.equal(J.recombination(x), 0, `none counted inside at ${x}`);
  const argmax = (from, to) => xs.filter((x) => x > from && x < to).reduce((m, x) => (J.recombination(x) > J.recombination(m) ? x : m));
  const pPeak = argmax(b, 1); const nPeak = argmax(0, a);
  assert.ok(pPeak - b < 3 * LD, `p-side peak just past the edge: ${pPeak} vs ${b}`);
  assert.ok(a - nPeak < 3 * LD, `n-side peak just past the edge: ${nPeak} vs ${a}`);
  assert.ok(J.recombination(pPeak) > 0 && J.recombination(nPeak) > 0);
  near(J.recombination(nPeak), J.recombination(pPeak), 0.02 * J.recombination(pPeak), 'symmetric doping, symmetric zones');
  const r = J.recombination(b + 2 * L) / J.recombination(b + L);
  assert.ok(r > Math.exp(-1) - 0.06 && r < Math.exp(-1) + 0.03, `fades over L: ${r}`);
  assert.ok(J.recombination(b + 4 * L) < 0.05 * J.recombination(pPeak), 'gone a few L out');
  // None at equilibrium; generation (negative) in reverse; more the further forward.
  for (const x of xs) assert.equal(EQ.recombination(x), 0);
  const R = at(-1);
  assert.ok(R.recombination(R.depletion.edges[1] + 0.02) < 0, 'reverse: generation');
  const F = at(0.9);
  assert.ok(F.recombination(F.depletion.edges[1] + 0.01) > 100 * J.recombination(b + 0.01));
  near(J.photonEnergy, J.Eg, J.kT, 'photon energy');
  assert.equal(J.diffusionLength, L);
});

test('the solve converges across the whole bias range, with a small Poisson residual, quickly', () => {
  for (let k = 0; k <= 58; k++) {
    const bias = BIAS_MIN + (k * (BIAS_MAX - BIAS_MIN)) / 58;
    const t0 = performance.now();
    const J = at(bias);
    const ms = performance.now() - t0;
    assert.equal(J.solver.converged, true, `converged at ${bias}`);
    assert.ok(J.solver.residual < 1e-9, `residual ${J.solver.residual} at ${bias}`);
    assert.ok(J.solver.passes <= 8, `${J.solver.passes} passes at ${bias}`);
    assert.ok(ms < 60, `${ms.toFixed(1)} ms at ${bias}`);
    // ∫ρ dx = 0 still.
    let q = 0; let plus = 0;
    for (let i = 0; i < 4000; i++) { const r = J.rho((i + 0.5) / 4000) / 4000; q += r; plus += Math.max(0, r); }
    assert.ok(Math.abs(q) < 3e-3 * plus, `neutral overall at ${bias}: ${q} of ${plus}`);
  }
});

test('carrier motion: forward, electrons run n → p over the hill and holes p → n; reverse, only the minority past each edge drains', () => {
  const J = at(0.7);
  const [a, b] = J.depletion.edges;
  for (const x of [0.05, a + 0.01, 0.5, b - 0.01]) assert.ok(J.carrierMotion(x).electron > 0.99, `electrons → at ${x}`);
  for (const x of [a + 0.01, 0.5, b - 0.01, 0.95]) assert.ok(J.carrierMotion(x).hole < -0.99, `holes ← at ${x}`);
  // Past the edge the electrons fade as they recombine.
  const faded = J.carrierMotion(b + DIFFUSION_LENGTH).electron;
  assert.ok(faded < 0.45 && faded > 0.25, `faded over L: ${faded}`);
  assert.ok(J.carrierMotion(0.999).electron < 0.02);
  const R = at(-1);
  const [ra, rb] = R.depletion.edges;
  assert.ok(R.carrierMotion(rb + 0.01).electron < -0.8, 'p-side minority electrons drain ← (downhill)');
  assert.ok(R.carrierMotion(ra - 0.01).hole > 0.8, 'n-side minority holes float →');
  for (const x of [0.1, ra - 0.01, 0.5]) assert.equal(R.carrierMotion(x).electron, 0, `n-side electrons still at ${x}`);
  for (const x of [0.5, rb + 0.01, 0.9]) assert.equal(R.carrierMotion(x).hole, 0, `p-side holes still at ${x}`);
  for (const x of [0.1, 0.5, 0.9]) assert.deepEqual(EQ.carrierMotion(x), { electron: 0, hole: 0 });
});
