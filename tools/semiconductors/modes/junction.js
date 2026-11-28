// Semiconductors Tool, Junction Mode: a symmetric p–n junction, already joined, at zero bias
// (ticket 06), drawn as a stack on one shared x-axis (n on the left, p on the right) with dashed
// depletion-edge guides through all of it:
//   1. 'junction': the band diagram, bent, with the flat dashed water table E_F: one connected
//      electron film, deep on the n side, thinning up the hill and carrying on over the p side as
//      the thin minority film, and the missing layer (holes) mirroring it; the depletion edges
//      are where the majority carriers fall to half the doping (engine); two opposing flow arrows across the junction
//      (climbers n → p, rollers p → n), equal at equilibrium; E_c, E_v and E_F labelled at the
//      right (the p side's levels).
//   2. 'row': the real-space row (../real-space-row.js) fed the profile's sample(x): ions all
//      along, the carrier wash fading into the depletion region from each edge, none in its middle.
//   3. 'rho': ρ(x), the net charge (exposed ions and the carriers left), with soft shoulders.
//   4. 'field': E(x), with the x-axis title under it.
// Under the stack a one-line note says the bent band edge already is the potential (no V(x)).
//
// Setup: { view, paused, joined, tau, bias } (setupKeys). Doping is fixed and symmetric (engine JUNCTION_N).
// Join timeline (ticket 07; ../join-controls.js, engine joinProfile): the Setup may start with
//   the slabs apart (joined false: two flat Bulk slabs with a gap between them, E_c and E_v
//   aligned, each with its own water table, no guides, no flows) or joined at a τ (default
//   joined at τ = 1, the equilibrium junction). Every Display draws the profile at the current
//   joined and τ, and the State's derived values follow it.
// State (state.snapshot(), each described in describe()): mode ('junction'), view, paused,
//   joined and tau (the join timeline),
//   barrier (eV: the hill, V_bi at zero bias), depletionLeft and depletionRight (the depletion
//   edges, x as a fraction of the device width) and depletionWidth, climber and roller (the two
//   flows across the junction, in one shared unit) and netFlow (climber − roller, + n → p).
// Controls: the shared 'view' and 'pause' (../view-controls.js), the same ids as in Bulk; the
//   join timeline's 'join', 'play' and 'tau' (../join-controls.js).
// Displays: 'junction', 'row', 'rho' and 'field'. Each geometry() is in canvas px and the same
//   in both views; every one carries plot rect L and R (shared) and edges (the guides' x):
//   junction: junction-draw junctionGeometry plus labels (the flow labels' boxes), labelBoxes
//     (E_c, E_F, E_v) and regionLabels; row: rowGeometry plus edges and gap (null once joined); rho: { rect, zero, edges,
//     peakPlus, peakMinus }; field: { rect, zero, edges, peak }.
// serialize() is { view, paused, joined, tau, bias }; restore() ignores what it can't read and reports once.
// Bias (ticket 08; the "Bias (08)" blocks below, engine junctionProfile with bias): Setup key
//   'bias' (units of V_bi, + forward, default 0); the Control 'bias' is a slider "Bias" in
//   section "Battery", in its own fieldset (so an Activity can hide it), disabled until the slabs
//   are joined and settled (τ = 1) and only then applied. The 'row' Display draws the battery
//   (../battery.js) wired to contacts at the row's ends, V = left (n) minus right (p) = −qV, so
//   forward bias puts its + terminal on the p side; its label names the bias ("Forward, 0.51 V").
//   The band diagram then shows the contacts' water-level ticks qV apart (no line inside), the
//   flow arrows on 08's mapping, travelling ripples and, in forward bias, recombination; its
//   geometry adds contacts, waterTable and recombination, and row's adds battery. State adds
//   bias (the bias applied: 0 until joined at τ = 1) and qV (eV); barrier, the depletion edges and
//   width and the flows follow it. A readout shows qV ("Water levels apart").
//
// Tickets 07 and 08 extend this Mode: the join timeline's τ and the bias feed junctionProfile,
// and the scales below (JUNCTION_E_RANGE, RHO_SCALE, FIELD_SCALE) are fixed so that only the
// picture moves. All physics is the engine's (../engine.js); styling knobs live in
// ../water-style.js (STYLE.junction).

import { controlRegistry } from '../../../framework/v1/control.js';
import { createEmitter } from '../../../framework/v1/tool.js';
import { h, metric, section, slider } from '../../../framework/v1/ui-kit.js';
import { plotTheme } from '../../../framework/v1/plot-theme.js';
import { JUNCTION_N, joinProfile, junctionProfile } from '../engine.js';
import { BIAS_MAX, BIAS_MIN, pnJunction } from '../engine.js';
import { batteryScene, drawBattery } from '../battery.js';
import { energyAxis, frame, prepCanvas, redrawOnResize, screenMapper, snapshotOf, subText, text, textWidth } from '../draw.js';
import { drawGuides, drawJunction, drawPlot, JUNCTION_E_RANGE, junctionGeometry, junctionScene, plotScene } from '../junction-draw.js';
import { drawRow, drawRowLegend, rowGeometry, rowLegendLines, rowScene } from '../real-space-row.js';
import { lookOf } from '../water-style.js';
import { viewControls, VIEW_STATE_INFO } from '../view-controls.js';
import { ambientLoop } from '../ambient.js';
import { joinControls, JOIN_STATE_INFO } from '../join-controls.js';
import { toolStyles } from '../styles.js';

export const id = 'junction';
export const title = 'Junction';
export const setupKeys = ['view', 'paused', 'joined', 'tau', 'bias'];

// ── Bias (08): its Control block and State ──
// 'bias' is a kit slider "Bias" in units of V_bi (BIAS_MIN … BIAS_MAX, + forward), in its own
// fieldset (so an Activity can hide it as a prediction gate), disabled until the slabs are joined
// and settled (τ = 1). Its State is the bias applied (0 while it is disabled) and qV.
const BIAS_STATE_INFO = {
  bias: { label: 'Bias, in units of V_bi (+ forward: the p side to the battery\'s + terminal; 0 until joined at τ = 1)', unit: 'V_bi' },
  qV: { label: 'qV: how far the contacts\' water levels are held apart by the battery (the n side\'s higher in forward bias)', unit: 'eV' },
};
const finite = (v) => v !== null && v !== '' && Number.isFinite(Number(v));
const signed = (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}`;

function biasControls({ bias: start, onChange }) {
  const ctl = slider({ id: 'bias', name: 'Bias', label: 'Bias', unit: '× V_bi', min: BIAS_MIN, max: BIAS_MAX, step: 0.05,
    decimals: 2, value: finite(start) ? Number(start) : 0, reset: 0, onChange: () => onChange() });
  const readout = metric({ name: 'Water levels apart', label: 'Water levels apart <i>qV</i>', format: (v) => `${signed(v)} eV` });
  const hint = h('p', { class: 'fw-hint' });
  const box = h('fieldset', { class: 'sc-bias', 'aria-label': 'Bias' }, ctl.el,
    h('div', { class: 'sc-readouts' }, readout.el), hint);
  const el = section('Battery', box);
  let on = true;
  return {
    ctl, el,
    value: () => ctl.get(),
    enable(v) {
      on = Boolean(v);
      box.disabled = !on;
      hint.textContent = on
        ? 'Forward (+): the battery lowers the hill. Reverse (−): it raises it. The contacts\' water levels sit qV apart.'
        : 'The battery is connected once the slabs are joined and settled (τ = 1).';
    },
    state: (J) => ({ bias: on ? ctl.get() : 0, qV: J.qV ?? 0 }),
    update: (s) => readout.update(s.qV),
    serialize: () => ({ bias: ctl.get() }),
    restore: (saved) => { if (finite(saved?.bias)) ctl.set(Number(saved.bias)); },
  };
}
// The battery's label: which way, in volts (qV in eV is V in volts).
const biasLabel = (qV) => (qV > 0 ? `Forward, ${qV.toFixed(2)} V` : qV < 0 ? `Reverse, ${(-qV).toFixed(2)} V` : '0 V (off)');
// ── end bias ──

const STATE_INFO = {
  mode: { label: 'Mode', unit: '' },
  ...VIEW_STATE_INFO,
  ...JOIN_STATE_INFO,
  barrier: { label: 'Barrier height: the hill in E_c from the n side to the p side (V_bi at zero bias)', unit: 'eV' },
  depletionLeft: { label: 'Depletion region\'s left (n-side) edge, as a fraction of the device width', unit: '' },
  depletionRight: { label: 'Depletion region\'s right (p-side) edge, as a fraction of the device width', unit: '' },
  depletionWidth: { label: 'Depletion width, as a fraction of the device width', unit: '' },
  climber: { label: 'Climber flow: electrons from the n side climbing the hill, n → p', unit: '' },
  roller: { label: 'Roller flow: electrons from the p side rolling down the hill, p → n', unit: '' },
  netFlow: { label: 'Net flow, climber − roller (+ n → p; 0 at equilibrium)', unit: '' },
  ...BIAS_STATE_INFO,
};

// The plots' fixed scales.
const RHO_SCALE = 1.25 * JUNCTION_N;
// E(x) keeps one scale across the bias range: the largest field is at full reverse bias.
const FIELD_SCALE = 1.15 * junctionProfile({ ...pnJunction(), bias: BIAS_MIN }).junctions[0].Emax;

const eV = (v) => `${v.toFixed(2).replace('-', '−')} eV`;
const fraction = (v) => v.toFixed(2);
const flowText = (v) => (v === 0 ? '0 (balanced)' : v.toExponential(1));

export function mount(container, setup = {}) {
  const changes = createEmitter();
  let quiet = false;
  const changed = () => { if (!quiet) update(); };

  const loop = ambientLoop(() => { if (bandCv.getBoundingClientRect().width > 0) drawBand(); });
  const views = viewControls({ view: setup.view, paused: setup.paused, onChange: ({ paused }) => {
    loop.setPaused(paused);
    changed();
  } });

  // ── Join timeline (07) ──
  const join = joinControls({ joined: setup.joined ?? true, tau: setup.tau, onChange: changed });
  let cached = null; // the profile at the current joined and τ (one solve per change)
  const timelineProfile = () => {
    const key = `${join.joined()}|${join.tau()}`;
    if (cached?.key !== key) cached = { key, J: joinProfile({ joined: join.joined(), tau: join.tau() }) };
    return cached.J;
  };
  // ── end join timeline ──

  // ── Bias (08) ──
  // Applied only once joined and settled (τ = 1); before that the slider is disabled and the
  // profile is the timeline's.
  const bias = biasControls({ bias: setup.bias, onChange: changed });
  const settled = () => join.joined() && join.tau() === 1;
  const applied = () => (settled() ? bias.value() : 0);
  const profile = () => {
    const b = applied();
    if (b === 0) return timelineProfile();
    if (cached?.key !== `bias|${b}`) {
      const J = junctionProfile({ ...pnJunction(), bias: b });
      const level = (at) => J.contacts.find((c) => c.at === at).EF;
      cached = { key: `bias|${b}`, J: { ...J, joined: true, tau: 1, water: { n: level(0), p: level(1) } } };
    }
    return cached.J;
  };
  // ── end bias ──
  const getState = () => {
    const J = profile();
    return { mode: id, ...views.state(), ...join.state(), ...bias.state(J), barrier: J.barrier, depletionLeft: J.depletion.edges[0],
      depletionRight: J.depletion.edges[1], depletionWidth: J.depletion.width,
      climber: J.flows.climber, roller: J.flows.roller, netFlow: J.flows.net };
  };

  const readouts = {
    barrier: metric({ name: 'Barrier', label: 'Barrier (the hill)', format: eV }),
    width: metric({ name: 'Depletion width', label: 'Depletion width <i>W</i>', format: fraction }),
    net: metric({ name: 'Net flow', label: 'Net flow', format: flowText }),
  };

  // ── Layout ──
  const bandCv = h('canvas', { class: 'sc-canvas' });
  const rowCv = h('canvas', { class: 'sc-canvas' });
  const rhoCv = h('canvas', { class: 'sc-canvas' });
  const fieldCv = h('canvas', { class: 'sc-canvas' });
  const rowEl = h('div', { class: 'fw-display sc-row', 'data-display': 'row' }, rowCv);
  const root = h('div', { class: 'fw-tool sc-tool', 'data-tool': 'semiconductors', 'data-mode': id },
    toolStyles(),
    h('aside', { class: 'fw-controls' },
      section('Junction',
        h('p', { class: 'fw-hint' }, 'A symmetric p–n junction: the same doping on both sides, every dopant ionized, at room temperature. A battery across its contacts sets the bias.'),
        h('div', { class: 'sc-readouts' }, readouts.barrier.el, readouts.width.el, readouts.net.el),
        h('p', { class: 'fw-hint' }, 'W is a fraction of the device width. The flows are in one shared unit.')),
      join.el,
      bias.el,
      views.el),
    h('div', { class: 'fw-displays sc-stack sc-junction' },
      h('div', { class: 'fw-display', 'data-display': 'junction' }, bandCv),
      rowEl,
      h('div', { class: 'fw-display sc-plot', 'data-display': 'rho' }, rhoCv),
      h('div', { class: 'fw-display sc-plot sc-plot-axis', 'data-display': 'field' }, fieldCv),
      h('p', { class: 'sc-note' }, 'The bent band edge already is the potential, as an electron\'s energy in eV, so no V(x) is drawn.')));
  container.append(root);
  loop.watch(root); // no frames while this Mode's tab (or the page) is hidden

  let colors = null;
  const readColors = () => { colors = plotTheme(root); };

  // One x-axis for the whole stack: every canvas is the column's width, so the same margins give
  // the same plot L and R. LABELS is the column right of the plot for E_c, E_F and E_v.
  const LEFT = 54; const LABELS = 44;
  const xSpan = (W) => ({ L: LEFT, R: Math.max(LEFT + 1, W - LABELS) });

  let bandFrame = null;
  let geoms = { junction: null, row: null, rho: null, field: null };

  function labelYs(want, hgt) {
    const gap = hgt + 2;
    const order = Object.keys(want).sort((a, b) => want[a] - want[b]);
    const y = {};
    order.forEach((k, i) => { y[k] = i ? Math.max(want[k], y[order[i - 1]] + gap) : want[k]; });
    return y;
  }

  // The region names over the band diagram: n and p over their neutral parts, the depletion
  // region's name over it where it fits between them (shortened, then dropped).
  function regionLabels(ctx, edges, at, L, R, y, joined = true) {
    const place = (s, cx) => { const w = textWidth(ctx, s, colors); return { text: s, x: cx - w / 2, w }; };
    const n = place('n side', Math.max(L + textWidth(ctx, 'n side', colors) / 2 + 2, (L + edges[0]) / 2));
    const p = place('p side', Math.min(R - textWidth(ctx, 'p side', colors) / 2 - 2, (edges[1] + R) / 2));
    const out = [n, p];
    for (const s of joined ? ['depletion region', 'depletion'] : []) {
      const d = place(s, at);
      if (d.x > n.x + n.w + 8 && d.x + d.w < p.x - 8) { out.push(d); break; }
    }
    for (const l of out) text(ctx, l.text, { x: l.x + l.w / 2, y }, colors, { color: colors.ink });
    return out.map((l) => ({ ...l, y }));
  }

  function drawBand() {
    if (!colors) readColors();
    const { ctx, W, H, laidOut } = prepCanvas(bandCv, colors);
    const J = profile();
    const look = lookOf(colors, views.view());
    const rect = { ...xSpan(W), T: 32, B: H - 6 };
    const f = frame(rect, [0, 1], JUNCTION_E_RANGE);
    const scene = junctionScene(f, J, look);
    energyAxis(ctx, f, colors, 'E (eV)');
    if (J.joined) drawGuides(ctx, scene.edges, rect.T - 4, rect.B, look); // under the drawing, so labels stay clear
    const { labels } = drawJunction(ctx, scene, look, { t: loop.time(), motion: loop.motion() });
    const regions = regionLabels(ctx, scene.edges, scene.junction, rect.L, rect.R, rect.T - 16, J.joined);

    const lbl = look.label;
    const above = lbl.size / 2; const below = lbl.size * 0.3 + lbl.subSize / 2;
    const ys = labelYs({ E_c: f.Y(J.Ec(1)), E_v: f.Y(J.Ev(1)), E_F: f.Y(J.water.p) }, above + below); // the p side's
    const labelBoxes = {};
    for (const [k, y] of Object.entries(ys)) {
      const x = rect.R + 8;
      const w = subText(ctx, 'E', k.slice(2), { x, y }, colors, { color: lbl.color, size: lbl.size, subSize: lbl.subSize });
      labelBoxes[k] = { x, y: y - above, w, h: above + below };
    }
    geoms.junction = { ...junctionGeometry(scene), labels, labelBoxes, regionLabels: regions };
    bandFrame = laidOut ? f : null;
  }

  // The real-space row: three lattice rows and the key, growing a line for each extra key line.
  const LINE = 20; const ROW_H = 112; const CIRCUIT = 36;
  function drawRowDisplay() {
    if (!colors) readColors();
    const { ctx, W, H } = prepCanvas(rowCv, colors);
    const look = lookOf(colors, views.view());
    const { L, R } = xSpan(W);
    const maxX = W - 4;
    const keyX = rowLegendLines(ctx, { x: L, y: 0 }, look, colors, { maxX }) > 1 ? 8 : L;
    const keyLines = rowLegendLines(ctx, { x: keyX, y: 0 }, look, colors, { maxX, lineH: LINE });
    // Bias (08): the battery wired to contacts at the row's two ends, its circuit under the row;
    // its label takes a key line of its own when it fits nowhere else.
    const J = profile();
    const fit = { measure: (s) => textWidth(ctx, s, colors, { size: look.battery.label.size }), maxX, label: biasLabel(J.qV ?? 0) };
    const ownLine = batteryScene({ L, R, T: 0, B: 0, wireY: 0 }, -(J.qV ?? 0), look, { ...fit, key: { x: 0, y: 0 } }).label.place === 'key';
    const lines = keyLines + (ownLine ? 1 : 0);
    const want = `${ROW_H + CIRCUIT + (lines - 1) * LINE}px`;
    if (rowEl.style.flexBasis !== want) { rowEl.style.flexBasis = want; drawAll(); return; }
    const legendH = lines * LINE + 2;
    const rect = { L, R, T: 4, B: H - legendH - CIRCUIT - 2 };
    const f = frame(rect, [0, 1], [0, 1]);
    const firstLine = H - legendH + LINE / 2;
    // V is the left (n) contact's potential minus the right (p) contact's: −qV, so forward bias
    // puts the + terminal on the p side.
    const battery = batteryScene({ ...rect, wireY: rect.B + CIRCUIT - 12 }, -(J.qV ?? 0), look, { ...fit, key: { x: keyX, y: firstLine } });
    const scene = rowScene(f, J.sample, look);
    const gap = J.joined ? null : gapOf(f);
    ctx.save();
    if (gap) { // apart: the wash cut at the gap, and no lattice site in it or cut by it
      ctx.beginPath(); ctx.rect(0, 0, gap[0], H); ctx.rect(gap[1], 0, W, H); ctx.clip();
      const r = look.row.ion.radius + 1;
      scene.sites = scene.sites.filter((s) => s.x + r <= gap[0] || s.x - r >= gap[1]);
    }
    drawRow(ctx, scene, look);
    ctx.restore();
    const edges = J.depletion.edges.map(f.X);
    if (J.joined) drawGuides(ctx, edges, 0, rect.B + 2, look);
    drawBattery(ctx, battery, look);
    drawRowLegend(ctx, { x: keyX, y: firstLine + (ownLine ? LINE : 0) }, look, colors, { maxX, lineH: LINE });
    geoms.row = { ...rowGeometry(scene), edges, gap, battery };
  }

  function drawProfilePlot(cv, key, fn, yr, name, axisTitle) {
    if (!colors) readColors();
    const { ctx, W, H } = prepCanvas(cv, colors);
    const look = lookOf(colors, views.view());
    const rect = { ...xSpan(W), T: 6, B: H - (axisTitle ? 24 : 6) };
    const f = frame(rect, [0, 1], yr);
    const J = profile();
    const scene = plotScene(f, fn(J));
    drawPlot(ctx, scene, look.junction[key], colors, name);
    const edges = J.depletion.edges.map(f.X);
    if (J.joined) drawGuides(ctx, edges, 0, rect.B, look);
    if (axisTitle) text(ctx, axisTitle, { x: (rect.L + rect.R) / 2, y: H - 11 }, colors);
    const top = scene.pts.reduce((a, b) => (b.y < a.y ? b : a));
    const bottom = scene.pts.reduce((a, b) => (b.y > a.y ? b : a));
    return { rect, zero: scene.zero, edges, top, bottom };
  }

  function drawRho() {
    const g = drawProfilePlot(rhoCv, 'rho', (J) => J.rho, [-RHO_SCALE, RHO_SCALE], 'ρ(x)');
    geoms.rho = { rect: g.rect, zero: g.zero, edges: g.edges, peakPlus: g.top, peakMinus: g.bottom };
  }
  function drawField() {
    const g = drawProfilePlot(fieldCv, 'field', (J) => J.E, [-0.15 * FIELD_SCALE, FIELD_SCALE], 'E(x)', 'position x →');
    geoms.field = { rect: g.rect, zero: g.zero, edges: g.edges, peak: g.top };
  }

  // The space between the slabs while they are apart, at the junction (canvas px), as in the band diagram.
  const gapOf = (f) => {
    const x = f.X(profile().junctions[0]?.at ?? 0.5); const half = lookOf(colors, views.view()).junction.gap / 2;
    return [x - half, x + half];
  };

  function drawAll() { drawBand(); drawRowDisplay(); drawRho(); drawField(); }

  function update() {
    bias.enable(settled());
    const s = getState();
    bias.update(s);
    readouts.barrier.update(s.barrier);
    readouts.width.update(s.depletionWidth);
    readouts.net.update(s.netFlow);
    drawAll();
    changes.emit(s);
  }

  loop.setPaused(views.paused());
  const stopResizing = redrawOnResize(root, drawAll);
  const toScreen = screenMapper(bandCv, () => bandFrame);
  readColors();
  update();

  const display = (did, label, cv, draw) => ({ id: did, label, snapshot: snapshotOf(cv, draw),
    geometry: () => structuredClone(geoms[did]) });
  return {
    state: {
      snapshot: getState,
      describe: () => structuredClone(STATE_INFO),
      onChange: (fn) => changes.on(fn),
    },
    controls: controlRegistry({ ...views.controls, ...join.controls, bias: bias.ctl }),
    displays: [
      { ...display('junction', 'Junction band diagram with the water table and the flow arrows', bandCv, drawBand), toScreen },
      display('row', 'Real-space row: host lattice, dopant ions and the carrier wash across the junction', rowCv, drawRowDisplay),
      display('rho', 'Charge density ρ(x)', rhoCv, drawRho),
      display('field', 'Electric field E(x)', fieldCv, drawField),
    ],
    serialize: () => ({ ...views.serialize(), ...join.serialize(), ...bias.serialize() }),
    restore(saved = {}) {
      quiet = true;
      try { views.restore(saved); join.restore(saved); bias.restore(saved); } finally { quiet = false; }
      loop.setPaused(views.paused());
      update();
    },
    resize: () => { readColors(); drawAll(); },
    destroy() {
      loop.destroy();
      join.destroy();
      stopResizing();
      changes.clear();
      root.remove();
    },
  };
}
