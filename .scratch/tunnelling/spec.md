# Spec: the Tunnelling Tool

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new terms defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects ADRs [0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes), [0004](../../docs/adr/0004-activities-stored-as-json.md) (Activities are JSON), [0005](../../docs/adr/0005-state-expression-answer-keys.md) (State expression keys) and [0006](../../docs/adr/0006-log-beside-state.md) (Log beside State). Structure and practice follow the [Electron Diffraction spec](../electron-diffraction/spec.md), including a throwaway mockup reviewed before each Mode is built.

Items marked **(proposed)** were filled in while writing this spec and were not discussed with the instructor. The mockup reviews are the place to change them.

## Problem Statement

PHY 2300 has no lab on barrier penetration. The instructor wants one whose main point is that **a wave decays exponentially where it can't propagate, and some of it gets through if the barrier is thin**, for matter waves and for electromagnetic waves.

- **This isn't a quantum mechanics class.** Students won't solve wells or match boundary conditions, so the idea has to come from seeing and measuring.
- **The microwave bench can't carry the theory.** Two prisms with a gap show the decay well, but their wave mechanics is out of scope. On its own the result looks unrelated to the Schrödinger equation.
- **No electron tunnelling apparatus is on hand.** Students can't vary an ångström-scale gap for real.
- **Groups rotate.** The waiting groups need a station that works before or after the bench.
- **A common wrong picture survives lecture:** that an electron loses energy crossing a barrier, so it comes out with a longer wavelength.

## Solution

One lab period with two stations, in either order, and a write-up that compares them.

| Station | What students do | What they take away |
|---|---|---|
| Microwave bench | Measure the signal through two prisms as the gap widens | ln(signal) against gap is straight at larger gaps, with a decay length of about a centimetre or less |
| Tunnelling Tool, about 30 min | Explore a step and a barrier, then measure an STM's tip height at several target currents | The same straight line for electrons, with a decay length near 0.05 nm |

The new Tool, **Tunnelling** (`tunnelling`), is listed under PHY 2300, with three Modes in this order:

| Mode | What it teaches | Used by |
|---|---|---|
| Step and barrier | The sign of E − V decides sine or exponential; a thin barrier lets some of the tail through | Part 1, about 8 min |
| STM | Two metals and a bias: the work function sets the barrier, the bias sets which electrons can cross, and the gap sets how many do. Feedback turns that into an instrument | Part 2, about 21 min |
| Alpha decay | The same law sets half-lives over 24 orders of magnitude | Standalone mode; built last |

**The Tool shows electrons and alphas only.** Microwaves appear at the bench and in the write-up, never as a Mode or a switch.

### New terms

- **Tip height:** how far the STM's tip has moved away from its starting position, in nm. It is a change, not the gap itself, which a real STM doesn't know. It is negative when the tip has moved in.
- **Bias:** the sample's voltage relative to the tip, in V.
- **Target current:** the current the feedback loop tries to hold by moving the tip.
- **Tip reading:** one entry in the STM Mode's Log: the sample, bias, tip height and current recorded there. Not the Muon Tool's Reading or Electron Diffraction's Collector reading.
- **Decay length:** the distance over which a measured signal (current or intensity) falls by 1/e. For an electron it is 1/(2κ), because the wave itself falls as e^(−κx).

### Step and barrier Mode

- **Model:** the instructor's [Desmos graph](https://www.desmos.com/calculator/esljqgcevw): ψ animated on the E line, over a shaded V(x). That graph is titled "Barrier" but shows the step. The barrier is the same drawing, cut off at a finite width.
- **Controls:** Step or Barrier; E; V₀ (adjustable in the Activity too); barrier width L; play and pause.
- **Step:** E slides smoothly through V₀.
  - Above V₀, the wave past the step is a sine with a longer wavelength, which grows without limit as E comes down to V₀.
  - Below V₀, it is a decaying exponential that gets shorter as E falls further.
- **Barrier:** the tail that reaches the far side goes on as a travelling wave with **the original wavelength** and a smaller amplitude.
- **Fixed axes:** the graph keeps its scale and size at every Setup. Where ψ is taller than the graph, inside a barrier with E just above V₀, it is cut off. Nothing rescales to fit ψ, and no text beside the graph may change its size.
- **Parts, always shown:** the incident, reflected and transmitted waves, in rows below the graph, in their own colours. The transmitted wave shares the incident wave's row, magnified × 10ⁿ when faint.
- **Flux boxes, always shown:** a fixed box over each part, for the step and the barrier. Height is amplitude squared and length is proportional to speed, so the areas are in the ratio 1 : R : T. They are never magnified. They hide with the T and R bars.
- **T and R:** two bars that add to 1, with T also as a number, since a bar can't show a T below about 1%. They are the fractions of electrons transmitted and reflected, which are ratios of probability flux: height squared times speed. At a barrier the speed is the same on both sides, so T is just height squared and falls roughly as e^(−2κL) while ψ falls roughly as e^(−κx). The page doesn't explain the factor of 2.
- **A step with E above V₀** needs the speed. With k in front and l past the step, the reflected amplitude is (k − l)/(k + l), the transmitted one is F = 2k/(k + l), and T = F² l/k. The flux boxes show this.
- **A step with E below V₀** gives R = 1 exactly, although the wave reaches into it.
- **Given, not derived:** κ = √(2m(V₀ − E))/ħ, with the value of κ shown.
- **Wording:** the page shows E − V with its sign, and never says "negative kinetic energy".

### STM Mode

Redesigned with the instructor on 2026-12-16, after the first mockup (`b92050d`) taught little beyond a spreadsheet slope.

**Main idea: two metals and a bias.** The work function sets the barrier's height, the bias opens a window of electrons that can cross, and the gap sets how much of the wave gets through. Feedback follows as a use of it.

- **Energy diagram, the smaller picture:** filled levels in the tip on the left, the barrier across the gap, filled levels in the sample on the right. It shows φ on both sides, the window eV wide, and two tails, one from each metal, with their overlap shaded. The tails are drawn at the source's highest filled level, where electrons cross most easily and which the current formula uses. A key names the yellow bias window.
- **No energy slider.** An STM sets the bias, not an electron's energy. At 0.1 V, energy within the window changes the rate by only 7 to 20%; at 1 V, by a factor of 2 to 6. Part 1 already has an E Control.
- **Microscope, the larger picture, linked to it:** the same gap, seen as a tip above atoms. ψ is shaded outside both metals, in the tip's colour and the sample's, and their overlap in the current's colour. The overlap is strengthened so that it can be seen, and a note says so: the current falls much faster than the purple fades. Both pictures are always visible. They stack on a narrow screen.
- **One picture of the atoms for every metal and the unknown,** marked "not to scale". The radii, the bonds and the step don't change with the metal; only the waves do. The step is 0.81 to 0.82 of the bond length for all four, so one drawing has the right proportions. During a scan, heights over the atoms are scaled so that the gap holds steady with feedback on and the tip stays level with it off.
- **The idea from Bardeen, not the formalism:** current flows from filled levels to empty ones at the same energy, so V = 0 gives no net current and a small bias gives a current proportional to V. No matrix element, transition rate or density of states on the page. In words: the electron can cross where the two waves overlap, the overlap falls as e^(−κd), and the current goes as its square. The page doesn't say this: the instructor covers amplitude and probability in lecture.
- **Sample:** four named metals, with their work functions, and one **unknown** picked at random from the four and kept for the whole Part.
- **The unknown's barrier** is drawn at a generic height and gap and marked φ = ?, because a true drawing would give the answer away. Its top edge is dashed, to say that the height isn't known. Students can still name the metal without the graph, by comparing how fast the current falls on each named metal; that is accepted.
- **No number for the gap.** The diagram draws one, but only the tip height is read out.
- **Bias:** −1 to +1 V. It tilts the barrier and shifts the sample's levels, and its sign sets which way electrons go. It stays below φ/e, so there is no field emission.
- **Feedback off:** students move the tip themselves.
- **Feedback on:** the loop moves the tip until the size of the current matches the target. No gain Control. Students read the tip height it settles at.
- **At V = 0 with feedback on,** the loop finds no current and drives the tip into the sample. The page says what happened and offers Retract. Tip readings and the unknown are kept.
- **Record** adds a Tip reading. With feedback on it waits until the current has stayed within 6% of the target for 0.6 s, and its label says so. The table copies as CSV. **The page doesn't graph or fit the Tip readings.**
- **Scan:** from an upper terrace over the edge of a single-atom step to the lower one. One graph shows **tip height and current together** against position, so the two kinds of scan can be compared: with feedback on the tip height changes and the current is held, and with it off the reverse. Two tracks share the position axis: tip height above, the size of the current below on a log scale, so that both terraces can be read. The latest scan of each kind is kept, solid for feedback on and dashed for off.
- **The loop lags at the step,** so the current dips to a third or half of its target. The dip stays, and the page doesn't explain it: a Task asks.
- **Stated simplifications:** tip and sample are the same metal, so the barrier height equals the work function. A real STM measures an average over tip and sample, and often a lower value.

### Alpha decay Mode

- **Display:** a Coulomb barrier with the alpha's energy as a line across it, from the nuclear radius out to where the two meet.
- **Slices:** the barrier is cut into thin flat barriers. Each has its own κ and multiplies the transmission by its own e^(−2κΔr). This is the first Mode repeated, with E − V changing from slice to slice.
- **Half-life:** T times the number of times per second the alpha hits the wall, about 10²¹, gives a predicted half-life beside the measured one.
- **Isotopes:** at least Po-212, Po-210, Ra-226, U-238 and Th-232. Half-lives run from 0.3 µs to 14 billion years.
- **Comparison plot:** log half-life against alpha energy, with measured and predicted points.
- **Honest limits:** the page says predictions are good to about a factor of 10 to 100, and that they depend strongly on the assumed nuclear radius.

## Mockup stage

**Nothing in a Mode is built until its mockup is approved.** One throwaway page per Mode, with rough physics, opened and judged by the instructor. Each page shows the variants below by a switch.

For each mockup:

- It lives on its own branch, `prototype/tunnelling-<mode>`, and is never merged into the Tool.
- It is checked at laptop size (1280 × 800) and on a narrow screen (390 × 812).
- The instructor's verdict goes in the mockup ticket under `## Answer`, naming the branch, the commit and the choice for each open point.
- This spec's section for the Mode is then updated to match, before its build tickets start.

| Order | Mockup | Why here | Blocks |
|---|---|---|---|
| 1 | Step and barrier | First in the Activity, and the hardest drawing: a decaying wave that must stay visible | Step and barrier build, Part 1 |
| 2 | STM | Decides how the measurement feels | STM build, Part 2 |
| 3 | Alpha decay | Outside the Activity, so it can wait until the core ships | Alpha decay build only |

Mockups 1 and 2 don't depend on each other and can be made at the same time. The physics engine needs no mockup.

### Mockup 1: Step and barrier (approved)

Settled in [ticket 01](issues/01-mockup-step-and-barrier.md), whose Answer gives each choice. The final page is commit `2143c2f` on `prototype/tunnelling-step-and-barrier`.

```
+-- Controls ---------+-- Display -------------------------------------------+
| POTENTIAL           |                   ___________                        |
|  ( Step | Barrier ) |                  |###########|                       |
|  V0    [===o==] 5.0 |  E - /\-/\-/\-/\-|\_#########|-.~-.~-.~-.~  psi      |
|  L     [==o===] 0.30|  ________________|###########|____________________   |
| ELECTRON            |   incident   [/\/\]           [~.~.] transmitted     |
|  E     [==o===] 3.0 |   reflected  [/\/\]              [ ] = flux box      |
| WAVE                |                                                      |
|  [ Pause ]          |  R = 0.9515 [.#########|#.........] T = 0.0485       |
|                     |  E - V = -2.00 eV   wavelength = 0.708 nm   kappa    |
+---------------------+------------------------------------------------------+
```

### Mockup 2: STM (approved)

Settled in [ticket 02](issues/02-mockup-stm.md), whose Answer gives each choice. The final page is commit `f640242` on `prototype/tunnelling-stm`.

```
+-- Controls ---------+-- Display: [ Microscope ] [ Tip readings (5) ] ------+
| VIEW                |            \     /  tip        | ENERGY    ____      |
|  ( Measure | Scan ) |             \   /              |      ____/    |     |
| SAMPLE              |              \_/  tip's psi    |     |phi/    |     |
|  Ca 2.87  Mg 3.66   |               o                | ####| \_  _/  |     |
|  W  4.55  Pt 5.65   |             ::::: overlap      | ####|   \/    |     |
|  Unknown            |  . . . . . . . sample's psi    | ####| overlap |#### |
| BIAS                |  o o o o o o o|o o o o o       |     |<- gap ->|     |
|  V     [===o==] 0.10+--------------------------------+                     |
| FEEDBACK            |  Scan view only: tip height    |                     |
|  ( Off | On )       |  and current against position  |                     |
|  Target [==o=] 1 nA +--------------------------------+---------------------+
|  Height [=o==] 0.16 | Current 1.00 nA [----|o-----]   Tip height 0.160 nm |
|  [ Record ]         | Feedback: holding 1 nA                              |
+---------------------+-----------------------------------------------------+
```

| Point | Variants | Chosen |
|---|---|---|
| Wave drawing | Two overlapping tails, chosen by the instructor. | Settled |
| ψ shading over the atoms | A: both tails and their overlap. B: tails only. C: none. | **A**, with a note |
| Scan graph | A: one plot with two vertical axes. B: two stacked tracks on one position axis. | **B**, with the current on a log scale |
| Scans kept | A: the latest of each kind, feedback on and off, together. B: only the latest scan. | **A** |

The timed trial moved to [ticket 08](issues/08-activity-part-2.md) and blocks nothing.

### Mockup 3: Alpha decay

```
+-- Controls ---------+-- Display: [ Barrier ] [ All isotopes ] -------------+
| ISOTOPE             |  V |\                                                |
|  [ Po-212      v ]  |    ||\                                               |
| BARRIER             |    ||||\                                             |
|  Slices [==o===] 20 |    ||||||\__                                         |
|                     |  E |--------|||----------------- alpha energy        |
| T         = 9e-15   |  __|___R_____________b__________________ r           |
| hits/s    = 1e21    |                                                      |
| predicted = ...     |  Predicted [....o...............]  6e-8 s            |
| measured  = ...     |  Measured  [.....o..............]  3e-7 s            |
+---------------------+------------------------------------------------------+
```

| Open point | Variants | Suggestion |
|---|---|---|
| Nuclear radius | A: fixed, r₀ = 1.2 fm. B: a Control, 1.1–1.3 fm. | **B**: shows why absolute half-lives are uncertain while the trend holds |
| Slices | A: 5 to 50, chosen by the student. B: fixed. | **A** |
| Comparison axis | A: energy. B: 1/√energy, which is nearly straight. | **A**, with **B** as a switch |
| Number of isotopes | A: the five above. B: 10 to 15, with several from one element. | **B**, if the plot stays readable |

## User Stories

1. As a PHY 2300 student, I want a station that works before or after my turn at the microwave bench, so that waiting time is useful.
2. As a student, I want to finish the Tool station in about 30 minutes, so that I can rotate on time.
3. As a student, I want to see an electron wave meet a step, so that I have a picture before any formula.
4. As a student, I want to slide E smoothly through V₀, so that I see a sine turn into an exponential.
5. As a student, I want the wavelength past the step to lengthen as E falls toward V₀, so that I connect wavelength to E − V.
6. As a student, I want the tail to get shorter as E drops further below V₀, so that I see what sets κ.
7. As a student, I want to cut the step off into a barrier, so that I see where the rest of the tail goes.
8. As a student, I want to widen the barrier and watch the transmitted wave shrink, so that I see that width controls tunnelling.
9. As a student, I want the transmitted wave to keep its wavelength, so that I learn the electron loses no energy.
10. As a student, I want to see the incident and reflected waves separately, so that I understand the pattern in front of the barrier.
11. As a student, I want T and R as bars that add to 1, so that I know what an experiment measures.
12. As a student, I want T as a number too, so that I can read it when the bar is too small to see.
13. As a student, I want to find that a step reflects everything when E is below V₀, so that reaching in and getting through become separate ideas.
14. As a student, I want to compare T at two widths with e^(−2κL), so that I use the right exponent later.
15. As a student, I want to pause the wave, so that I can compare wavelengths.
16. As a student, I want to predict before the bars are shown, so that I test my own idea.
17. As a student, I want to hold the current at a target by moving the tip myself, so that I know what a feedback loop does before I use one.
18. As a student, I want some noise in the current, so that I judge my data as an experimenter would.
19. As a student, I want to record Tip readings with one press, so that I spend my time on the analysis.
20. As a student, I want to delete a bad Tip reading, so that mistakes don't stay in my data.
21. As a student, I want to copy my Tip readings as CSV, so that I can plot them beside my microwave data.
22. As a student, I want to find the unknown metal from my own slope, so that the graph has a purpose.
23. As a student, I want the work-function table on the page, so that I don't have to search for values.
24. As a student, I want my sample to stay the same after a reload, so that my data still matches it.
25. As a student, I want to scan over an atomic step with feedback on, so that I see what an STM is for.
26. As a student, I want to predict the current past the step with feedback off from my own decay length, so that the first measurement pays off.
27. As a student, I want my Setup and Tip readings to survive a reload, so that I don't lose work.
28. As a student, I want to download a Report, so that I can turn in the station's work.
29. As a student, I want to compare the microwave and STM decay lengths in my write-up, so that I see one law at two scales.
30. As a keyboard user, I want every Control to work without dragging, so that I can do the whole station.
31. As a student sensitive to motion, I want the wave to start paused when my system asks for reduced motion, so that I can use the page.
32. As a curious student, I want to raise E above V₀ at a barrier, so that I see that even then some of the wave is reflected.
33. As a curious student, I want to slice a Coulomb barrier, so that I see the same law act on an alpha.
34. As a curious student, I want to compare isotopes, so that I see how a small change in energy changes a half-life enormously.
35. As a curious student, I want to change the assumed nuclear radius, so that I see how far to trust a prediction.
36. As an instructor, I want each student's sample to be picked at random, so that neighbours can't copy a number.
37. As an instructor, I want the answer key to follow the sample, so that I don't keep one key per metal.
38. As an instructor, I want no graph or fit drawn for the STM data, so that students do the analysis.
39. As an instructor, I want the page to avoid the phrase "negative kinetic energy", so that it doesn't teach a wrong idea.
40. As an instructor, I want the simplifications stated on the page, so that students aren't misled.
41. As an instructor, I want alpha decay kept out of the timed Activity, so that the station stays on time.
42. As an instructor, I want alpha decay in Standalone mode, so that I can use it in lecture or build a homework Activity later.
43. As an instructor, I want a share link to open a Mode with a given Setup, so that I can hand out a starting point.
44. As an instructor, I want to choose the sample in a Setup, so that I can demonstrate with a known metal.
45. As an instructor, I want to edit the Activity in the Activity editor, so that I can adjust Tasks without code.
46. As an instructor, I want to review a mockup of each Mode before it is built, so that changes are cheap.
47. As an instructor, I want the Tool and Activity on the site index and in the README, so that students can find them.
48. As a student, I want to see the filled levels of both metals, so that I know why a bias is needed and which way electrons go.
49. As a student, I want to change the metal and see the barrier change, so that I connect work function to current.
50. As a student, I want the tip to crash harmlessly at V = 0, so that I remember that no bias means no net current.
51. As a student, I want tip height and current on one scan graph, so that I see what feedback trades for what.

## Implementation Decisions

### Modules

- **Physics engine:** one pure module interface with no DOM, covering every Mode. It may be split internally, but callers and tests use one entry.
- **Modes:** one module per Mode, each owning its Controls and Displays and drawing only what the engine returns.
- **Activity:** one JSON file beside a page made from the framework's template.
- **Layout:** `side`. The framework's Controls bar covers narrow screens.
- **Units on the page:** eV and nm throughout, including the STM (0.1 nm = 1 Å, noted once). Alpha decay uses MeV and fm.
- **Framework changes:** none.

### Engine: step and barrier

- **Exact solutions** for a wave from the left, not the e^(−2κL) approximation. The electron's own mass, so κ = 5.123 √(V₀ − E) per nm, with energies in eV.
- **All cases:** E below, at and above V₀, for both step and barrier. The Desmos graph leaves the step with E above V₀ unfinished: the left side disappears, and the transmitted wave has no amplitude factor. The Tool handles it, with ψ and its slope continuous at every edge.
- **At E = V₀** the formulas divide by zero, so the engine uses the limit.
- **Ranges (proposed):** V₀ 1–10 eV, E 0.5–10 eV, L 0.05–1.0 nm.
- **Reference values at E = 3 eV, V₀ = 5 eV:** wavelength 0.708 nm, 1/κ = 0.138 nm.

| L (nm) | 0.1 | 0.2 | 0.3 | 0.4 | 0.5 |
|---|---|---|---|---|---|
| T | 0.606 | 0.192 | 0.0485 | 0.0116 | 0.00274 |

- **Small widths aren't purely exponential.** Beyond 0.3 nm each extra 0.1 nm cuts T by 4.18 to 4.26, against 4.26 from e^(−2κL). The microwave bench bends the same way at small gaps.
- **Above V₀,** a barrier reflects some of the wave, except at certain widths where T = 1. No Task uses this.

### Engine: STM

- **Current:** I = G V e^(−2κd), with d the gap, G = 77.5 µS, and 2κ = 10.246 √(φ − |eV|/2) per nm (φ in eV). The square root uses the tilted barrier's average height.
- **G is a round choice,** the conductance quantum. It gives gaps of 0.28 to 0.39 nm at 10 nA and 0.1 V.
- **Tip height zero:** the named metals share one, at a gap of 0.25 nm, so changing the metal at a fixed height changes only the barrier. The unknown has its own, where it gives 10 nA at 0.1 V, so it can't be identified by comparing one tip height.
- **Tilt and the measurement:** at 0.1 V the slope gives φ − 0.05 eV. At 1 V it gives φ − 0.5 eV, which would point to the wrong metal, so the measurement Task fixes the bias at 0.1 V.
- **Noise (proposed):** 3% of the current plus about 1 pA around zero, from an injected random source so tests are reproducible.
- **Feedback:** the tip's speed is proportional to ln(|I|/target), with a top speed. It settles in about a second. Contact is a gap below 0.05 nm.
- **Target current:** 10 pA to 10 nA, on a log slider.
- **Samples:**

| Metal | Work function (eV) | Decay length (nm) | Step height (nm) | Current ratio across the step, feedback off |
|---|---|---|---|---|
| Ca | 2.87 | 0.058 | 0.323 | 270 |
| Mg | 3.66 | 0.051 | 0.261 | 165 |
| W | 4.55 | 0.046 | 0.224 | 133 |
| Pt | 5.65 | 0.041 | 0.227 | 249 |

- **Lower terrace with feedback off:** starting from 10 nA it reads about 37 to 77 pA, clear of the noise. Starting from 1 nA it is only a few pA.
- **Why these four:** neighbours are at least 0.79 eV apart, so a barrier height within 0.35 eV picks the right one.
- **To verify in the engine ticket:** the Pt and W work functions. Ca and Mg match Michaelson's 1977 table as quoted in a later paper, but Pt and W are from memory and were not confirmed. The step heights were worked out from lattice constants, also from memory, for the close-packed faces: Ca (111), Mg (0001), W (110), Pt (111).

### Engine: alpha decay

- **Barrier:** V(r) = 2(Z − 2)e²/r outside R = r₀(A_d^(1/3) + 4^(1/3)), where Z is the parent's and A_d is the daughter's mass number. r₀ = 1.2 fm by default. Reduced mass throughout.
- **Transmission:** the product over slices of e^(−2κΔr), with V taken at each slice's middle. Ten slices already agree with 200 to within 20%.
- **Rate:** hits per second = v/(2R), and half-life = ln 2/(rate × T).
- **Expected predictions at r₀ = 1.2 fm,** as predicted ÷ measured: Po-212 0.2, Po-210 0.025, Ra-226 0.7, U-238 1.0, Th-232 1.0. Po-210 is the worst case. One source found while writing this spec notes that it departs most from the usual trend.
- **Data:** Q values and half-lives are to be taken from NNDC in the engine ticket. Only secondary sources were checked so far.

### Choosing the sample

- **The Tool picks the unknown.** A Tool isn't told which Run it belongs to, so the STM Mode picks the unknown's metal at random when mounted without one in its Setup.
- **It is kept** by `serialize()`, so the framework's autosave restores it with the Run and a share link carries it.
- **Measure and Scan must be in one Part.** Each Part mounts its own instance, so two Parts could have two different metals.
- **State carries the answer.** Keys need the barrier height and step height in State, so they also appear in a Report. This deters casual reading only, as in ADR 0001. Neither is shown on the page, and Condition feedback must not print them.

### Tool contract

- **State, Step and barrier:** `shape`, `E`, `V0`, `L`; published `T`, `R`, `kappa`.
- **State, STM:** `view`, `material` (a named metal or the unknown), `sample` (which metal the unknown is), `bias`, `feedback`, `target`, `z`, `scanX`; published `current`, `settled`, `crashed`, and `barrierHeight` and `stepHeight` for the unknown.
- **State, Alpha decay:** `isotope`, `slices`, `r0`; published `T`, `halfLife`.
- **`sample`** is a neutral code, not a metal's name. It is a Setup key, so an instructor can fix it.
- **Log:** the STM Mode's Tip readings, each with a number, sample, bias, `z` and `current`. The other Modes have none.
- **Revealable layer:** the T and R bars with their numbers, the flux boxes with their label, and the words "no travelling wave", so Tasks can hide them together while students predict.
- **Not saved:** the animation's phase, whether it is paused, and the scan trace.
- **Listings:** the tool list, site index and README, under PHY 2300.
- **Glossary:** add Tip height, Bias, Target current, Tip reading and Decay length.

### Core Activity

Two Parts. The Task list is a draft for the instructor to edit in the Activity editor. The conversation settled the Parts, their order and their timing, not the wording.

1. **Step and barrier, about 8 minutes**
   1. *Step, T and R hidden.* Slide E down through V₀. Question: what happens to the wave past the step? A Condition checks that E ends below V₀.
   2. *Step.* Predict R for E below V₀, then show the bars. Question: the wave reaches into the step, so why is R = 1?
   3. *Barrier, T and R hidden.* Question: how does the wavelength after the barrier compare with the one before? The wrong choices include "longer, because the electron lost energy".
   4. *Barrier, bars shown, E = 3 eV and V₀ = 5 eV, which a Condition checks.* Read T at L = 0.3 and 0.4 nm. Question: by what factor did it fall, and what does e^(−2κ × 0.1 nm) give?
2. **STM, about 21 minutes** (a soft target: students can finish on their own laptops after lab)
   1. *Explore, about 5 minutes.* Feedback off, a named metal, opening at 0.5 V, where the bias window is easy to see. Vary the bias and the metal with the tip still. Questions: which way do electrons go at a negative bias, why is there no net current at V = 0, and which metal gives the least current at the same gap?
   2. *Be the loop, about 2 minutes.* Move the tip by hand to a target current, then switch feedback on. Predict what the loop does at V = 0, then try it.
   3. *Measure, about 10 minutes.* The unknown, bias 0.1 V, which a Condition checks. Record at least six Tip readings at different target currents. A registered Condition type that reads the Log checks this. Plot ln I against tip height in a spreadsheet. Questions: the decay length, the barrier height from the slope (key `barrierHeight`, within 0.5 eV), and the work function of the metal that matches best (key `barrierHeight`, within 0.05 eV).
   4. *Scan, about 4 minutes.* Feedback on: read the step height off the tip's path (key `stepHeight`, within 0.04 nm). Feedback off, starting from 10 nA: predict the current on the lower terrace from the decay length, then check it. Question (multiple choice): with feedback on, why does the current dip at the step? The loop can only react after the current has changed.

**Why the metal is asked for as a number:** a choice Question has one fixed answer, so it can't follow a random metal. A numeric key that is a State expression can.

### The bench and the write-up

These are the instructor's, not a ticket for an agent. They are here because the Tool has to fit them.

- **Bench goal:** show that ln(signal) against gap is straight beyond roughly 10 mm, find the decay length, and compare it with λ = 2.85 cm. No theory formula.
- **Write-up:** both graphs, both decay lengths, and each as a fraction of its wavelength, then a short answer on what is common and what differs.
  - Microwaves: about 0.2 to 0.35 of λ.
  - Electrons: about 0.1 of λ. The handout must give an electron wavelength, such as 0.55 nm at 5 eV, because the STM Mode doesn't show one.
- **Trial run before the handout is written:**
  - At 45° with n = 1.50 the prisms are only about 3° past the critical angle of 41.8°. The expected decay length is 6.4 mm, but 10 mm if n = 1.45.
  - Any part of a spreading beam that arrives below the critical angle isn't decaying at all.
  - Check whether the receiver's meter reads intensity, amplitude or something between. A power law keeps the line straight but changes the decay length.

## Testing Decisions

A good test checks behaviour through a public seam, not internals. There are three seams, agreed with the instructor: the same three used for Electron Diffraction. No new ones are needed.

1. **The physics engine, with node:test.** Prior art: the Rutherford and Aether engine tests.
   - **Step and barrier:**
     - ψ and its slope are continuous at every edge, for E below, at and above V₀;
     - T + R = 1 for every case;
     - R = 1 for a step with E below V₀;
     - T matches the table above;
     - T and κ approach their E = V₀ limits smoothly from both sides;
     - the transmitted wavelength equals the incident one.
   - **STM:**
     - without noise, the slope of ln I at 0.1 V gives back each metal's work function less 0.05 eV;
     - the current is zero at V = 0 and changes sign with V;
     - the loop settles at the target for every metal and target, and reaches contact at V = 0;
     - on a scan with feedback on, the tip drops by the step height;
     - with seeded noise, six settled readings from 10 pA to 10 nA give it within 0.35 eV for every metal;
     - the current ratio across the step matches the table.
   - **Alpha decay:**
     - slices converge;
     - predictions match the ratios above;
     - predicted half-lives for the five isotopes are in the measured order.
   - **CSV:** header and one row per Tip reading.
2. **The Activity file, through the runner, with node:test.** Prior art: the Aether Activity tests.
   - Correct answers pass **for all four samples**.
   - A neighbouring metal's work function fails.
   - Too few Tip readings, or too small a range, fails with useful feedback.
   - No feedback prints the barrier height or step height.
   - Saving and restoring a Run keeps its sample.
3. **The pages, one thin Playwright file.** Prior art: the Rutherford Standalone spec.
   - Every shipped Mode loads in order.
   - Record adds a row, delete removes it, and a reload restores the Log and the sample.
   - Hiding the T and R layer hides its bars, its numbers and the flux boxes.
   - The Activity page loads and its first Task can be submitted.
   - The Tool joins the display-fit list. The Setup-keys spec covers the contract.

No e2e for physics values, drawing or animation timing. Those belong to the engine, or to the eye in the mockups. Mockups have no tests.

## Out of Scope

- **Square wells, double wells and bound states.** Dropped in favour of the step and barrier.
- **Any microwave Mode, switch or theory** in the Tool.
- **Deriving κ** or solving the Schrödinger equation on the page.
- **Wave packets** and tunnelling times.
- **Counting detectors** for T and R.
- **Field emission (Fowler–Nordheim),** which needs a bias above φ/e, density of states, loop gain, and two-dimensional STM images.
- **A tip and sample of different metals,** image charges and tip shape.
- **An alpha decay Activity.** The Mode is specified; homework can come later.
- **Framework changes.**

## Further Notes

- **Implementation order:**
  1. Mockups 1 and 2, with the engine's step, barrier and STM parts test-first alongside them.
  2. The Step and barrier Mode, then the STM Mode, each after its mockup is approved.
  3. The Activity. **The lab can run at this point.**
  4. Mockup 3, then the alpha engine and the Alpha decay Mode.
- **Time risk:** the spreadsheet graph in Part 2 is the slowest step. The target is soft, since students use their own laptops and can finish after lab. A Run is saved only in the browser it started in. If a trial still runs long, make the feedback-off scan optional first, then drop Task 1.2.
- **Sources.** Look at each original before giving it to students; none has been opened yet.
  - G. Binnig, H. Rohrer, Ch. Gerber and E. Weibel, "Tunneling through a controllable vacuum gap", *Appl. Phys. Lett.* **40**, 178 (1982): the ln I against distance measurement itself.
  - G. Binnig and H. Rohrer, Nobel lecture (1986).
  - J. Bardeen, *Phys. Rev. Lett.* **6**, 57 (1961), and J. Tersoff and D. R. Hamann, *Phys. Rev. B* **31**, 805 (1985): the filled-to-empty picture behind the STM's current. Too advanced for students.
  - G. Gamow, *Z. Phys.* **51**, 204 (1928), and R. W. Gurney and E. U. Condon, *Nature* **122**, 439 (1928): alpha decay.
  - H. B. Michaelson, "The work function of the elements and its periodicity", *J. Appl. Phys.* **48**, 4729 (1977): work functions.
  - Filgueira-Rama et al., [arXiv:2403.01938](https://arxiv.org/abs/2403.01938): an undergraduate experiment on frustrated total reflection, for the bench.
