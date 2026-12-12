# 06: Nature's partial-wave engine: breakdown, diffraction and Mott

Spec: .scratch/rutherford/spec.md

**What to build:** Counting's data now come from a partial-wave model rather than the analytic formula, so nature behaves like the real world:
- α on Au at high cyclotron energies falls below Rutherford at back angles;
- light foils break down even at tandem energies;
- above the barrier, the counts oscillate with angle as the beam diffracts off the nucleus;
- ¹²C on the carbon foil shows identical-particle interference around 90° CM.

Nothing about this is announced on the page; students find it in their data.

**Blocked by:** 05

**Status:** ready-for-agent

- [ ] **Elastic amplitude:**
  - the point-Coulomb amplitude with Coulomb phase shifts (Sommerfeld parameter η);
  - a smooth strong-absorption cutoff: partial waves up to the grazing ℓ are absorbed, with a smooth edge a few units of ℓ wide;
  - the grazing ℓ comes from the touching radius R ≈ 1.2(A_beam^⅓ + A_target^⅓) fm + about 2 fm, the same R the classical model will use. Its parameters are tunable and pinned by the tests below.
- [ ] **Identical particles:** for ¹²C on ¹²C, the symmetrised amplitude f(θ) + f(π − θ), with even ℓ only. This replaces ticket 04's classical sum.
- [ ] **Hookup:** the existing kinematics, energy loss and collimator averaging feed the new cross-section unchanged.
- [ ] **State:** publishes `expectedCounts`, nature's expected count for the current Setup, never shown on the page.
- [ ] **Benchmark node tests:**
  - **Rutherford limit:** 2 MeV α on Au matches analytic Rutherford within 1% from 10° to 170°.
  - **Breakdown:** for α on Au at 60° lab, σ/σ_R stays near 1 at low K and falls well below 1 above the barrier, with onset near Farwell & Wegner's (about 25–30 MeV) within a stated tolerance.
  - **Quarter point:** the angle where σ/σ_R = ¼ agrees with the classical r_min(θ) = R within a stated tolerance.
  - **Light targets:** α on C and Al deviate inside the tandem's α range; α on Au does not.
  - **Diffraction:** α on Cu near 40 MeV oscillates past the grazing angle with spacing near π/(kR), within about 20%, and the spacing shrinks at higher K.
  - **Mott:** ¹²C on ¹²C below the barrier matches the Mott formula for identical spin-0 particles within 1%, and is twice the classical sum at θ_CM = 90°.
  - **Collimator:** a Wide collimator lowers a diffraction fringe's contrast, compared with Narrow, at the same angle.
- [ ] **Performance:** a Measurement still starts without a noticeable pause, at every K on both machines. Cache or tabulate the partial-wave sum if needed.
