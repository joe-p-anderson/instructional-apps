// Particle Accelerators Tool: the energy readout format (pure, no DOM). Every other number format
// comes from framework/v1/format.js.
//
//   formatEnergy(eV) -> '938 MeV', '1.50 keV', '7.00 TeV'   3 significant figures with an SI
//       prefix, never below meV (U+202F before the unit, as framework si)

import { si } from '../../framework/v1/format.js';

export const formatEnergy = (eV) => si(eV, 'eV', 3, { min: 1e-3 });
