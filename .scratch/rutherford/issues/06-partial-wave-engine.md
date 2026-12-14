# 06: Nature's partial-wave engine: breakdown, diffraction and Mott

Spec: .scratch/rutherford/spec.md

**What to build:** Counting's data now come from a partial-wave model rather than the analytic formula, so nature behaves like the real world:
- α on Au at high cyclotron energies falls below Rutherford at back angles;
- light foils break down even at tandem energies;
- above the barrier, the counts oscillate with angle as the beam diffracts off the nucleus;
- ¹²C on the carbon foil shows identical-particle interference around 90° CM.

Nothing about this is announced on the page; students find it in their data.

**Blocked by:** 05

**Status:** resolved

- [x] **Elastic amplitude:**
  - the point-Coulomb amplitude with Coulomb phase shifts (Sommerfeld parameter η);
  - a smooth strong-absorption cutoff: partial waves up to the grazing ℓ are absorbed, with a smooth edge a few units of ℓ wide;
  - the grazing ℓ comes from the touching radius R ≈ 1.2(A_beam^⅓ + A_target^⅓) fm + about 2 fm, the same R the classical model will use. Its parameters are tunable and pinned by the tests below.
- [x] **Identical particles:** for ¹²C on ¹²C, the symmetrised amplitude f(θ) + f(π − θ), with even ℓ only. This replaces ticket 04's classical sum.
- [x] **Hookup:** the existing kinematics, energy loss and collimator averaging feed the new cross-section unchanged.
- [x] **State:** publishes `expectedCounts`, nature's expected count for the current Setup, never shown on the page.
- [x] **Benchmark node tests:**
  - **Rutherford limit:** 2 MeV α on Au matches analytic Rutherford within 1% from 10° to 170°.
  - **Breakdown:** for α on Au at 60° lab, σ/σ_R stays near 1 at low K and falls well below 1 above the barrier, with onset near Farwell & Wegner's (about 25–30 MeV) within a stated tolerance.
  - **Quarter point:** the angle where σ/σ_R = ¼ agrees with the classical r_min(θ) = R within a stated tolerance.
  - **Light targets:** α on C and Al deviate inside the tandem's α range; α on Au does not.
  - **Diffraction:** α on Cu near 40 MeV oscillates past the grazing angle with spacing near π/(kR), within about 20%, and the spacing shrinks at higher K.
  - **Mott:** ¹²C on ¹²C below the barrier matches the Mott formula for identical spin-0 particles within 1%, and is twice the classical sum at θ_CM = 90°.
  - **Collimator:** a Wide collimator lowers a diffraction fringe's contrast, compared with Narrow, at the same angle.
- [x] **Performance:** a Measurement still starts without a noticeable pause, at every K on both machines. Cache or tabulate the partial-wave sum if needed.

## Comments

Implemented on branch `rutherford-06-partial-wave-engine`. Notes for later tickets and the instructor:

- **Later (2026-12-13):** recoils are no longer counted for any Setup and the detector threshold is gone (see ticket 04's Comments). ¹²C on C is unchanged: σ_lab = |f(θ) + f(π − θ)|² × the beam's Jacobian at θcm = 2θlab, which the Mott tests still pin.

- **Where:** `tools/rutherford/nature.js`, section "The elastic amplitude". Only `cmCrossSection` changed behaviour (plus `detectedParticles` drops the separate recoil for identical nuclei); kinematics, energy loss, threshold, collimator averaging and `expectedCounts` are unchanged and feed it as before. New exports: `coulombPhaseShift(ℓ, η)`, `ABSORPTION_DIFFUSENESS_FM`. Tests: `tests/unit/rutherford/partial-waves.test.js` (13 tests); in `nature.test.js` the ticket-04 "two nuclei count equally" test is replaced by the Mott tests.
- **Amplitude:** f = f_C + f_N with f_C analytic (−η/(2k sin²(θ/2)) e^{−iη ln sin²(θ/2) + 2iσ₀}) and f_N = Σ(2ℓ+1)e^{2iσ_ℓ}(S_ℓ−1)P_ℓ/(2ik). σ₀ = arg Γ(1+iη) from a complex Stirling series after shifting |z| past 20, then σ_ℓ by the atan(η/ℓ) recurrence. Relativistic k = p_CM/ħc and η = zZe²/(ħcβ) as before.
- **Smooth cutoff, in closest approach rather than directly in ℓ:** S_ℓ = 1/(1 + exp((R − r_ℓ)/δ)), r_ℓ = a + √(a² + (ℓ+½)²/k²), a = η/k. That's a Fermi edge in ℓ centred on the grazing wave (r_ℓ = R) that also behaves properly below the barrier: there every r_ℓ is far outside R and f_N vanishes. A plain Fermi in ℓ about L_g would half-absorb ℓ = 0 when L_g → 0, which put 2–3 % errors into 2 MeV α on Au. δ = 0.5 fm gives an edge 10–90 % width of about 6 units of ℓ for α near the onset (Fermi Δℓ ≈ 1.4), wider for heavy ions. Real S_ℓ (no nuclear refraction).
- **Tuned parameters:** R keeps ticket 04/07's 1.2(A₁^⅓ + A₂^⅓) + 2 fm, now as `particles.js` `TOUCHING_RADIUS = { r0: 1.2, reach: 2 }` (so the classical model draws the same R); δ = 0.5 fm. δ trades the benchmarks off: δ ≥ 0.6 fm washes out α-on-Cu fringes at 40 MeV, δ ≤ 0.4 fm gives about one ℓ unit of edge and a bigger above-Rutherford Fresnel bump before the drop.
- **Benchmarks and tolerances (all pass):**
  - Rutherford limit: 2 MeV α on Au within 1 % of the analytic formula, 10°–170°.
  - Breakdown at 60° lab: σ/σ_R within 2 % for 10–20 MeV; onset (first K with σ/σ_R < 0.9) at **27 MeV**, test tolerance 22–33 MeV (Farwell & Wegner's 25–30 ± 3); < 0.2 at 40 MeV, < 0.01 at 100 MeV. There is a Fresnel rise to 1.03 at 24 MeV before the drop, as in real data.
  - Quarter point: the radius read off θ¼ through r_min(θ) = R comes out a little small, since the recipe is a large-η (Fresnel) result: 3–5 % for α on Au at 28–35 MeV (η ≈ 9; tolerance 5 %), 1–3 % for ¹⁶O on Au at 150–400 MeV (η 20–33; tolerance 3 %). At 50–60 MeV α it is 7–9 % small, so the test stays near the onset.
  - Light targets: α on C and Al within 1 % at 1 MeV, σ/σ_R < 0.5 at 6 MeV and 150°; α on Au within 1 % at 1, 3 and 6 MeV.
  - Diffraction: α on Cu, maxima past the grazing angle 9.1° apart at 40 MeV (π/kR = 7.95°, +15 %) and 7.1° at 60 MeV (6.49°, +9 %); tolerance 20 %.
  - Mott: ¹²C on ¹²C at 5 MeV within 1 % of Mott's formula from 20° to 160° CM; exactly twice the classical sum at 90° CM at 2, 5 and 8 MeV. Not at 12 MeV: the barrier is near 14 MeV lab and absorption already takes 1.2 % at 90° CM there.
  - Collimator: α on Cu at 40 MeV, fringe max/min ratio about 2.1 Narrow, 1.9 Wide (asserted: Wide at least 0.1 lower).
- **Collimator quadrature checked, unchanged:** the 6 × 12 window matches a dense 40 × 96 (and 60 × 120) aperture average to ≤ 10⁻⁴ for Medium and Narrow across 10°–75° for every heavy-ion case tried, including ¹⁶O on Cu at 400 MeV (fringes ~1° apart; pinned by a test). Wide is off by up to 5 % only for ¹⁶O on C near 10°, where fringes are meant to wash out. Larger quadrature errors remain only at kinematic edges: θmax for heavy beams on C, and near 90° lab, where the recoil cross-section is singular and the 10 keV/u threshold cuts it. Those predate this ticket (point Coulomb has them too).
- **Performance:** the partial waves are computed once per beam, foil and energy (cache of 64 keyed on p_CM), so each of the window's 72 points is one Legendre sum. A sweep of every machine × beam × ladder slot × K (14 190 `expectedCounts` calls) averages 0.25 ms per call; worst 2 ms (first call, JIT), ¹⁶O on Au at 400 MeV about 1 ms (467 partial waves). A unit test bounds it at 50 ms.
- The 10 keV/u detector threshold is untouched (under instructor review).
