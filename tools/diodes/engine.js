// Diodes Tool: the diode engine, the Tool's only physics. Pure functions, no DOM: safe to
// import from Node. SI units throughout (V, A, Ω).
//
// A diode model is a plain object, { kind, ...parameters }:
//   { kind: 'ideal', Von }      constant drop: I = 0 below V_on; V_d = V_on for any I ≥ 0
//   { kind: 'shockley', n, I0, T }   I = I₀(e^{V_d/(n·V_T)} − 1), with I₀ in A and T in kelvin
//
//   thermalVoltage(T) -> V_T = kT/q in V, for T in kelvin
//   diodeCurrent(model, Vd) -> I in A (Shockley only: the ideal model's current at V_on is not a
//       function of V_d)
//   diodeCurve(model, { vMin, vMax, iMax }) -> [{ v, i }]   the model's I–V curve as a drawable
//       polyline over V_d ∈ [vMin, vMax], up to I = iMax (the ideal curve's vertical segment
//       at V_on runs from 0 to iMax; the Shockley curve stops where I reaches iMax, or at vMax)
//   loadLine(Vin, R) -> { vIntercept, iIntercept, current(Vd) }   the circuit's straight line
//       I = (V_in − V_d)/R, from KVL and Ohm's law alone: it takes no diode model
//   operatingPoint(Vin, R, model) -> { Vd, Id, VR }   where the diode curve meets the load line,
//       with V_R = V_in − V_d across the resistor. Ideal: closed form. Shockley: a safeguarded
//       Newton iteration, converged to machine precision over every slider range. I_d is always
//       (V_in − V_d)/R, so the point lies exactly on the load line.
//   transferCurve(R, model, { vMin, vMax, samples = 241 }) -> [{ vin, vr }]   the circuit's
//       transfer curve, V_R against V_in: the operating point's V_R at evenly spaced V_in from vMin
//       to vMax (plus the ideal model's knee at V_on, so the corner is drawn sharp). V_in rises.

const unknown = (model) => new Error(`diodes engine: unknown diode model '${model?.kind}'`);

const BOLTZMANN = 1.380649e-23; // J/K
const CHARGE = 1.602176634e-19; // C

export function thermalVoltage(T) {
  return (BOLTZMANN * T) / CHARGE;
}

export function diodeCurrent(model, Vd) {
  if (model?.kind === 'shockley') {
    return model.I0 * Math.expm1(Vd / (model.n * thermalVoltage(model.T)));
  }
  throw unknown(model);
}

export function diodeCurve(model, { vMin, vMax, iMax }) {
  if (model?.kind === 'ideal') {
    const knee = Math.min(vMax, Math.max(vMin, model.Von));
    return [{ v: vMin, i: 0 }, { v: knee, i: 0 }, { v: knee, i: iMax }];
  }
  if (model?.kind === 'shockley') {
    // Evenly spaced in V, plus evenly spaced in I up the steep part, so the knee is drawn smoothly.
    const a = model.n * thermalVoltage(model.T);
    const vTop = Math.min(vMax, a * Math.log1p(iMax / model.I0));
    const vs = [];
    const N = 300;
    for (let k = 0; k <= N; k++) vs.push(vMin + ((vTop - vMin) * k) / N);
    for (let k = 1; k < 100; k++) {
      const v = a * Math.log1p((iMax * k) / 100 / model.I0);
      if (v > vMin && v < vTop) vs.push(v);
    }
    vs.sort((x, y) => x - y);
    return vs.filter((v, k) => k === 0 || v > vs[k - 1]).map((v) => ({ v, i: diodeCurrent(model, v) }));
  }
  throw unknown(model);
}

export function loadLine(Vin, R) {
  return { vIntercept: Vin, iIntercept: Vin / R, current: (Vd) => (Vin - Vd) / R };
}

export function operatingPoint(Vin, R, model) {
  if (model?.kind === 'ideal') {
    const Vd = Vin <= model.Von ? Vin : model.Von;
    return { Vd, Id: (Vin - Vd) / R, VR: Vin - Vd };
  }
  if (model?.kind === 'shockley') {
    const Vd = shockleyOperatingVoltage(Vin, R, model);
    return { Vd, Id: (Vin - Vd) / R, VR: Vin - Vd };
  }
  throw unknown(model);
}

/** The V_d where the Shockley curve meets the load line: f(V) = I(V) − (V_in − V)/R = 0. f rises
 *  with V and is convex, so Newton from the bracket's upper end closes in from above; a step that
 *  leaves the bracket bisects instead. The bracket: for V_in ≥ 0, 0 ≤ V_d ≤ min(V_in, the V_d
 *  where I = V_in/R), which keeps the exponent finite; for V_in < 0, V_in ≤ V_d ≤ 0. */
function shockleyOperatingVoltage(Vin, R, { n, I0, T }) {
  const a = n * thermalVoltage(T);
  const f = (V) => I0 * Math.expm1(V / a) - (Vin - V) / R;
  const df = (V) => (I0 / a) * Math.exp(V / a) + 1 / R;
  let lo = Math.min(Vin, 0);
  let hi = Vin >= 0 ? Math.min(Vin, a * Math.log1p(Vin / R / I0)) : 0;
  let x = hi;
  for (let k = 0; k < 200; k++) {
    const fx = f(x);
    if (fx === 0) return x;
    if (fx < 0) lo = x; else hi = x;
    let next = x - fx / df(x);
    if (!(next >= lo && next <= hi)) next = (lo + hi) / 2;
    if (Math.abs(next - x) <= 1e-15 * Math.max(1, Math.abs(x))) return next;
    x = next;
  }
  return x;
}

export function transferCurve(R, model, { vMin, vMax, samples = 241 }) {
  const vins = [];
  for (let k = 0; k < samples; k++) vins.push(k === samples - 1 ? vMax : vMin + ((vMax - vMin) * k) / (samples - 1));
  if (model?.kind === 'ideal' && model.Von > vMin && model.Von < vMax) vins.push(model.Von);
  vins.sort((x, y) => x - y);
  return vins.filter((v, k) => k === 0 || v > vins[k - 1]).map((vin) => ({ vin, vr: operatingPoint(vin, R, model).VR }));
}
