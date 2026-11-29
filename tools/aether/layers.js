// The Aether Tool's revealable layers: per Mode, the ids of the Model-line toggles an Activity's
// Task hide/show lists act on (one per Model, in the engine's MODELS order). Node-safe, so
// Activity tests can check their hide/show lists against it.
export const LAYERS = Object.freeze({
  fizeau: Object.freeze(['lineStationary', 'lineTotal', 'lineFresnel', 'lineLorentz']),
  mm: Object.freeze(['curveStationary', 'curveTotal', 'curveFresnel', 'curveLorentz']),
});
