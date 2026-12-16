// The Gaussian Statistics Tool's Revealable layers: per Mode, the ids of the Controls an
// Activity's Task hide/show lists act on (each Mode's header says what each one hides).
// Node-safe, so Activity tests can check their hide/show lists against it.
//   triangle   (Convolution) the σ triangle: legs σ_X and σ_Y, hypotenuse √(σ_X² + σ_Y²) and
//              the sampled σ along it (off by default; State keeps publishing every σ).
//   sqrtN      (CLT) the √n rule on the width against n: √n·σ, σ/√n or 1 (off by default;
//              State keeps publishing σ·√n and σ/√n).
//   zChoice    (CLT) the z choice of the Sum / Mean / z switch, with its formula, which gives
//              σ/√n away (shown by default; hidden, the switch offers Sum and Mean only).
export const LAYERS = Object.freeze({
  convolution: Object.freeze(['triangle']),
  clt: Object.freeze(['sqrtN', 'zChoice']),
});
