// Electron Diffraction Tool: the physics engine's one entry (pure, no DOM; safe to import from
// Node). Every Mode and every test imports the physics from here, never from the files behind it,
// so the engine can be split or grown (the graphite spots and rings for Transmission, the image
// and resolution for TEM) without its callers changing.
//
//   ./wavelength.js  the electron's wavelength, Newtonian and relativistic
//   ./nickel.js      the nickel lobe of the Davisson–Germer Mode
//   ./graphite.js    graphite's spots in the Transmission Mode
//   ./tem.js         the TEM image: beams, the aperture and the image, Flake by Flake
//   ./resolution.js  the resolution of a real lens, for the TEM Mode's resolution panel

export { wavelength, wavelengthNewtonian } from './wavelength.js';
export { NICKEL, collectorCurrent, layerWaves, measuredCurrent } from './nickel.js';
export { GRAPHITE, flakeSpots, reflection } from './graphite.js';
export { FILM, filmSpots, flakeRotations } from './graphite.js';
export { TEM, admits, flakeAtoms, flakeImage, imageFlake, isCentred, temBeams } from './tem.js';
export { mosaic, mosaicFlake } from './tem.js';
export { RESOLUTION, bestResolution, resolution } from './resolution.js';
