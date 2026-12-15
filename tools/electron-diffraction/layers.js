// The Electron Diffraction Tool's hideable Controls, per Mode: the ids an Activity's Task
// hide/show lists act on (pure; Activity tests import it to check those lists).
//   LAYERS           Revealable layers (each Mode's header says what each one hides)
//     layerWaves     (Davisson–Germer) the layer waves window
//     resolution     (TEM) the resolution panel in the Ray diagram tab, with its bar
//   STANDALONE_ONLY  Controls for the Standalone-only features, which an Activity hides in every Task
//     azimuth, azimuthSweep  (Davisson–Germer) the nickel azimuth and Sweep azimuth
//     azimuthColumn          (Davisson–Germer) the azimuth column of the Collector readings and their CSV
//     (Transmission)         none
//     resolution, panelV, corrector  (TEM) the resolution panel, its voltage and its corrector
//     (TEM)                  ticket 12 adds the manual aperture, the off-centre presets and
//                            magnification here; the Activity test requires every TEM Task to
//                            hide each one by name
export const LAYERS = Object.freeze({
  'davisson-germer': Object.freeze(['layerWaves']),
  tem: Object.freeze(['resolution']),
});

export const STANDALONE_ONLY = Object.freeze({
  'davisson-germer': Object.freeze(['azimuth', 'azimuthSweep', 'azimuthColumn']),
  transmission: Object.freeze([]),
  tem: Object.freeze(['resolution', 'panelV', 'corrector']),
});
