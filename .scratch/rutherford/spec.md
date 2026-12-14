# Spec: the Rutherford Scattering Tool

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new term **Measurement** defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects [ADR 0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes) and [ADR 0003](../../docs/adr/0003-major-versioned-framework-folder.md). ADRs 0001, 0004 and 0005 only apply once an Activity exists (see Out of Scope). Structure, testing and site listing follow the [Muon decay spec](../muon-decay/spec.md), including its practice of a throwaway mockup reviewed before a Mode is built.

Sources:
- H. Geiger and E. Marsden, *Proc. R. Soc. A* **82**, 495 (1909): the surprise.
- E. Rutherford, *Phil. Mag.* **21**, 669 (1911): the model.
- H. Geiger and E. Marsden, *Phil. Mag.* **25**, 604 (1913): the test.
- G. W. Farwell and H. E. Wegner, *Phys. Rev.* (1954): the breakdown, with 13–42 MeV alphas on heavy nuclei. Later papers cite it as 95, 1212; check the volume before giving it to students.
- J. S. Blair, *Phys. Rev.* (1954): the sharp-cutoff model.
- R. M. Eisberg and C. E. Porter, *Rev. Mod. Phys.* **33**, 190 (1961): review of alpha scattering.
- N. P. Heydenburg and G. M. Temmer, *Phys. Rev.* **104**, 123 (1956): Mott scattering of α on ⁴He.
- D. A. Bromley, J. A. Kuehner and E. Almqvist, *Phys. Rev. Lett.* **4**, 365 (1960): ¹²C on ¹²C.

## Problem Statement

PHY 2300 (Modern Physics) students meet Rutherford scattering as a derivation and a famous picture: alphas, gold foil, a few bouncing back. By this point in the course they have seen relativity, de Broglie waves and the Schrödinger equation. Even so, the experiment stays a story:

- **The surprise is told, not felt.** Students never compare what a plum-pudding atom *can* do to an alpha with what a point nucleus does. So "about 1 in 8000 bounced back" doesn't land as impossible.
- **The four predictions are never tested.** Geiger and Marsden's 1913 paper checked counts ∝ 1/sin⁴(θ/2), ∝ thickness, ∝ (charge)² and ∝ 1/K² separately. Students never take a count, never meet √N, and never deal with the problem Geiger and Marsden solved: the rate falls by more than 10⁵ across the angles, and no single counter handles that range.
- **The model's limits stay invisible.** Rutherford's formula fails once the projectile reaches the nucleus. That failure is how nuclear size was first measured. Above the barrier, the beam behaves as a de Broglie wave and diffracts off the nucleus. For identical nuclei, quantum interference changes the count even with no nuclear force at all. Students who know de Broglie and Schrödinger are ready for these effects, but they have no way to see them.
- **The modern apparatus is unknown.** Today this experiment runs on accelerator beams in a vacuum chamber, with a silicon detector on a rotating arm and a Faraday cup counting beam charge. Students never see how that setup replaces the radium source and the ZnS screen.

## Solution

A new Tool, **Rutherford Scattering** (`rutherford`), with two Modes in history order, **Counting** then **Trajectories**. It is used in Standalone mode, with no Activity yet, uses the standard `side` Panel layout, and is listed under PHY 2300.

- **Counting** is the modern Geiger–Marsden experiment, run as a Measurement series on an accelerator beamline.
  - The data come from "nature": real physics, including the effects that break Rutherford's formula.
  - The Tool shows no model curves. Its one plot, on the log tab, shows counts ÷ beam charge against θ and divides out nothing else. Students log Measurements, export them as CSV and analyse them elsewhere (a spreadsheet, Python or paper), as in Muons.
  - The comparison stays Relative only: no solid angle or atoms/cm² is given.
- **Trajectories** is the model. Students fire projectiles at a point nucleus, or at a Thomson atom, and see how impact parameter b sets the scattering angle θ and the closest approach r_min.

**Intended Activity arc (not built now).** The arc follows the history: Counting (the surprise of back-scattering), then Trajectories (the point-nucleus model), then Counting again (the quantitative test). Extensions use the cyclotron and light foils for the breakdown and diffraction, and ¹²C on carbon for Mott. The Tool is built so that arc can be added later without Tool changes.

**Each Mode starts with a throwaway UI mockup.** The instructor reviews it before that Mode is built, and the verdict is written back into this spec.

### New term

- **Measurement:** one count at fixed settings (machine, beam, K, foil, collimator, arm angle, beam current), run until the Faraday cup's integrator reaches the preset beam charge. It gives one row in the Measurement log. Don't call it a Run: in this repo Run already means one student's work through an Activity.

### Counting Mode

**Apparatus.** A modern scattering chamber, drawn from above:

- **Beam:** an accelerator beam enters through the beam pipe.
- **Target ladder:** holds the foils, in the centre of the chamber.
- **Detector arm:** a rotating arm carries a silicon detector behind a collimator.
- **Faraday cup:** behind the foil, collecting the unscattered beam.

**Mockup verdict** (ticket 01, `prototype/rutherford-counting-mockup` at `0e99904`):

- **Drawing:** a line drawing in theme ink on white, like the other Tools' drawings.
  - A side-view inset of the target ladder shows every slot, with the one in the beam marked. On a narrow Display, where at the label floor it would reach the chamber wall or title, it is left out (ticket 10).
  - The upper half belongs to the detector arm and its label; the beam pipe's labels sit below the pipe (ticket 10).
  - The angle scale has a tick every 5° and a label every 30°.
  - The arm follows the angle Control, and a red bar marks the 10° stop.
- **Controls column** (the framework's 250 px column), grouped by apparatus (**MEASURE** is on the rack, ticket 11):
  - **Accelerator:** machine, beam, K;
  - **Target ladder:** foil;
  - **Detector:** collimator, arm angle;
  - **Beam charge:** preset charge, beam current.
- **Display:** two tabs, **Chamber** and **Measurement log** (see Measurement log). Below them, under both tabs, sits an electronics rack strip: the **MEASURE** / **ABORT** panel button first, then the instruments and the one-line detector description (ticket 11).

**Machines and beam energy.** Machine picker: **RBS tandem** or **Cyclotron**. Beam picker: **p⁺, α²⁺, ¹²C⁶⁺, ¹⁶O⁸⁺**. Each beam is fully stripped, and its charge state is shown as part of its name. The beam energy K (lab kinetic energy) is set by a control whose range depends on the machine and the beam:

| Beam | RBS tandem | Cyclotron |
|---|---|---|
| p⁺ | 0.5–3 MeV | 10–60 MeV |
| α²⁺ | 1–6 MeV | 10–100 MeV |
| ¹²C⁶⁺ | 2–12 MeV | 50–300 MeV |
| ¹⁶O⁸⁺ | 2–15 MeV | 60–400 MeV |

These ranges put each intended effect on exactly one machine:

- **On the tandem:** ¹²C on C stays below the Coulomb barrier, where Mott interference is clean. α on C and α on Al break down within the tandem's range.
- **On the cyclotron:** α on Au breaks down near 25 MeV, and diffraction on Cu shows near 40 MeV.

The K slider steps by 0.05 MeV on the tandem and 1 MeV on the cyclotron.

Accelerator internals (terminal voltage, stripping, RF) are hidden.

**Target ladder.** Au (Z = 79), Ag (47), Cu (29), Al (13) and C (6), each in 2–3 thicknesses.

- Each slot is labelled with its element and its thickness in µm, and nothing else: no density, no areal density.
- The foil is picked from one select listing every slot as element plus thickness (e.g. "Au 0.10 µm").
- Converting thickness to atoms/cm² (with density and molar mass) is the students' job, as it was for Geiger and Marsden.
- Carbon is treated as pure ¹²C.
- The thicknesses are chosen so the beam's mean energy loss in the foil stays under about 2% of K for p and α across their ranges (see Implementation Decisions). That means tens of nm for Au.

**Detector.** A **silicon detector**, described on the page in one line: *a reverse-biased diode that gives a pulse for each particle that stops in it.*

- It is a plain counter with no energy spectrum.
- It counts the scattered beam particles that reach it, and only those: recoiling target nuclei are not counted (instructor's decision, 2026-12-13: "whichever is easiest for students"; this isn't a nuclear physics class). So a heavy beam on a light foil (e.g. ¹⁶O on C) gives zero counts past its maximum lab angle. For ¹²C on C the Mott interference comes from the symmetrised amplitude, which already accounts for both identical nuclei.

**Detector arm.** 10° to 170° (lab), in 0.5° steps.

- The beam pipe and the Faraday cup stop it going below 10°.
- A note says that small-angle scattering is its own field, so the Tool doesn't go there. It shows only when the arm is at the stop.

**Collimator.** Three settings: Wide (±2.5°), Medium (±1°) and Narrow (±0.25°).

- Wide is for the classic Rutherford scan, Narrow for diffraction and Mott fringes.
- Nature averages the cross-section over the collimator's window. A wide collimator therefore washes out fringes and slightly biases the steep forward angles, as a real one does.
- Solid angles are not shown, so rows with different collimators aren't directly comparable. That's part of the lesson.

**Beam charge and current: the modern Geiger–Marsden problem.** Geiger and Marsden could count only 5–90 scintillations a minute. They measured large angles first, while their radon source was strong, and small angles days later, once it had decayed, then put everything on a common scale with the known decay law. The modern equivalents:

- **Preset charge:** 1 nC, 10 nC, 0.1 µC, 1 µC or 10 µC. The Measurement ends when the integrator reaches it. This normalises out the beam current, as the decay law did for them.
- **Beam current:** a Control on log steps, about 1 pA to 100 nA (electrical current). Students turn it down at forward angles and up at back angles.
- **Dead time:** the counter has a real, non-paralysable dead time, so too high a rate silently loses counts.
  - A **"rate high" light** comes on when the rate passes the detector's limit.
  - The Tool never says how many counts were lost. A student who sees the light retakes the Measurement at a lower current.
- **Beam time:** the simulated beam time (charge ÷ current) runs on a clock and is logged. There is no budget: back-angle precision costs visible hours but never blocks a student.

**Instruments.** In the rack strip under the chamber: the integrator (charge climbing to the preset, with a bar), the counter, the beam clock and the rate-high light.

- **Fixed width:** no readout changes width while a Measurement plays, so nothing in the rack moves.
  - The integrator counts in the preset's own unit, with four significant figures of the preset, zero-padded: `05.04 / 10.00 nC`, `0.0503 / 0.1000 µC`. It never switches unit partway.
  - The counter is zero-padded to 7 digits.
  - The beam clock's hours are zero-padded to the width of the Measurement's final beam time.
- **After a Measurement:** the instruments keep showing its values until the next Take resets them.

**Measurement playback.** Animation only, with no instant mode.

- **What plays:** the integrator's charge climbs to the preset, the counter ticks up with a flash per hit at the detector, the beam clock runs, and the rate-high light shows when lit.
- **Flashes:** at most 25 per second of playback. Busier Measurements are thinned, while the counter still shows the full count.
- **Length:** grows with the simulated beam time T, from 2 s to 15 s. That's just barely annoying, so students feel the cost of slow settings. The curve is an S-curve in log T: 2 s up to 1 min of beam time, 15 s from 3 h, and a smoothstep between (see Implementation Decisions).
- **While it plays:** the Controls are locked, and MEASURE becomes **ABORT**. Aborting throws the Measurement away: no log row, so every row is a complete Measurement at its preset charge.
- **When it ends:** the finished Measurement appends a row to the log.
- **Randomness:** every Measurement draws fresh randomness, so repeats show real Poisson scatter.

**Measurement log.** A tab behind the chamber in the Display, full width, one row per Measurement, as Muons does with Readings:

- **Tab:** the tab's badge counts the rows and turns green when there are new ones. Take switches back to Chamber, so every Measurement plays in view.
- **Columns:** number, machine, beam, K, foil element, foil thickness (µm), collimator, arm angle, preset charge, beam current, beam time, counts, and rate-high (yes/no: whether the light came on during it). All 13 fit at full width, with no sideways scrolling.
- **Grouping:** a header row starts each new setup (beam, K, foil, collimator).
- **Order:** newest at the bottom, the same order as the CSV. Rows that had the rate-high light on are marked in red.
- **Deleting:** students can delete rows.
- **Export:** **Download CSV** and **Copy CSV**.
- **Plot:** above the table, counts ÷ beam charge against θ, with ±√N bars, a log/linear toggle and one colour per setup (beam, K, foil, collimator). Hollow points had the rate-high light on. Nothing else that sets the scattering is divided out: thickness, collimator, Z, z and K stay the students' job. No model curve is drawn.

**Persistence.** The Measurement log is the Mode's Log (framework ADR 0006, ticket 23), so the framework autosaves it and a reload brings back the log, its plot and its numbering. Numbering carries on past the highest number left in the log, so a newest row deleted just before a reload gives its number back (no counter is kept outside the Log, because the saved Setup must stay the Setup alone). A share link carries only the Setup keys. (Changed 2026-12-13: the log used to live in memory only.)

### Trajectories Mode

**Mockup verdict** (ticket 02, `prototype/rutherford-trajectories-mockup` at `dc672f4`):

- **Toolbar** above the view: model (Point nucleus / Thomson atom), frame (Lab / CM) and shot (Single / Sheet). Switching the model animates the Thomson sphere collapsing to a point, and back.
- **On the view:** + / − zoom buttons top-right, the touching banner top-centre, the scale bar bottom-centre, and the θ(b) inset bottom-right. The left edge stays clear for the b bracket and its handle.
- **Controls column:** beam, target nucleus, K, the b field, Fire, and the θ and r_min readouts.
- **Single shot:** drag the handle (the blue top end of the b bracket at the view's left edge; ticket 09 replaced the projectile disk, since zoomed in the path has bent before it enters the view) to set b; releasing fires. Or type b in the field: typing moves the handle, and Enter or Fire fires. Dragging updates the field live. The field and Fire are the keyboard route; the handle is mouse and touch only.
- **Sheet:** an animated wavefront of particles, leaving faint trails. A zoom redraws the sheet across the new range at once, finished (ticket 09).
- **Touching:** a flag banner over the view, and the projectile drawn as a disk touching the nucleus disk where the path ends.

**Controls.** Its own beam picker (p, α, ¹²C, ¹⁶O), target nucleus picker (Au, Ag, Cu, Al, C) and K control.

- K runs freely from about 0.5 to 100 MeV, with no machine picker: this Mode is the model, not the apparatus.
- Physics is Newtonian (classical hyperbolas), with no relativity toggle.

**Target model:** **Point nucleus** (default) or **Thomson atom**.

- Thomson is a uniform sphere of positive charge Ze at the element's atomic radius, with the electrons ignored.
- Students find that no Thomson trajectory turns through more than a tiny angle. That's the surprise, explained.

**Firing:**
- **Single shot:** the student drags b (or types it) and fires one projectile. Its path is drawn. A typed b larger than the visible half-height zooms the view out just enough to show it; a small b is accepted at any zoom.
- **Sheet:** a uniform set of parallel trajectories across the visible range of b. It shows that only a tiny range of b near zero scatters past 90°, and it shows the Coulomb "shadow" behind the nucleus. With recoil, one target is drawn fixed at the origin, standing in for many: each path is its own correct two-body path in the chosen frame, and a note says "each path is a separate nucleus; recoil shown in Single shot".

**Readouts:** θ and r_min for the single shot, live. Each is a Revealable layer, so a later Activity can hide it while asking students to predict it. b has no separate readout: the b field shows it live, and it is the student's input. State keeps publishing b, θ and r_min either way.

**Touching radius.** In Point-nucleus mode, the nuclear touching radius R is drawn as a dashed circle labelled "touching distance R = … fm". R = 1.2(A_beam^⅓ + A_target^⅓) + 2 fm: the two nuclear radii plus about 2 fm for the strong force's reach. A trajectory whose r_min would be less than R is drawn ending on that circle, and the projectile (a dot in flight) is then drawn as a solid disk touching the nucleus disk. So that the disks meet, each nucleus is drawn with radius 1.2 A^⅓ + 1 fm, and the two drawn radii sum to R. A flag banner over the view reads "reaches the nucleus: Rutherford no longer applies". This ties the model to the breakdown students can find in Counting.

**Moving target (recoil).** The target nucleus recoils on screen, as the two-body problem requires, with a **Lab / CM** frame toggle (Lab by default). This matters for ¹²C and ¹⁶O on C. A heavy beam can't scatter backwards off a light nucleus in the lab frame (¹⁶O on C has a maximum lab angle of about 48.6°), and equal masses can't pass 90°.

**Zoom.** A continuous zoom with a scale bar, from about 1 Å (atom size) down to a few fm, by plain scroll wheel or trackpad pinch over the view, and + / − buttons on the view. The framework page doesn't scroll, so the wheel takes nothing away. The view always centres on the target's starting position and zooms about it; there is no panning.

- Trajectories are drawn at whatever scale is in view.
- The b control's range follows the zoom: it is the visible half-height, and b clamps into it.
- In Thomson mode, zooming in finds nothing concentrated to scatter from: a powers-of-ten moment.

**Plot.** An inset bottom-right over the view, with a collapse button that shrinks it to a small "θ(b)" tab (open at first; the choice persists): θ against b for the current beam, target and K, with the current single shot marked as a dot. There is no sheet histogram; the 1/sin⁴ derivation stays on paper.

## User Stories

1. As a PHY 2300 student, I want to see a modern scattering chamber with a beam, a target ladder, a detector on a rotating arm and a Faraday cup, so that I can picture how Rutherford scattering is done today.
2. As a student, I want to choose between an RBS tandem and a cyclotron, so that I learn that different questions need different beam energies.
3. As a student, I want to choose the beam particle (p⁺, α²⁺, ¹²C⁶⁺, ¹⁶O⁸⁺), so that I can test how the count depends on the projectile's charge.
4. As a student, I want each beam's charge state shown in its name, so that I can turn beam charge in µC into a number of particles.
5. As a student, I want the beam energy's range to depend on the machine and the beam, so that the machine I choose matters.
6. As a student, I want to choose a foil from Au, Ag, Cu, Al and C, so that I can test how the count depends on the target's charge.
7. As a student, I want two or three thicknesses of each foil, so that I can test that counts grow in proportion to thickness.
8. As a student, I want foils labelled only with their thickness in µm, so that I work out atoms per area myself, as Geiger and Marsden did.
9. As a student, I want to move the detector arm from 10° to 170° in 0.5° steps, so that I can map the angular distribution.
10. As a student, I want a note explaining why the arm can't go below 10°, so that I understand small-angle scattering is a separate problem.
11. As a student, I want a one-line description of the silicon detector as a reverse-biased diode, so that I understand what makes each count without a new detector unit.
12. As a student, I want to choose a Wide, Medium or Narrow collimator, so that I can trade count rate against angular resolution.
13. As a student, I want a wide collimator to blur fine structure, so that I learn why resolution matters when I look for fringes.
14. As a student, I want to set a preset beam charge, so that every Measurement is normalised to the same number of beam particles whatever the current.
15. As a student, I want to set the beam current, so that I can keep the count rate in the detector's range at forward angles and save time at back angles.
16. As a student, I want a "rate high" light that comes on when the rate is too high, so that I know a Measurement may be spoiled.
17. As a student, I want the Tool *not* to tell me how many counts were lost, so that I learn to retake a Measurement at a lower current.
18. As a student, I want to see the simulated beam time for each Measurement, so that I feel what precision at back angles costs.
19. As a student, I want a Measurement to play as an animation with a rising charge, a ticking counter and a beam clock, so that taking data feels like running the experiment.
20. As a student, I want slow Measurements to take noticeably longer to play, so that I plan my current and charge choices.
21. As a student, I want each Measurement to have fresh random counts, so that repeats show real √N scatter.
22. As a student, I want each Measurement added as a row in a log, so that I build up a data set across settings.
23. As a student, I want every row stamped with all its settings, so that I know where each count came from.
24. As a student, I want each row to record whether the rate-high light came on, so that I can drop spoiled Measurements in my analysis.
25. As a student, I want to delete rows from the log, so that I can remove mistakes.
26. As a student, I want to download the log as a CSV file, so that I can fit and plot it in a spreadsheet or Python.
27. As a student, I want to copy the same CSV to the clipboard, so that I can paste it straight into a spreadsheet.
28. As a student, I want counts at low energy and back angles to follow 1/sin⁴(θ/2), so that I can confirm Rutherford's prediction.
29. As a student, I want counts to scale as 1/K² at fixed angle well below the barrier, so that I can test the energy dependence.
30. As a student, I want counts to scale as Z² of the target once I correct for atoms per area, so that I can test the charge dependence.
31. As a student, I want counts to scale as z² of the beam once I convert charge to particles, so that I can test the projectile charge dependence.
32. As a student, I want α on Au at high cyclotron energies to fall below Rutherford at back angles, so that I can find the energy at which the alpha reaches the nucleus.
33. As a student, I want α on light foils to break down even at tandem energies, so that I see that a smaller charge lets the alpha get closer.
34. As a student, I want to estimate the nuclear radius from where the breakdown sets in, so that I repeat the first measurement of nuclear size.
35. As a student, I want counts above the barrier to oscillate with angle, so that I see the beam diffract off the nucleus like a wave.
36. As a student, I want the oscillation spacing to shrink as the beam momentum grows, so that I can check it scales with the de Broglie wavelength.
37. As a student, I want ¹²C on the carbon foil to show interference around 90° in the centre-of-mass frame, so that I see the effect of identical particles with no nuclear force involved.
38. As a student, I want a heavy beam on a light foil to send nothing past a maximum lab angle, so that I discover the kinematics of a heavy projectile.
39. As a student, I want the detector to count only scattered beam particles, so that what I measure is the beam's own scattering, with no recoil counts to untangle. (Changed 2026-12-13 by the instructor's decision; it used to ask for recoil counts.)
40. As a student, I want the thickest foils at low energy to stay close to linear, so that the thickness test isn't spoiled by energy loss.
41. As a student, I want Measurements kept while the page is open, and after a reload, so that I can take a long scan without losing it. (Changed 2026-12-13: the Measurement log is now saved as the Mode's Log.)
42. As a student, I want to choose the beam, target nucleus and K in the Trajectories Mode, so that I can model any setting I measured.
43. As a student, I want to drag the impact parameter b and fire one projectile, so that I see how b sets θ.
44. As a student, I want to fire a sheet of parallel projectiles, so that I see how few come anywhere near the nucleus and scatter far.
45. As a student, I want b, θ and r_min shown as I fire, so that I can connect the geometry to numbers.
46. As a student, I want a θ-against-b plot with my current shot marked, so that I see the whole relationship and where my shot sits on it.
47. As a student, I want the touching radius drawn and a flag when a trajectory reaches it, so that I connect the model's limit to the breakdown I measured.
48. As a student, I want to switch the target to a Thomson atom, so that I see that a spread-out charge can't turn an alpha back.
49. As a student, I want to zoom continuously from atom size down to a few fm, so that I appreciate how small the nucleus is compared with the atom.
50. As a student, I want the scale bar and the b range to follow the zoom, so that I always know what scale I'm looking at.
51. As a student, I want the target to recoil on screen, so that I see momentum shared between projectile and target.
52. As a student, I want to switch between the lab and centre-of-mass frames, so that I understand why a heavy beam can't backscatter off a light target.
53. *(Moved to the framework tracker: [.scratch/framework-v1/issues/16-tool-grid-stacks-when-narrow.md](../framework-v1/issues/16-tool-grid-stacks-when-narrow.md).)*
54. As an instructor, I want the Tool on the site index and in the README under PHY 2300, so that students can find it.
55. As an instructor, I want the Counting data to come from a physics engine rather than hard-coded curves, so that the Tool answers "what if" questions honestly in lecture.
56. As an instructor, I want the engine checked against published benchmarks, so that I can trust the breakdown and Mott results.
57. As an instructor, I want a share link to open the Tool with a given Setup, so that I can hand out a starting point.
58. As a student, I want a plot of my counts per beam charge against angle beside the log, so that I can watch my scan take shape and spot a bad row before I export.
59. As a student, I want to stop a Measurement I started by mistake, so that a wrong setting doesn't cost me the full playback or leave a bad row.
58. As an instructor, I want each Mode's State to publish its Setup, the expected counts and the trajectory readouts, and the Counting Mode to publish the Measurement log as its Log (not State), so that a later Activity can check students' work. (Changed 2026-12-13 by framework ADR 0006: State holds single values only.)
59. As an instructor, I want θ and r_min to be Revealable layers, so that a later Activity can ask for a prediction before showing them.
60. As an instructor, I want the Tool to support a surprise → model → test arc, so that I can build a history-ordered Activity later without changing the Tool.

## Implementation Decisions

### Glossary

Add **Measurement** to GLOSSARY.md as defined above.

### Two engine modules

There are two pure modules with no DOM, each its own test seam: the **nature engine**, behind Counting, and the **classical model**, behind Trajectories. They share only a small table of particle and element data (masses, charges, A, atomic radii, densities). Each Mode's code reads its own engine; neither engine knows the other exists.

### Nature engine (Counting)

- **Particle and element data:** exact masses and charges for p, α, ¹²C and ¹⁶O, and Z, A, density and molar mass for Au, Ag, Cu, Al and C (C as pure ¹²C).
- **Kinematics:** relativistic throughout: momentum, wave number k and the lab↔CM conversion of angle and solid angle (the Jacobian). It also gives:
  - the maximum lab angle for a heavy beam on a light target;
  - the second branch of angles a heavy beam has below that maximum.

  The detector sums the scattered beam particles (both branches for a heavy beam) arriving inside its window; recoiling target nuclei are not counted (instructor's decision, 2026-12-13). For ¹²C on C the symmetrised CM cross-section at the beam's θcm, times the beam's Jacobian, already counts either carbon nucleus arriving there, so there is no separate recoil term.
  - **No detector threshold:** ticket 04 had a 10 keV per nucleon threshold to cut the foil's own slow recoils; with recoils no longer counted it was removed (2026-12-13). Every beam particle the Tool sends is well above it anyway.
- **Elastic cross-section:** a partial-wave sum.
  - **Coulomb part:** the point-Coulomb amplitude with Coulomb phase shifts, using the Sommerfeld parameter η = zZe²/(ħv).
  - **Nuclear part:** a smooth strong-absorption cutoff. The partial waves up to the grazing angular momentum are absorbed, with a smooth edge: a Fermi edge in each wave's closest-approach distance r_ℓ about R, with a diffuseness of 0.5 fm (`ABSORPTION_DIFFUSENESS_FM`). In ℓ that is a few units wide for α near the barrier (10–90 % width about 6 ℓ at the onset) and wider for heavy ions (about 36 ℓ for ¹⁶O on Au at 400 MeV); see ticket 06's Comments. The grazing ℓ comes from the touching radius R, the same R the classical model draws: R ≈ 1.2(A_beam^⅓ + A_target^⅓) fm + about 2 fm. Its radius parameters are tunable, and the benchmark tests pin them.
  - **Identical particles:** for ¹²C on ¹²C (spin 0), the amplitude is symmetrised: f(θ) + f(π − θ), with even ℓ only.
  - **Effects included:** this one model gives Rutherford at low K, the breakdown, diffraction and Mott interference together.
  - **Effects excluded:** resonances, inelastic channels and optical-model fine detail.
- **Foil energy loss:** the cross-section is evaluated at the mean energy in the foil (half the foil's energy loss), using real stopping powers.
  - **Data:** for p and α, the NIST PSTAR and ASTAR tables; for ¹²C and ¹⁶O, effective-charge scaling from the α stopping power, or a short table from a standard source.
  - **Thicknesses:** the engine ticket chooses the ladder's thicknesses so that the mean energy shift stays under about 2% of K for p and α across their K ranges on each machine. That means tens of nm for Au. Heavy ions at the bottom of the tandem's range may exceed 2%; that's real and is allowed. (An earlier conversation figure of 0.25 MeV/µm for 5 MeV α in Au was too low; the true value is roughly twice that, which is why the foils come out so thin.)
  - **Chosen ladder (ticket 04):** Au 0.01, 0.02 and 0.05 µm; Ag 0.02 and 0.05 µm; Cu 0.02 and 0.05 µm; Al 0.05 and 0.10 µm; C 0.05 and 0.10 µm (11 slots). The binding case is α at 1 MeV, the bottom of the tandem's range and near the peak of the α stopping power, where ASTAR allows at most Au 0.053, Ag 0.061, Cu 0.063, Al 0.12 and C 0.11 µm for a 2% mean shift. The largest shifts are then 1.9% for α (Au 0.05 µm at 1 MeV) and 0.8% for p (Au 0.05 µm at 0.5 MeV); on the cyclotron every shift is below 0.2%. ¹²C and ¹⁶O reach about 4% and 5% at 2 MeV on C 0.10 µm. C is amorphous carbon, 2.0 g/cm³, the density of the NIST table used.
- **Collimator averaging:** each collimator has an in-plane half-width (2.5°, 1° or 0.25°) and a circular aperture solid angle. The expected count averages the lab cross-section over the aperture. Solid angles are internal and never shown.
- **Expected counts:** for a Setup, expected counts = (charge ÷ (q·e)) × (atoms/cm² of the foil) × (cross-section averaged over the window) × (solid angle).
- **Measurement generator:**
  - **Input:** a Setup (machine, beam, K, foil slot, collimator, angle, preset charge, current) and an injected random source.
  - **True counts:** Poisson with the expected mean.
  - **Dead time:** a non-paralysable dead time τ (around 10 µs) gives the recorded count.
  - **Rate-high:** true if the recorded rate passed the light's threshold, about 5 kHz, set so losses are already a few % when the light comes on.
  - **Output:** recorded counts, beam time (charge ÷ current), the rate-high flag, and an ordered list of hit times for the animation, thinned to a drawable number when the rate is high.
  - **Randomness:** fresh for each Measurement in the Tool; injected and reproducible in tests.
- **Playback length:** a function maps beam time T to animation length L, the mockup's S-curve: x = clamp(log₁₀(T / 60 s) / log₁₀ 180, 0, 1), L = 2 s + 13 s · x²(3 − 2x). So 2 s up to 1 min of beam time, 15 s from 3 h.
- **CSV text:**
  - **Header block:** names the Tool and states that the data are relative (no solid angle or areal density given).
  - **Columns:** one row per Measurement, as a CSV header line: `measurement,machine,beam,K_MeV,foil,thickness_um,collimator,angle_deg,charge_uC,current_nA,beam_time_s,counts,rate_high`.
  - **Beam names:** `p+`, `alpha2+`, `12C6+`, `16O8+`: ASCII, with the charge state, matching the on-screen names one to one.

### Classical model (Trajectories)

- **Point nucleus:** Newtonian Coulomb scattering. θ(b) = 2·arctan(d/2b), with d = zZe²/K in the CM frame; r_min = (d/2)(1 + 1/sin(θ/2)). Paths are hyperbolas.
- **Thomson atom:** a uniform sphere of charge Ze at the element's atomic radius, with the electrons ignored. The force is Coulomb outside the sphere and linear inside it. Paths are integrated numerically.
- **Two-body motion:** projectile and target both move, integrated in the CM frame and drawn in either the lab or the CM frame. Lab θ comes from CM θ through the standard conversion, including the maximum lab angle for a heavier projectile.
- **Touching:** a trajectory whose closest approach would be less than R stops at R and carries a "touching" flag. R is shared with the nature engine.
- **Sheet:** gives N parallel trajectories, evenly spaced in b across a requested range.
- **Outputs for a single shot:** b, θ (lab and CM), r_min, the touching flag, and the path as a list of points for both bodies.
- **θ(b) curve:** sampled for the plot, in the current frame.

### Tool

- **Contract:** framework v1's, Tool id `rutherford`, title "Rutherford Scattering". Two Modes in this order: `counting` (title "Counting") and `trajectories` (title "Trajectories"). Panel layout `side`.
- **Counting Mode State:**
  - **Setup keys:** `machine`, `beam`, `K`, `foil`, `thickness`, `collimator`, `angle`, `charge`, `current`.
  - **Expected counts:** published as `expectedCounts`: nature's expected count for the current Setup, for a future Activity to grade against. It is never shown on the page.
- **Counting Mode Log** (framework ADR 0006): the Measurement log, published as the Mode's `log`, not State. Each entry holds its number `n`, its Setup, counts, beam time and rate-high flag, all described. Taking or deleting a Measurement changes the Log.
- **Trajectories Mode State:**
  - **Setup keys:** `beam`, `target`, `K`, `model` (`point` | `thomson`), `frame` (`lab` | `cm`), `b`, `zoom`.
  - **Published:** `theta`, `thetaCM`, `rmin`, `touching`.
- **Revealable layers:** the θ and r_min readouts in Trajectories (b is shown by its input field).
- **Persistence:** the framework autosaves and restores the Counting Log with the Setup. A share link carries only Setup keys.
- **Listings:** add the Tool to the tool list, the site index and the README under PHY 2300.
- **Framework changes:** none expected.

## Testing Decisions

A good test checks behaviour through a public seam, not internals. There are three seams. Most of the coverage is in the two engines; e2e stays thin, as in the Muons spec.

1. **Nature engine, with node:test** (prior art: the Muons and Aether engine unit tests).
   - **Rutherford limit:** well below the barrier (e.g. 2 MeV α on Au), the partial-wave cross-section matches the analytic Rutherford formula within 1% from 10° to 170°.
   - **Scalings below the barrier:** at fixed angle, the cross-section scales as 1/K², as Z² of the target and as z² of the beam, within 1%.
   - **Kinematics:**
     - The lab↔CM conversions round-trip.
     - ¹⁶O on C gives zero counts past about 48.6° lab.
     - ¹²C on C gives nothing past 90° lab.
     - p on Au is within 1% of the fixed-target limit.
   - **Breakdown:**
     - For α on Au at 60° lab, σ/σ_R stays near 1 at low K and falls well below 1 above the barrier. The onset is near Farwell & Wegner's (about 25–30 MeV), within a stated tolerance.
     - The quarter-point angle (where σ/σ_R = ¼) agrees with the classical r_min(θ) = R within a stated tolerance.
   - **Light targets:** α on C and Al deviate from Rutherford inside the tandem's α range; α on Au does not.
   - **Diffraction:** α on Cu near 40 MeV shows oscillations in σ/σ_R past the grazing angle, with spacing near π/(kR) within about 20%. The spacing shrinks at higher K.
   - **Mott:**
     - For ¹²C on ¹²C below the barrier, the cross-section matches the Mott formula for identical spin-0 particles within 1%.
     - At θ_CM = 90° it is twice the classical (non-interfering) sum.
   - **Energy loss:** for every foil slot, p and α keep the mean energy shift under 2% of K across their ranges.
   - **Collimator averaging:** a wide collimator lowers the contrast of a diffraction fringe, compared with a narrow one, at the same angle.
   - **Measurement generator, with an injected random source:**
     - Reproducible for a fixed source.
     - The mean count over many Measurements matches the expected count when the rate is low.
     - Dead-time losses follow the non-paralysable formula.
     - The rate-high flag sets above the threshold and not below it.
     - Beam time = charge ÷ current.
   - **Playback length:** rises monotonically with beam time, from the minimum to the maximum.
   - **CSV text:** has the header block, the stated columns, one row per Measurement, and the rate-high flag.
2. **Classical model, with node:test.**
   - **Point nucleus:**
     - θ(b) and r_min match the analytic formulas.
     - b = 0 gives θ = 180° and r_min = d.
     - Numerically integrated paths agree with the analytic θ within a small tolerance.
   - **Thomson atom:** for α on Au at a few MeV, the largest deflection over all b is a tiny fraction of a degree.
   - **Two-body:**
     - Momentum is conserved along the path.
     - Lab θ for a heavy beam never exceeds the maximum lab angle.
     - Lab and CM θ agree as the target mass → ∞.
   - **Touching:** the flag sets exactly when the analytic r_min < R.
   - **Sheet:** gives N evenly spaced b values over the requested range.
3. **Playwright Standalone page, one spec file** (prior art: the Muons Standalone spec).
   - **Page:** both Mode tabs load, in order, and the title is right.
   - **Counting:**
     - A Measurement plays to the end and adds one log row with counts and beam time.
     - Stop (discard) during a Measurement adds no row.
     - Deleting the row removes it.
     - Copy CSV gives text with the header and the row.
   - **Trajectories:** firing a single shot shows the θ and r_min readouts beside the b field, and State publishes b, θ and r_min.
   - **Share link and reload:** after a Measurement, a share link carries only Setup keys, and a reload brings back the log, its plot and its numbering.
   - **Display fit and Tool contract:** add the Tool to the display-fit spec's list. The existing Setup-keys contract spec covers it automatically.
   - **E2e budget:** no e2e for physics values, the animation's timing, dead time or drawing. Those belong to the engines, or to the eye during the mockup.

## Out of Scope

- **Activities:** no guided Activity, Tasks, Conditions or Report for now. State publishes the values a later Activity needs, and the readouts are Revealable layers.
- **Model overlays in Counting:** no Rutherford or Thomson curves over the data. The log tab's plot shows only counts ÷ beam charge. Fitting happens outside the app.
- **Narrow screens:** stacking the Controls above the Display on narrow frames is a framework change, tracked in framework-v1 issue 13, not here.
- **Absolute cross-sections:** no solid angle and no areal density are given. Data are Relative only.
- **Detector energy spectrum:** no pulse-height spectrum, energy gating or particle identification.
- **Inelastic scattering and nuclear levels.**
- **Resonances:** no compound-nucleus resonance structure in energy scans.
- **Optical-model fine detail:** no nuclear rainbow, and no fitted potentials per beam-and-foil pair.
- **Small-angle physics:** no electron screening, multiple scattering or direct-beam halo; the arm stops at 10°.
- **An electron beam** and electron-scattering form factors.
- **Relativity in Trajectories:** the model stays Newtonian. Nature is relativistic, silently.
- **Sheet histogram in Trajectories.**
- **Instant Measurements:** every Measurement animates.
- **Beam-time budget.**
- **Measurements in share links:** a share link never carries the log.
- **Accelerator internals:** no terminal voltage, stripper or RF.
- **Framework changes.**

## Further Notes

- **Mockup first.** The first tickets are throwaway mockups, Counting first, reviewed by the instructor before that Mode is built. Physics in the mockups can be rough; the engine tickets pin it down.
  - **Counting mockup:** the chamber drawing from above, with beam pipe, ladder, arm, collimator and Faraday cup. Also the Controls column (machine, beam, K, foil, collimator, angle, charge, current), the counter, integrator, beam clock and rate-high light, the Measurement animation and its length curve, the log table, and how it all fits in the `side` layout.
  - **Trajectories mockup:** the zoomable view with the scale bar, single shot and sheet, the touching circle and flag, the Thomson sphere, recoil with the lab/CM toggle, the readouts, and the θ(b) plot.
- **Implementation order:** a natural order is:
  1. Counting mockup.
  2. Trajectories mockup.
  3. Nature engine, test-first.
  4. Classical model, test-first.
  5. Tool shell with both Modes.
  6. Counting Mode: apparatus, Controls, Measurement animation, log, CSV.
  7. Trajectories Mode.
  8. Listings, glossary and e2e.
- **History for the future Activity.** In 1909, Geiger and Marsden saw about 1 in 8000 alphas turn back by more than 90°. In 1911, Rutherford's point-nucleus single-scattering model predicted the angle, thickness, (charge)² and 1/v⁴ dependences. In 1913, Geiger and Marsden counted over 100,000 scintillations from 5° to 150° and confirmed all four. Their radon source decaying between the large-angle and small-angle sessions is the historical counterpart of the beam-current Control and the preset charge.
- **Classical validity.** Rutherford's classical formula is exactly the quantum answer for a pure Coulomb potential. The classical picture of definite paths is valid when η ≫ 1 (about 30 for α on Au at a few MeV, about 1 for p on C). That makes a good discussion point beside the Trajectories Mode.
- **Reading list for students** (most digestible first):
  - HyperPhysics "Evidence for Nuclear Interaction".
  - Geiger & Marsden 1913.
  - Feynman Lectures Vol. III on identical particles, which uses α-on-α scattering at 90° as its example. Check whether that's §3-4 or Ch. 4 before assigning.
  - The abstract and key figure of Heydenburg & Temmer 1956.
  - Eisberg & Porter 1961, early sections only.
  - Farwell & Wegner 1954.
  - Bromley et al. 1960, as a stretch reading.
