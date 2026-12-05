// Diodes Tool: the diode engine, the Tool's only physics. Pure functions, no DOM: safe to
// import from Node. SI units throughout (V, A, Ω).
//
// A diode model is a plain object, { kind, ...parameters }:
//   { kind: 'ideal', Von }      constant drop: I = 0 below V_on; V_d = V_on for any I ≥ 0
//   (ticket 02 adds { kind: 'shockley', n, I0, T })
//
//   diodeCurve(model, { vMin, vMax, iMax }) -> [{ v, i }]   the model's I–V curve as a drawable
//       polyline over V_d ∈ [vMin, vMax], up to I = iMax (the ideal curve's vertical segment
//       at V_on runs from 0 to iMax)
//   loadLine(Vin, R) -> { vIntercept, iIntercept, current(Vd) }   the circuit's straight line
//       I = (V_in − V_d)/R, from KVL and Ohm's law alone: it takes no diode model
//   operatingPoint(Vin, R, model) -> { Vd, Id, VR }   where the diode curve meets the load line,
//       with V_R = V_in − V_d across the resistor

const unknown = (model) => new Error(`diodes engine: unknown diode model '${model?.kind}'`);

export function diodeCurve(model, { vMin, vMax, iMax }) {
  if (model?.kind === 'ideal') {
    const knee = Math.min(vMax, Math.max(vMin, model.Von));
    return [{ v: vMin, i: 0 }, { v: knee, i: 0 }, { v: knee, i: iMax }];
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
  throw unknown(model);
}
