// The Gaussian Statistics Tool's Revealable layers: per Mode, the ids of the Controls an
// Activity's Task hide/show lists act on (each Mode's header says what each one hides).
// Node-safe, so Activity tests can check their hide/show lists against it.
//   triangle   (Convolution) the σ triangle: legs σ_X and σ_Y, hypotenuse √(σ_X² + σ_Y²) and
//              the sampled σ along it (off by default; State keeps publishing every σ).
export const LAYERS = Object.freeze({
  convolution: Object.freeze(['triangle']),
});
