// Diodes Tool: the rectifier engine — assume-and-verify with the constant-drop rules. Pure
// functions, no DOM: safe to import from Node. SI units (V, A, Ω). Kept apart from engine.js
// (the diode models, the load line), whose ideal model these rules are.
//
// A circuit is a netlist in CIRCUITS, by id. Node '0' is ground. Each circuit names its source
// (v_in from source[0] to source[1]), its load R (load[0] to load[1], v_out = V(load[0]) − V(load[1]))
// and its diodes ({ id, anode, cathode }, in order): the half-wave and the full-wave bridge. Everything
// below works for any number of diodes.
//
// A diode's assumed state is 'on' or 'off' (the Mode also has 'unset' before the student picks):
//   ON  is a V_on source from anode to cathode, and requires I > 0 (the spec's I ≥ 0, made strict:
//       an ON diode carrying no current is the OFF one at its knee, so exactly one assumption is
//       consistent, even at v_in = V_on or in the bridge's dead zone, where an ON diode could
//       otherwise sit in a branch with no current);
//   OFF is an open circuit (I = 0), and requires V_d ≤ V_on.
//
//   assumeAndVerify(circuitId, vin, R, Von, states) -> result
//       states: { [diodeId]: 'on' | 'off' } for every diode. Solves the circuit under the
//       assumption by a small linear nodal solve (modified nodal analysis) and checks each rule.
//       result = { status, flagged, diodes, v_out, I_R }:
//         'consistent':    flagged [], diodes { [id]: { state, I, Vd } } (an ON diode's Vd is V_on,
//                          an OFF diode's I is 0), v_out (V) and I_R (A, the load current);
//         'contradiction': flagged = the diodes whose rule fails; diodes, v_out, I_R are null;
//         'no solution':   the assumed circuit has no unique solution (ON diodes forming a loop
//                          of sources, e.g. two in parallel fighting the source); flagged = the
//                          ON diodes in such a loop (not an ON diode elsewhere); diodes, v_out,
//                          I_R are null.
//   assumptions(circuitId) -> [states]   every one of the 2^n assumptions, all-ON first
//   trueSolution(circuitId, vin, R, Von) -> consistent result + { states }   the first consistent
//       assumption (there is exactly one for an ideal diode)
//
// Results are rounded to 1 nV (and 1 nV/R), so that 3 − 0.7 reads 2.3.

export const CIRCUITS = Object.freeze({
  half: Object.freeze({
    id: 'half', label: 'Half-wave',
    source: ['a', '0'], load: ['k', '0'],
    diodes: Object.freeze([{ id: 'D1', anode: 'a', cathode: 'k' }]),
  }),
  // The full-wave bridge: the load runs from p (+) to n (−). D1 and D4 conduct on the positive
  // half-cycle (a → D1 → p → R → n → D4 → 0), D2 and D3 on the negative one (0 → D2 → p → R → n
  // → D3 → a), so v_out = |v_in| − 2V_on either way.
  bridge: Object.freeze({
    id: 'bridge', label: 'Full-wave bridge',
    source: ['a', '0'], load: ['p', 'n'],
    diodes: Object.freeze([
      { id: 'D1', anode: 'a', cathode: 'p' },
      { id: 'D2', anode: '0', cathode: 'p' },
      { id: 'D3', anode: 'n', cathode: 'a' },
      { id: 'D4', anode: 'n', cathode: '0' },
    ]),
  }),
});

const TOL = 1e-7; // V: the rules' tolerance (on V_d, and on I·R)
const SINGULAR = 1e-12; // pivots are of order 1, so this is only a loop of sources
const round = (v) => {
  const r = Math.round(v * 1e9) / 1e9;
  return r === 0 ? 0 : r; // no −0
};

function circuitOf(id) {
  const c = CIRCUITS[id];
  if (!c) throw new Error(`rectifier engine: unknown circuit '${id}'`);
  return c;
}

/** Solve A x = b by Gaussian elimination with partial pivoting; null if A is singular. */
function solve(A, b) {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let p = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r][col]) > Math.abs(M[p][col])) p = r;
    if (Math.abs(M[p][col]) < SINGULAR) return null;
    [M[col], M[p]] = [M[p], M[col]];
    for (let r = col + 1; r < n; r++) {
      const f = M[r][col] / M[col][col];
      if (f) for (let k = col; k <= n; k++) M[r][k] -= f * M[col][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let s = M[r][n];
    for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
    x[r] = s / M[r][r];
  }
  return x;
}

/**
 * The node voltages and the ON diodes' currents under an assumption, or null if the assumed
 * circuit has no unique solution. OFF diodes are open. Each KCL row is scaled by R, so the load's
 * conductance is 1 and each source's current unknown is I·R (in volts): every entry is of order 1.
 *
 * A part of the circuit that the OFF diodes cut off from ground (the bridge's load when all four
 * are OFF) carries no current, and its potential is free: it is solved with one node pinned to 0,
 * then shifted to the middle of the range its OFF diodes' rules allow (V_d ≤ V_on each way). That
 * is where the rules decide: if the range is empty, the diodes that break it at the middle are the
 * ones that should be ON.
 */
function nodal(c, vin, Von, states) {
  const nodes = [...new Set([...c.source, ...c.load, ...c.diodes.flatMap((d) => [d.anode, d.cathode])])]
    .filter((n) => n !== '0');
  const idx = new Map(nodes.map((n, i) => [n, i]));
  const on = c.diodes.filter((d) => states[d.id] === 'on');
  const off = c.diodes.filter((d) => states[d.id] !== 'on');

  // The parts the source, the load and the ON diodes join; each part apart from ground's floats.
  const parent = new Map([['0', '0'], ...nodes.map((n) => [n, n])]);
  const find = (n) => (parent.get(n) === n ? n : find(parent.get(n)));
  const join = (p, q) => parent.set(find(p), find(q));
  join(...c.source); join(...c.load);
  for (const d of on) join(d.anode, d.cathode);
  const floating = [...new Set(nodes.map(find))].filter((r) => r !== find('0'));

  const sources = [{ plus: c.source[0], minus: c.source[1], E: vin }];
  for (const d of on) sources.push({ plus: d.anode, minus: d.cathode, E: Von, diode: d.id });
  for (const r of floating) sources.push({ plus: r, minus: '0', E: 0 }); // the pin: carries no current
  const size = nodes.length + sources.length;
  const A = Array.from({ length: size }, () => new Array(size).fill(0));
  const b = new Array(size).fill(0);
  const [p, q] = c.load.map((n) => idx.get(n));
  if (p !== undefined) A[p][p] += 1;
  if (q !== undefined) A[q][q] += 1;
  if (p !== undefined && q !== undefined) { A[p][q] -= 1; A[q][p] -= 1; }
  sources.forEach((s, k) => {
    const row = nodes.length + k;
    const i = idx.get(s.plus); const j = idx.get(s.minus);
    if (i !== undefined) { A[i][row] += 1; A[row][i] += 1; }
    if (j !== undefined) { A[j][row] -= 1; A[row][j] -= 1; }
    b[row] = s.E;
  });
  const x = solve(A, b);
  if (!x) return null;

  const shift = new Map();
  const raw = (n) => (n === '0' ? 0 : x[idx.get(n)]);
  for (const r of floating) {
    let lo = -Infinity; let hi = Infinity; // the allowed shifts
    for (const d of off) {
      const inA = find(d.anode) === r; const inK = find(d.cathode) === r;
      if (inA === inK) continue;
      const Vd = raw(d.anode) - raw(d.cathode); // V_d + shift (anode inside) or − shift (cathode inside) ≤ V_on
      if (inA) hi = Math.min(hi, Von - Vd); else lo = Math.max(lo, Vd - Von);
    }
    shift.set(r, Number.isFinite(lo) && Number.isFinite(hi) ? (lo + hi) / 2 : Number.isFinite(lo) ? lo : Number.isFinite(hi) ? hi : 0);
  }
  const V = (n) => raw(n) + (shift.get(find(n)) ?? 0);
  const IR = {}; // each ON diode's current × R, anode to cathode
  sources.forEach((s, k) => { if (s.diode) IR[s.diode] = x[nodes.length + k]; });
  return { V, IR };
}

/**
 * The ON diodes that lie in a loop of sources (v_in and the ON diodes' V_on): those whose two ends
 * the other sources still join. The only way the nodal solve is singular.
 */
function inSourceLoop(c, states) {
  const edges = [{ ends: c.source }, ...c.diodes.filter((d) => states[d.id] === 'on')
    .map((d) => ({ ends: [d.anode, d.cathode], id: d.id }))];
  const joined = (without) => {
    const parent = new Map();
    const find = (n) => (parent.has(n) && parent.get(n) !== n ? find(parent.get(n)) : n);
    for (const e of edges) if (e !== without) parent.set(find(e.ends[0]), find(e.ends[1]));
    return find(without.ends[0]) === find(without.ends[1]);
  };
  return edges.filter((e) => e.id && joined(e)).map((e) => e.id);
}

export function assumeAndVerify(circuitId, vin, R, Von, states) {
  const c = circuitOf(circuitId);
  for (const d of c.diodes) {
    if (states?.[d.id] !== 'on' && states?.[d.id] !== 'off') {
      throw new Error(`rectifier engine: diode ${d.id} needs an assumed state, 'on' or 'off'`);
    }
  }
  const none = { diodes: null, v_out: null, I_R: null };
  const sol = nodal(c, vin, Von, states);
  if (!sol) return { status: 'no solution', flagged: inSourceLoop(c, states), ...none };
  const diodes = {};
  const flagged = [];
  for (const d of c.diodes) {
    const on = states[d.id] === 'on';
    const Vd = on ? Von : round(sol.V(d.anode) - sol.V(d.cathode));
    const IR = on ? round(sol.IR[d.id]) : 0;
    if (on ? IR <= TOL : Vd > Von + TOL) flagged.push(d.id);
    diodes[d.id] = { state: states[d.id], I: IR / R, Vd };
  }
  if (flagged.length) return { status: 'contradiction', flagged, ...none };
  const v_out = round(sol.V(c.load[0]) - sol.V(c.load[1]));
  return { status: 'consistent', flagged, diodes, v_out, I_R: v_out / R };
}

export function assumptions(circuitId) {
  const ids = circuitOf(circuitId).diodes.map((d) => d.id);
  return Array.from({ length: 2 ** ids.length }, (_, m) =>
    Object.fromEntries(ids.map((id, k) => [id, (m >> (ids.length - 1 - k)) & 1 ? 'off' : 'on'])));
}

export function trueSolution(circuitId, vin, R, Von) {
  for (const states of assumptions(circuitId)) {
    const r = assumeAndVerify(circuitId, vin, R, Von, states);
    if (r.status === 'consistent') return { ...r, states };
  }
  throw new Error(`rectifier engine: no consistent assumption for '${circuitId}' at v_in = ${vin} V`);
}
