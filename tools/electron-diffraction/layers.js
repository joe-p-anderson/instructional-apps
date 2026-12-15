// The Electron Diffraction Tool's hideable Controls, per Mode: the ids an Activity's Task
// hide/show lists act on (pure; Activity tests import it to check those lists).
//   LAYERS           Revealable layers (each Mode's header says what each one hides)
//     layerWaves     (Davisson–Germer) the layer waves window
//   STANDALONE_ONLY  Controls for the Standalone-only features, which an Activity hides in every Task
//     azimuth, azimuthSweep  (Davisson–Germer) the nickel azimuth and Sweep azimuth
//     azimuthColumn          (Davisson–Germer) the azimuth column of the Collector readings and their CSV
//     (Transmission)         none
//     apertureR, apertureTheta, apertureRadius  (TEM) the manual aperture control
//     apertureOffCentre      (TEM) the two off-centre preset apertures
//     aperturePosition       (TEM) the aperture's drag handle on the diffraction pattern
//     magnification          (TEM) high or low magnification
//     (the Activity test requires every TEM Task to hide each TEM id by name)
export const LAYERS = Object.freeze({
  'davisson-germer': Object.freeze(['layerWaves']),
});

export const STANDALONE_ONLY = Object.freeze({
  'davisson-germer': Object.freeze(['azimuth', 'azimuthSweep', 'azimuthColumn']),
  transmission: Object.freeze([]),
  tem: Object.freeze(['apertureR', 'apertureTheta', 'apertureRadius', 'apertureOffCentre', 'aperturePosition', 'magnification']),
});
