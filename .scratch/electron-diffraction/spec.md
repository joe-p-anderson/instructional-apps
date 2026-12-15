# Spec: the Electron Diffraction Tool

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new terms defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects ADRs [0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes), [0004](../../docs/adr/0004-activities-stored-as-json.md) (Activities are JSON), [0005](../../docs/adr/0005-state-expression-answer-keys.md) (State expression keys) and [0006](../../docs/adr/0006-log-beside-state.md) (Log beside State). Structure and practice follow the [Rutherford spec](../rutherford/spec.md), including a throwaway mockup reviewed before each Mode is built.

## Problem Statement

In the PHY 2300 matter-waves lab, students test λ = h/p by measuring the rings of a graphite electron diffraction tube, taking graphite's plane spacings as known. They have seen X-ray diffraction, but not the Schrödinger equation.

- **There is one tube.** Groups rotate through it, and the waiting groups need a station worth doing. It must work before or after a group's turn at the tube.
- **The rings arrive unexplained.** Students measure two rings without seeing that each flake gives spots, and that many flakes at random rotations turn spots into rings.
- **The geometry is a jump from XRD.** They know reflection at θ from crystal planes. The tube is transmission, with planes nearly edge-on and a ring at 2θ.
- **The history is a name.** Davisson and Germer's experiment is the textbook confirmation of de Broglie, but students never take its data.
- **The uses are invisible.** Students don't see that an electron microscope contains this same diffraction pattern, or that its image is built from the diffracted beams.

## Solution

A new Tool, **Electron Diffraction** (`electron-diffraction`), listed under PHY 2300, with three Modes in this order: **Davisson–Germer**, **Transmission** and **TEM**. One core Activity of 25–30 minutes uses all three.

| Mode | What it teaches | Used by |
|---|---|---|
| Davisson–Germer | λ = h/p from a reflection experiment, the bridge from XRD | Part 1 |
| Transmission | Spots become rings; which planes make which ring | Part 2 |
| TEM | An image is built from diffracted beams (Abbe) | Part 3 |

**The tube's result stays at the tube.** The Transmission Mode is qualitative: no ruler, and no values for λ, θ or ring size.

**Standalone-only features** have no Tasks: the nickel azimuth (with its sweep and its column in the readings), the off-centre aperture, low magnification and the resolution panel.

### New terms

- **Flake:** one small graphite crystal lying flat in the film, with its own rotation about the beam.
- **Collector reading:** one entry in the Davisson–Germer Mode's Log: the accelerating voltage V, the collector angle φ, the crystal azimuth and the collector current, as the student read it from the needle. Not the Muon Tool's Reading or Rutherford's Measurement.

### Davisson–Germer Mode

- **Apparatus:** a line drawing of an electron gun at normal incidence on a nickel (111) crystal, with a collector on an arm that swings from φ = 20° to 90°, measured from the incident beam.
- **Controls:** V, 20–110 V; collector angle φ, by dragging the arm or by its Control; **Sweep** and its two stops; the current read and **Record**; nickel azimuth and **Sweep azimuth** (Standalone only, preset to the 54 V direction).
- **Meter:** a needle on a 0–5 dial in arbitrary units, marked every 0.2, with 1% noise. No number is shown. The needle pushes a maximum pointer up the scale and leaves it at the highest value reached; **Reset max** brings it back to the needle.
- **No plots:** the page draws no current against angle. Students find the peak from the needle, record it, and plot the CSV themselves.
- **Sweep:** moves the arm from one stop to the other in 2.5 s, whatever the range, so a narrower sweep is slower and the needle lags less. The arm waits 0.3 s at the first stop while the needle settles, then the maximum pointer starts afresh. It records nothing.
- **Sweep stops:** whole degrees from 20° to 90°, at least 5° apart, typed or dragged on the angle scale. They limit only Sweep. They look like part of the scale: small outlined sliders with an index line, and a thicker scale between them.
- **Sweep azimuth:** turns the crystal once around in 5 s with the collector held still, and ends where it began.
- **Layer waves:** a window in the Display that can be minimized. It shows the waves from the top four layers, each weaker than the one above, and the sum of all layers, with each crest marked, so students see the layers go in and out of step as V changes. It says how strong the lobe is against the most the layers can give. It starts open in Standalone mode and minimized in the Activity, because it gives away which voltage is strongest.
- **What students find:** no lobe below about 32 V, where λ is longer than the row spacing. Above that the lobe comes in from 90° and moves inward as V rises. It is strong near 54 V, where the layers are in step, weak between, and strong again near 105 V, where they come back into step.
- **Log:** the student types the current they read and presses Record, which adds a Collector reading at the arm's position. A blank, or a value off the dial, is refused with a hint. Record is locked during a sweep. The table is in its own Display tab. Its azimuth column is hidden in the Activity. Rows can be deleted, and the table copies as CSV.
- **Given on the page:** the row spacing D = 0.215 nm. λ is never shown; students compute it.

### Transmission Mode

- **Detector:** a plain flat detector, dark with light spots, showing (10), (11) and a faint (20). Brightness is rescaled for each number of Flakes, and the page says so.
- **Flake view:** graphite's lattice seen along the beam, over a mosaic of the other Flakes, which fills the view behind it.
- **Spot ↔ plane link:** selecting a spot highlights its planes in the Flake view and names their spacing d. Farther-out spots come from closer-spaced planes. With several Flakes, the picked spot's whole ring is highlighted too.
- **Rotation:** dragging the Flake, or its Control, rotates it. Only the selected Flake turns. With several Flakes, blue circles mark its spots. Its spots leave arcs that fade over 5 s, and a sixth of a turn traces the rings. Changing V clears the arcs.
- **Number of Flakes:** 1, 3, 10, 100 or 1000, at random rotations.
- **Voltage:** 2–5 kV, the bench tube's range. Raising V shrinks the pattern.
- **Side view:** a strip below the other two views, always in sight: beam, the selected planes nearly edge-on, and the detector, labelled θ, 2θ, L and R with no values and a note that angles are exaggerated.

### TEM Mode

- **Specimen:** the same graphite film, at a fixed, labelled 200 kV.
- **Ray diagram:** film, objective lens, back focal plane with the aperture, and image plane. The central, (10) and (11) beams have different colours, and the aperture visibly stops the ones it blocks.
  It has an mrad scale at the aperture, and marks the (10) beam's angle, 11.8 mrad, where it leaves the film. The page says 10 mrad is only 0.57°.
- **Aperture:** "Preset apertures" offers three centred sizes: central beam only, + (10), + (11).
- **Layout:** the diffraction pattern is always in view, with the aperture drawn on it. **Image** and **Ray diagram** are Display tabs beside it. The pane is titled "Diffraction pattern", with the subtitle "in the back focal plane".
- **Show atoms:** a switch that rings the true atom positions on the image, off at first. With + (10), the bright dots are the empty hexagon centres, not atoms.
- **Image:** high magnification, 2.5 nm wide, across the boundary between two Flakes with different rotations:
  - central beam only: blank, no lattice;
  - + (10): a hexagonal lattice pattern in each Flake, so the boundary appears;
  - + (11): finer detail.
- **Standalone only:**
  - **Manual aperture control:** the centre's r and θ and the radius, r and radius in mrad. The aperture also drags on the pattern.
  - **Off-centre aperture:** two more presets. Central beam plus one (10) spot gives 0.213 nm line fringes. One spot without the central beam gives dark-field.
  - **Low magnification:** a mosaic of Flakes. In bright-field they look nearly alike. In dark-field only the Flakes diffracting into the aperture light up.
  - **Resolution panel:** resolution against aperture angle α, with its own V (1–300 kV), λ relativistic and Newtonian, a corrector toggle, and markers at 0.213 and 0.123 nm. It never changes the image, which keeps an ideal lens. It is a minimizable panel in the Ray diagram tab, minimized at first.

## Suggested mockups

One throwaway page per Mode, with rough physics, reviewed by the instructor before that Mode is built. Each shows the variants below side by side or by a switch. The verdict goes back into this spec. Suggested order: Transmission, Davisson–Germer, TEM. Transmission goes first because its linked views are the hardest to fit.

### Mockup 1: Davisson–Germer

**Settled (ticket 02).** The mockup is on the branch `prototype/electron-diffraction-davisson-germer`, commit `a4eee6a`. The section "Davisson–Germer Mode" above describes the result.

```
+-- Controls ---------+-- Display: [ Apparatus ] [ Collector readings (3) ] -----+
| ELECTRON GUN        | +- Waves from each layer - -+   gun                      |
|  V      [==o===] 54 | | Layer 1  ~~~~~~~~~~~~    |    |      20°               |
| COLLECTOR           | | Layer 2  ~~~~~~~~~~~~    |    |         [] stop        |
|  phi    [===o==] 50 | | All      ~~~~~~~~~~~~    |    |           \            |
|  Stops [45] to [60] | +--------------------------+    |            o collector |
|  [ Sweep ]          |                                 |           / \          |
|  Current [3.8][Rec] |  needle + maximum pointer       v        /    [] stop    |
| D = 0.215 nm        |  [ Reset max ]             Ni (111) ---        90°       |
+---------------------+----------------------------------------------------------+
```

| Open point | Verdict |
|---|---|
| Polar trace | Removed, and no azimuth plot either |
| Earlier voltages | No longer applies |
| Meter | Needle only, with a maximum pointer |
| Readings table | A Display tab |
| Noise, Sweep duration | 1%, 2.5 s |
| Lobes at 44 V and 65 V | Left weak, about a quarter of the 54 V peak |

### Mockup 2: Transmission

**Settled (ticket 01).** The mockup is on the branch `prototype/electron-diffraction-transmission`, commit `c495f3f`. The section "Transmission Mode" above describes the result.

```
+-- Controls ---------+-- Display -------------------------------------------+
| BEAM                |  Flake view (along beam)  |  Detector                |
|  V     [===o===]    |     o   o   o             |          .               |
| FILM                |   o  \o  \o   o           |      *       *           |
|  Rotation [=o==]    |     o  \o  \o             |    .     O     .         |
|  Flakes 1 3 10      |       planes, d = 0.213nm |      *       *  <- picked|
|         100 1000    |      (drag to rotate)     |          .               |
|                     +---------------------------+--------------------------+
|                     |  Side view:  beam ---->  //  ----___ 2theta        | |
|                     |              planes at theta        ---___ R       | |
|                     |              <--------------- L ---------------->  | |
+---------------------+------------------------------------------------------+
```

| Open point | Verdict |
|---|---|
| Layout | Side view as a strip below |
| Many Flakes | Mosaic behind the selected Flake |
| Spot trails | Fade over 5 s |
| Selected ring | The whole ring |
| Faint (20) | Kept faint; no Task relies on it |
| Rotation with many Flakes | Turns the selected Flake only |
| Brightness | Rescaled for each number of Flakes, with a note |

### Mockup 3: TEM

```
+-- Controls ---------+-- Display -------------------------------------------+
| PRESET APERTURES    |  [ Image | Ray diagram ]|  Diffraction pattern       |
|  ( ) central only   |  . . . . . / .  .  .    |   in the back focal plane  |
|  (o) + (10)         |   . . . . / .  .  .     |        .  o  .             |
|  ( ) + (11)         |  . . . . /.  .  .       |      o  / - \  o           |
| [ ] Show atoms      |   . . . / .  .  .       |     .  |  O  |  .          |
| STANDALONE ONLY     |  . . . /.  .  .  .      |      o  \ - /  o           |
|  Manual: r, θ,      |  Flake 1 | Flake 2      |        .  o  .             |
|  radius; magnif.    |     scale bar 0.5 nm    |                            |
+---------------------+------------------------------------------------------+
```

Decided (ticket 03):

| Point | Choice |
|---|---|
| Screen | Pattern always in view; Image and Ray diagram in tabs beside it |
| Aperture, Activity | Three presets, no dragging |
| Aperture, Standalone | Presets, dragging, and Controls for r, θ and radius |
| Resolution panel | Minimizable, in the Ray diagram tab, so it is not itself a Display tab and Tasks can hide it |
| Image width | 2.5 nm, so the change from + (10) to + (11) is obvious by eye |
| Atoms | Show atoms switch, off at first |

## User Stories

1. As a PHY 2300 student, I want a station that works before or after my turn at the tube, so that waiting time is useful.
2. As a student, I want to finish the core in 25–30 minutes, so that I can rotate on time.
3. As a student, I want to see the electron gun, nickel crystal and collector, so that I can picture Davisson and Germer's experiment.
4. As a student, I want to change the accelerating voltage continuously, so that I can search for the lobe myself.
5. As a student, I want to swing the collector by dragging it, so that taking data feels like the experiment.
6. As a keyboard user, I want to set the collector angle from its Control, so that I don't need to drag.
7. As a student, I want a live current with a little noise, so that I judge the peak as an experimenter would.
8. As a student, I want the meter to keep the highest value the needle reached, so that I know what to look for when I go back by hand.
9. As a student, I want an automatic Sweep between stops I set, so that I can find the lobe quickly and then look closer.
10. As a student, I want no lobe at low voltage, so that I learn diffraction needs λ shorter than the spacing.
11. As a student, I want the lobe to move inward as V rises, so that I see λ shrink with momentum.
12. As a student, I want the lobe to be strongest near 54 V, so that I see why that voltage is famous, and strong again near 105 V, so that I see the layers come back into step.
13. As a student, I want to record V, φ and the current I read from the needle, so that I build and plot my own data set.
14. As a student, I want to delete a bad Collector reading, so that mistakes don't stay in my data.
15. As a student, I want to copy my readings as CSV, so that I can use them in my lab report.
16. As a student, I want to compute λ from D sin φ and from h/√(2meV), so that I test de Broglie on a second crystal.
17. As a student, I want my answer judged against the angle I set, so that a reasonable reading isn't marked wrong.
18. As a student, I want to see one Flake's spot pattern, so that I start from a single crystal.
19. As a student, I want to pick a spot and see its planes, so that I know which planes make it.
20. As a student, I want to see that closer planes give farther spots, so that I connect the pattern to Bragg's law.
21. As a student, I want to rotate a Flake and watch its spots sweep arcs, so that I see where a ring comes from.
22. As a student, I want to add Flakes in steps, so that I see spots become Debye rings.
23. As a student, I want the pattern to shrink as V rises, so that I recognise what I see at the tube.
24. As a student, I want a side view linked to my spot, so that I see why the beam turns by 2θ, not θ.
25. As a student, I want the side view to say its angles are exaggerated, so that I don't take it as to scale.
26. As a student, I want to see the diffraction pattern inside a microscope, so that I connect the lab to a real instrument.
27. As a student, I want to open the aperture one ring at a time, so that I see the image gain detail as beams are admitted.
28. As a student, I want to see blocked rays in the ray diagram, so that I know why detail disappears.
29. As a student, I want to see the image beside the diffraction pattern, so that I see they come from the same lens.
30. As a curious student, I want to move the aperture onto one spot, so that I can make a dark-field image.
31. As a curious student, I want to compare λ with a lens's real resolution, so that I learn why λ isn't the limit.
32. As a curious student, I want to turn on an aberration corrector, so that I see what the 1998 advance changed.
33. As a student who has seen relativity, I want λ with and without it, so that I see when it matters.
34. As a curious student, I want to rotate the nickel crystal, so that I see its three-fold symmetry.
35. As a student, I want my Setup and readings to survive a reload, so that I don't lose work.
36. As a student, I want to download a Report, so that I can turn in the station's work.
37. As an instructor, I want no λ, θ or ring size shown in the Transmission Mode, so that the tube's measurement isn't given away.
38. As an instructor, I want Standalone-only features hidden in the Activity, so that the station stays on time.
39. As an instructor, I want those features in Standalone mode, so that I can use them in lecture.
40. As an instructor, I want a share link to open a Mode with a given Setup, so that I can hand out a starting point.
41. As an instructor, I want to edit the Activity in the Activity editor, so that I can adjust Tasks without code.
42. As an instructor, I want patterns computed from physics, so that "what if" questions get honest answers.
43. As an instructor, I want the page to state its simplifications, so that students aren't misled.
44. As an instructor, I want the Tool and Activity on the site index and in the README, so that students can find them.

## Implementation Decisions

### Modules

- **Physics engine:** one pure module interface with no DOM, covering every Mode. It may be split internally, but callers and tests use one entry.
- **Modes:** one module per Mode, each owning its Controls and Displays and drawing only what the engine returns.
- **Activity:** one JSON file beside a page made from the framework's template.
- **Layout:** `side`. The framework's Controls bar covers narrow screens.
- **Framework changes:** none.

### Engine: wavelengths

- λ = h/√(2meV) and the relativistic λ = h/√(2meV(1 + eV/2mc²)). At 200 kV they are 2.74 pm and 2.51 pm.
- All patterns use the relativistic form. At 2–5 kV it changes λ by under 0.3%.

### Engine: the nickel lobe

- **Angle:** sin φ = λ/D, with D = 0.215 nm. Refraction at the surface doesn't change this angle, so the students' formula is exact.
- **Strength:** the sum of waves from successive (111) layers, spacing 0.2034 nm, each weaker than the last. It includes:
  - the sideways stacking shift between layers, a phase of ±1/3 of a cycle, with the sign set by azimuth;
  - an inner potential of about 13 V, tuned so the preset azimuth peaks at 54 V.
- **Why both:** layer spacing alone also peaks near 54 V, but by coincidence, and gives no three-fold symmetry. With the shift and no inner potential, the peaks fall near 44 V and 67 V. Neither effect is named on the page (instructor's decision).
- **Azimuth:** lobes every 120° at the preset voltage, with the other three directions peaking at a different voltage, near 69 V in this model.
- **Second maximum:** at the preset azimuth the layers come back into step near 105 V, with the lobe near 34°. The range runs to 110 V so students see it rise and fall.
- **Simplification:** above about 98 V a second set of surface rows, D/√3 = 0.124 nm apart, also gives a lobe, 30° in azimuth from the first set. The mockup leaves it out; ticket 05 decides whether the engine includes it. It never reaches the collector at the preset azimuth.
- **Background:** a smooth diffuse current, small enough not to move the apparent lobe by more than 1°.
- **Expected angles:** 59° at 44 V, 51° at 54 V, 45° at 65 V. The historical value at 54 V is 50°.
- **Noise:** from an injected random source, so tests are reproducible.

### Engine: graphite

- **Spacings:** (10) 0.213 nm, (11) 0.123 nm, (20) 0.107 nm, from a = 0.246 nm.
- **Position:** 2d sin θ = λ and R = L tan 2θ, matching the lab's analysis. At 2–5 kV, 2θ runs from 7.4° to 4.7° for (10), 12.8° to 8.1° for (11) and 14.8° to 9.3° for (20). The detector must hold 15°.
- **Simplification:** a Flake shows all its spots at once. Real Flakes do this because they are only a few layers thick and slightly tilted. The page says "very thin" and goes no further.
- **Flake rotations:** from a fixed seed, so a share link gives the same pattern.
- **Spot strengths:** computed from graphite's structure, not hand-set as in the mockup.
- **Voltage range:** one named constant, 2–5 kV, confirmed by the instructor on 2026-12-15. (Changed during speccing: an earlier figure of about 500 V was corrected by the instructor.)

### Engine: the TEM image

- **Method:** add the amplitudes of the beams the aperture admits, per Flake, and square.
- **Specimen:** treated as absorbing. A perfect lens shows almost no contrast for a specimen that only shifts phase, as real graphite nearly does, so this is a deliberate simplification and is noted on the page.
- **Beam strengths:** from graphite's honeycomb structure, with the correct relative signs, so + (11) sharpens the pattern toward the atom positions.
- **Dark-field brightness:** the intensity each Flake sends through the aperture.

### Engine: resolution

- Blur is the root-sum-square of three terms:
  - diffraction, 0.61 λ/α;
  - spherical aberration, ¼ C_s α³, with C_s = 1 mm;
  - chromatic blur, proportional to α, about (5 nm) × α at 200 kV.
- **Uncorrected, 200 kV:** best about 0.23 nm near 8 mrad. **Corrected** (C_s = 0): about 0.12 nm near 17 mrad. The 1998 result was 0.24 nm to about 0.13 nm.
- The ¼ matters. With the full C_s α³ the best value would be 0.32 nm, which disagrees with real instruments.
- **On the page:** the core image uses an ideal lens, so it shows detail an uncorrected 200 kV microscope couldn't.

### Tool contract

- **State, Davisson–Germer:** `V`, `phi`, `azimuth`, `sweepFrom`, `sweepTo`; published `current`, never shown as a number.
- **State, Transmission:** `V`, `rotation`, `flakes`, `reflection`, and `spot`, which of the reflection's six spots is picked.
- **State, TEM:** `apertureR`, `apertureTheta`, `apertureRadius`, `showAtoms`, `magnification`, `panelV`, `corrector`. The presets set the first three.
- **Log:** the Davisson–Germer Mode's Collector readings, each with a number, `V`, `phi`, `azimuth` and the `current` the student typed. The other Modes have none.
- **Revealable layer:** the TEM Mode's resolution panel, so the Activity can hide it.
- **Not saved:** the maximum pointer, whether the layer waves are open, and spot trails.
- **Listings:** the tool list, site index and README, under PHY 2300.
- **Glossary:** add Flake and Collector reading.

### Core Activity

Three Parts. The Task list is a draft for the instructor to edit in the Activity editor; the conversation settled the Parts, not the wording.

1. **Davisson–Germer, about 12 minutes**
   1. Sweep below and above 32 V, watching the needle, and find the peak at two or three voltages. Question: what happens to the lobe's angle as V rises?
   2. At 54 V, sweep, narrow the stops, then step by hand until the needle meets the maximum pointer. Read the current and record it. Questions: λ from D sin φ, and λ from h/√(2meV).
   3. Repeat near 44 V and 65 V.
2. **Transmission, about 8 minutes**
   1. Pick an inner and an outer spot. Question: which has the closer planes?
   2. Rotate one Flake through a full turn, then go to 1000 Flakes. Question: why rings?
   3. Raise V. Question: what happens to the rings, and why?
   4. Side view. Question: is the beam turned by θ or 2θ?
3. **TEM, about 7 minutes**
   1. Compare image and diffraction pattern with only the central beam admitted.
   2. Admit (10), then (11). Questions: which spots in the + (10) image are the atoms (check with Show atoms), and what must the lens collect to show the planes?

**How λ is judged.** State expressions can't read the Log (ADR 0006). So each λ Task has the student leave the collector on the lobe, and its keys use the live State: `0.215 * sin(rad(phi))` and `1.226 / sqrt(V)`, both in nm. A Condition checks V and that φ is within about 3° of the lobe. A registered Condition type that reads the Log checks that a Collector reading with a matching V and φ was recorded. It doesn't judge the current, which the student typed.

**History in the prompts:** the 1925 accident, the two Thomsons, and Ruska's worry about de Broglie's wavelength, a sentence or two each.

## Testing Decisions

A good test checks behaviour through a public seam, not internals. There are three seams, agreed with the instructor.

1. **The physics engine, with node:test.** Prior art: the Rutherford and Aether engine tests.
   - **Wavelengths:** 0.167 nm at 54 V; 2.51 pm relativistic and 2.74 pm Newtonian at 200 kV.
   - **Nickel:**
     - no lobe below the threshold near 32 V;
     - the current's maximum within 1° of arcsin(λ/D) at 44, 54 and 65 V, background included;
     - strength peaks at 54 ± 1 V at the preset azimuth, and again between 100 and 110 V;
     - the pattern repeats every 120° and not every 60°;
     - lobes at 44 V and 65 V stand clear of the noise.
   - **Graphite:**
     - six spots per reflection, with (11) turned 30° from (10);
     - ring positions match 2d sin θ = λ and R = L tan 2θ;
     - rotating a Flake moves its spots by the same angle and leaves their radius alone;
     - radius falls as V rises.
   - **TEM image:**
     - central beam only gives a uniform image;
     - + (10) gives the 0.246 nm hexagonal period;
     - + (11) adds finer detail with the same period;
     - central beam plus one (10) spot gives 0.213 nm fringes;
     - dark-field lights only the Flakes with a spot in the aperture.
   - **Resolution:** best values near 0.23 nm uncorrected and 0.12 nm corrected at 200 kV.
   - **CSV:** header and one row per Collector reading.
2. **The Activity file, through the runner, with node:test.** Prior art: the Aether Activity tests.
   - Correct answers pass at all three voltages, using the engine's lobe angles.
   - A collector off the lobe, or no Collector reading, fails with useful feedback.
   - Standalone-only Controls are hidden in every Task.
3. **The pages, one thin Playwright file.** Prior art: the Rutherford Standalone spec.
   - All three Modes load in order.
   - Record adds a row, delete removes it, and a reload restores the Log.
   - The aperture and the Display tabs change what is shown.
   - The Activity page loads and its first Task can be submitted.
   - The Tool joins the display-fit list. The Setup-keys spec covers the contract.

No e2e for physics values, drawing or animation timing. Those belong to the engine, or to the eye in the mockups.

## Out of Scope

- **RHEED.**
- **Simulating the bench tube:** no ruler, ring diameters or tube-style bulb.
- **Naming the inner potential or layer stacking** on the page.
- **Tilting a Flake,** Ewald spheres and reciprocal-lattice rods.
- **Aberrations or defocus in the TEM image.**
- **A full TEM column:** no condenser, intermediate or projector lenses.
- **EBSD and Kikuchi bands.** A fourth, Standalone-only EBSD Mode was planned and mocked up (ticket 04), then dropped on 2026-12-15: too much crystallography for PHY 2300, for little payoff.
- **Tasks for the Standalone-only features.**
- **Second-order nickel lobes,** which need more than 100 V.
- **Framework changes.**

## Further Notes

- **Implementation order:** the Transmission mockup, then the others; the engine, test-first; the Tool with one Mode at a time in Part order; the Activity; the Standalone-only features last. The core can ship without them.
- **Time risk:** three λ comparisons in Part 1 take the most time. If a trial runs long, drop 44 V or 65 V first.
- **Sources for the history.** Look at each original before giving it to students; only search results were checked so far.
  - C. Davisson and L. H. Germer, *Phys. Rev.* **30**, 705 (1927), and *Nature* **119**, 558 (1927).
  - G. P. Thomson and A. Reid, *Nature* **119**, 890 (1927).
  - R. K. Gehrenbeck, "Electron diffraction: fifty years ago", *Physics Today* **31**(1), 34 (1978): the best student reading.
  - M. Knoll and E. Ruska, *Z. Phys.* **78**, 318 (1932).
  - E. Ruska, Nobel lecture (1986).
  - M. Haider et al., *Nature* **392**, 768 (1998).
- **Not yet sourced:** Abbe's 1873 theory, and the inner potential and azimuth behaviour of nickel. The engine ticket should check the last two against a LEED reference.
