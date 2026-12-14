// The Rutherford Scattering Tool's Revealable layers: per Mode, the ids of the Controls an
// Activity's Task hide/show lists act on (the Mode's header says what each one hides). Node-safe,
// so Activity tests can check their hide/show lists against it.
//   thetaLayer  (Trajectories) the θ readout and the θ(b) plot; State keeps publishing theta
//   rminLayer   (Trajectories) the r_min readout; State keeps publishing rmin
export const LAYERS = Object.freeze({
  counting: Object.freeze([]),
  trajectories: Object.freeze(['thetaLayer', 'rminLayer']),
});
