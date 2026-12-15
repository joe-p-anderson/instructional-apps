// The Electron Diffraction Tool's hideable Controls, per Mode: the ids an Activity's Task
// hide/show lists act on (pure; Activity tests import it to check those lists).
//   LAYERS           Revealable layers (each Mode's header says what each one hides)
//     layerWaves     (Davisson–Germer) the layer waves window
//   STANDALONE_ONLY  Controls for the Standalone-only features, which an Activity hides in every Task
//     azimuth, azimuthSweep  (Davisson–Germer) the nickel azimuth and Sweep azimuth
//     azimuthColumn          (Davisson–Germer) the azimuth column of the Collector readings and their CSV
export const LAYERS = Object.freeze({
  'davisson-germer': Object.freeze(['layerWaves']),
});

export const STANDALONE_ONLY = Object.freeze({
  'davisson-germer': Object.freeze(['azimuth', 'azimuthSweep', 'azimuthColumn']),
});
