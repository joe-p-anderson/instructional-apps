# 07: Michelson–Morley Mode

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** A Michelson–Morley Mode tab. The student sees the interferometer on its stone slab, with a wind arrow and both beam paths turning with the slab, and the same eyepiece and drum. They enter a normalized M–M prediction for each Model, and each draws a cos 2θ curve on a plot of fringe reading against rotation angle θ. The correct Model curves are Revealable layers. The student rotates through 16 marks, turning the drum onto a reference fringe and pressing Record at each, then copies the turn as CSV.

**Blocked by:** 05, 06

**Status:** resolved

- [x] The engine gives ΔN(θ) for a Model, from the exact round-trip times in two arms of length L with an in-plane aether wind v at a fixed azimuth φ. The historical defaults are L = 11 m, v = 30 km/s and λ ≈ 550 nm. Lorentz/Einstein and Total drag give zero.
- [x] The engine converts a normalized M–M prediction into the fringe-unit cos 2θ curve. The normalization is on peak-to-peak, so 1 means 2Lv²/(λc²).
- [x] The slab Display shows the wind arrow and both beam paths, and turns to the current mark.
- [x] A Control steps to the next of 16 marks. Arriving at a mark draws fresh noise for nature.
- [x] Record stores the micrometer reading at the current mark. One turn is one dataset, and re-recording a mark replaces it.
- [x] The plot shows one Revealable layer per Model, the recorded readings, and the student's prediction curves drawn live from four number Controls that publish State.
- [x] Copy CSV has the L/λ/n header and the columns mark, θ (degrees) and reading (fringes). Readings are not State, and State publishes only the count.
- [x] Noise σ is a Setup value with a roughly historical default.
- [x] Node tests:
  - the exact ΔN(θ) has period 180°, and its peak-to-peak value matches 2Lv²/(λc²);
  - the historical setup gives about 0.4 fringe;
  - the null Models give 0 at every θ;
  - normalization round-trips;
  - the M–M CSV text has the stated header and columns.
- [x] No new e2e file. Run the existing suite.

## Comments

Done on branch `aether` (merge f0fd5aa); code-review fixes in merge `aether-review`.
