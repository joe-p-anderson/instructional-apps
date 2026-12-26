// Spectrometer Tool: every dimension of the instrument, and of the light sources used with it, in
// one place (pure). Nothing else repeats a size: import DIM for the number. Sizes are in mm, but for
// the screws' tilt, in arcminutes.
//
//   DIMENSIONS[key] = { size, unit, name, basis }   unit is 'mm' or '′'; basis is 'assumed' (a
//       stand-in) or 'measured' (taken from the real instrument). To replace an assumed value, change its size and its basis here.
//   DIM[key] -> its size, the bare number
//   assumedText(keys, dimensions = DIMENSIONS) -> the page's note marking which of those sizes are
//       assumed ('' when none is). Each Mode passes the ones its page depends on.

const assumed = (size, name, unit = 'mm') => Object.freeze({ size, unit, name, basis: 'assumed' });

export const DIMENSIONS = Object.freeze({
  // Telescope
  objectiveF: assumed(200, 'objective focal length'),
  eyepieceF: assumed(25, 'eyepiece focal length'),
  eyepieceTravel: assumed(6, 'eyepiece travel'),
  telescopeTravel: assumed(8, 'focusing ring’s travel'),
  fieldRadius: assumed(6, 'radius of the eyepiece’s field'), // at the Cross hairs
  // Collimator
  collimatorF: assumed(180, 'collimator focal length'),
  collimatorWidth: assumed(25, 'collimator lens width'),
  collimatorTravel: assumed(8, 'slit’s travel'),
  slitHeight: assumed(6, 'slit height in use'),
  // Between them
  objectiveToFace: assumed(100, 'objective to prism face'),
  objectiveToCollimator: assumed(100, 'objective to collimator lens'),
  // The telescope's screw P and the table's screws O: a 0.5 mm thread about 90 mm from the hinge
  screwTilt: assumed(20, 'tilt for each turn of a screw', '′'),
  // Sources, and the rail they stand on
  tubeWidth: assumed(1.5, 'discharge tube’s bright width'),
  tubeHeight: assumed(50, 'discharge tube’s bright height'),
  tubeClosest: assumed(10, 'discharge tube’s closest distance to the slit'),
  flameWidth: assumed(5, 'flame cone width'),
  flameHeight: assumed(10, 'flame cone height'),
  flameClosest: assumed(150, 'flame’s closest distance to the slit'),
  railLength: assumed(450, 'rail, source to slit'),
  // The condenser given in the Condenser step
  condenserF: assumed(50, 'condenser focal length'),
  condenserWidth: assumed(25, 'condenser width'),
  condenserClosest: assumed(10, 'condenser’s closest distance to the slit or the flame'),
  // The condensers of any width in the Lens width step
  anyWidthF: assumed(75, 'condenser focal length'),
});

export const DIM = Object.freeze(Object.fromEntries(Object.entries(DIMENSIONS).map(([k, d]) => [k, d.size])));

export function assumedText(keys, dimensions = DIMENSIONS) {
  const list = keys.map((k) => dimensions[k]).filter((d) => d.basis === 'assumed');
  return list.length ? `Assumed, not measured: ${list.map((d) => `${d.name} ${d.size}${d.unit === '′' ? '' : '\u202F'}${d.unit}`).join(', ')}.` : '';
}
