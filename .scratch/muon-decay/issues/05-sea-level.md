# 05: Sea level: decay in flight to Cambridge

Spec: .scratch/muon-decay/spec.md

**What to build:** At Cambridge, Exposures count only the muons that survived the trip down from 6265 ft. Each one started with more energy, was slowed by 218 g/cm² of air, and decayed in flight on its own slowed clock. With about 6 layers of iron the sea-level rate comes out near 408/h. With the wrong iron it comes out visibly wrong. In Detector setup, Cambridge shows the 218 g/cm² of air the muons have already crossed.

**Blocked by:** 03

**Status:** done

- [ ] The engine has the air column between the Sites: a standard atmosphere scaled to 60.0 and 76.0 cmHg, 218 g/cm² in total. Air stopping uses the PDG muon table for air.
- [ ] The engine steps a vertical muon down from 6265 ft to 10 ft. At each step it loses energy by dE/dx in air and adds proper time dτ = dt/γ. Survival is exp(−τ_total/2.197 µs).
- [ ] The engine works a sea-level energy back to its summit energy.
- [ ] The sea-level rate integrates the summit dN/dE at the matching summit energies, times survival, with the Jacobian between the two energies. It is **not** normalized to 408.
- [ ] The sea-level through-going rate is about 19/s, which feeds the false-pulse rate.
- [ ] Cambridge Exposures use the sea-level rate, and the "not modelled yet" note from 03 is removed.
- [ ] Detector setup at Cambridge shows the 218 g/cm² air note on the side view. No iron-equivalent number is given, so the student works it out from the graphs.
- [ ] Node tests:
  - 218 g/cm² of air slows a muon about as much as 270 g/cm² of iron, within a stated tolerance;
  - a 0.9952c muon takes about 6.4 µs to fall 1907 m;
  - survival is about 0.72 with γ ≈ 8.4, against about 0.05 with no time dilation;
  - 6 layers at Cambridge give about 408/h within the stated tolerance;
  - 4 and 9 layers give visibly different rates;
  - sea-level false pulses use 19/s.
- [ ] No new e2e.

## Comments

- 2026-11-30: resolved on integration branch `muons`, merged at cbcb176; code-review fixes merged at 439a856 (side layout, no Exposure persistence, per instructor).
