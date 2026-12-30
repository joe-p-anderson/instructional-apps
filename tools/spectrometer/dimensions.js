// Spectrometer Tool: every size of the instrument, and of the light sources used with it, in one
// place (pure). Nothing else repeats a size: import DIM. Sizes are in mm, but for the screws' tilt.
// They are round, typical values, chosen to teach the process, not any one instrument's.

export const DIM = Object.freeze({
  // Telescope
  objectiveF: 200, // objective focal length
  eyepieceF: 25, // eyepiece focal length
  eyepieceTravel: 6, // eyepiece travel
  telescopeTravel: 8, // focusing ring’s travel
  fieldRadius: 6, // eyepiece’s field radius, at the Cross hairs
  // Collimator
  collimatorF: 180, // collimator focal length
  collimatorWidth: 25, // collimator lens width
  collimatorTravel: 8, // slit’s travel
  slitHeight: 6, // slit height in use
  // Between them
  objectiveToFace: 100, // objective to prism face
  objectiveToCollimator: 100, // objective to collimator lens
  // The telescope's screw P and the table's screws O
  screwTilt: 20, // tilt for each turn of a screw, in arcminutes
  // Sources, and the rail they stand on
  tubeWidth: 1.5, // discharge tube’s bright width
  tubeHeight: 50, // discharge tube’s bright height
  tubeClosest: 10, // discharge tube’s closest distance to the slit
  flameWidth: 5, // flame cone width
  flameHeight: 10, // flame cone height
  flameClosest: 150, // flame’s closest distance to the slit
  railLength: 450, // rail, source to slit
  // The condenser given in the Condenser step
  condenserF: 50, // condenser focal length
  condenserWidth: 25, // condenser width
  condenserClosest: 10, // condenser’s closest distance to the slit or the flame
  // The condensers of any width in the Lens width step
  anyWidthF: 75, // condenser focal length
});
