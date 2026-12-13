import { test } from 'node:test';
import assert from 'node:assert/strict';
import { energyLoss, meanEnergy, stoppingPower } from '../../../tools/rutherford/stopping.js';
import { K_RANGE, LADDER, MACHINES, foilName } from '../../../tools/rutherford/apparatus.js';

// Foil energy loss: the beam's cross-section is evaluated at its mean energy in the foil,
// K − ΔE/2, with ΔE from real stopping powers (NIST PSTAR and ASTAR for p and α; effective-
// charge scaling from ASTAR for ¹²C and ¹⁶O).

const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol * Math.abs(b), `${msg}: ${a} vs ${b}`);

test('p and α stopping powers are NIST PSTAR and ASTAR\'s total stopping powers', () => {
  // physics.nist.gov/PhysRefData/Star/Text/{PSTAR,ASTAR}.html, MeV cm²/g
  close(stoppingPower('alpha', 'Au', 5), 233.6, 1e-3, '5 MeV α in gold');
  close(stoppingPower('alpha', 'C', 1), 1797, 1e-3, '1 MeV α in amorphous carbon');
  close(stoppingPower('p', 'Cu', 2), 79.92, 1e-3, '2 MeV p in copper');
  close(stoppingPower('p', 'Al', 60), 8.334, 1e-3, '60 MeV p in aluminium');
  // between table points, log-log interpolation stays between the neighbours
  const s = stoppingPower('alpha', 'Au', 2.5);
  assert.ok(s < 347.3 && s > 293.4, `2.5 MeV α in gold: ${s}`);
});

test('5 MeV α lose about 0.45 MeV per µm of gold, so a 0.05 µm foil takes about 23 keV', () => {
  // 233.6 MeV cm²/g × 19.32 g/cm³ = 0.451 MeV/µm
  close(energyLoss({ beam: 'alpha', foil: 'Au', thickness: 1, K: 5 }), 0.451, 0.03, 'ΔE in 1 µm (thin-foil estimate)');
  close(energyLoss({ beam: 'alpha', foil: 'Au', thickness: 0.05, K: 5 }), 0.0226, 0.01, 'ΔE in 0.05 µm');
  close(meanEnergy({ beam: 'alpha', foil: 'Au', thickness: 0.05, K: 5 }), 5 - 0.0113, 1e-4, 'mean energy');
});

test('fast heavy ions, fully stripped, stop z²/4 times harder than α at the same speed', () => {
  // ¹⁶O at 400 MeV and α at 100 MeV both have 25 MeV per nucleon
  close(stoppingPower('O16', 'Au', 400) / stoppingPower('alpha', 'Au', 100), 16, 0.01, '¹⁶O/α at 25 MeV/u');
  close(stoppingPower('C12', 'C', 300) / stoppingPower('alpha', 'C', 100), 9, 0.01, '¹²C/α at 25 MeV/u');
  // slow ones carry fewer than z charges, so they stop less than z² scaling says
  const slow = stoppingPower('O16', 'Au', 2) / stoppingPower('alpha', 'Au', 0.5);
  assert.ok(slow > 2 && slow < 16 * 0.8, `¹⁶O/α at 0.125 MeV/u: ${slow}`);
});

test('every foil slot keeps the mean energy shift under 2 % of K for p and α across their ranges on each machine', () => {
  for (const machine of Object.keys(MACHINES)) {
    for (const beam of ['p', 'alpha']) {
      const [lo, hi] = K_RANGE[machine][beam];
      for (const slot of LADDER) {
        for (let K = lo; K <= hi + 1e-9; K += (hi - lo) / 50) {
          const shift = (K - meanEnergy({ beam, ...slot, K })) / K;
          assert.ok(shift > 0 && shift < 0.02, `${beam} at ${K.toFixed(2)} MeV on ${foilName(slot)} (${machine}): ${(shift * 100).toFixed(2)} %`);
        }
      }
    }
  }
});
