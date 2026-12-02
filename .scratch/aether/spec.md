# Spec: the Aether Tool (interferometric precursors to relativity)

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new term **Model** defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects [ADR 0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes) and [ADR 0005](../../docs/adr/0005-state-expression-answer-keys.md) (State-expression keys). Follows the [Phasors spec](../phasors/spec.md) for structure and test seams.

## Problem Statement

In PHY 2300 (Modern Physics), relativity is introduced after the calculus-based intro sequence. Students usually meet Michelson–Morley as one sentence: "they looked for the aether and found nothing." That version skips three things:

- **Why the experiments look the way they do.** Fizeau's common-path design measures a first-order effect. The Michelson–Morley round trip cancels the first order and leaves a v²/c² signal with a 180° period. Students can't see why either design makes sense unless they know what each competing theory predicts, including the theories that turned out wrong.
- **No single experiment settles it.** Fizeau alone leaves Fresnel drag or relativity standing. Michelson–Morley alone leaves total drag or relativity standing. Only the two together leave one Model.
- **The size of the effects.** A sub-micron path difference is a visible fringe shift, and 0.4 fringe was a large, easily seen prediction.

The lab period also includes a hands-on measurement of a laser's wavelength on a real Michelson interferometer. There is only one apparatus, so groups rotate through it. The app must fill the time around the bench in any order, and students should arrive ready to do the bench measurement quickly.

## Solution

A new Tool, **Aether**, with four Modes, and two Activities on it. Students work through these alongside a paper companion assignment that the instructor writes separately.

### Models

A **Model** is one of the four theories of light and the aether that the Tool can draw predictions for:

| Model (label in the Tool) | Fizeau drag coefficient f | M–M shift, normalized |
|---|---|---|
| Stationary aether, no drag *(strawman)* | 0 | 1 |
| Total drag by all matter *(strawman)* | 1 | 0 |
| Fresnel partial drag | 1 − 1/n² | 1 |
| Lorentz (contraction + Fresnel drag) / Einstein | 1 − 1/n² | 0 |

- **Normalized M–M shift:** the peak-to-peak fringe shift over a full rotation, divided by 2Lv²/(λc²).
- **Total drag note:** a short note on this Model says it is not historical Stokes. Stokes's dragged aether reproduced Fresnel's coefficient inside moving media, so it survives both experiments here. It fell to stellar aberration (Lorentz, 1886) and later to rotating-frame experiments.
- **Lorentz/Einstein note:** a short note says the two agree on every experiment here but differ in what they explain.
- **Nature:** measured data always comes from nature, which is the Lorentz/Einstein row. There is no true-world selector and no mystery mode. The other Models appear only as prediction curves.

### Pre-lab Activity: "Interferometry pre-lab" (Interference Mode)

Due before lab, with its own Report. It prepares students for the bench and for the in-lab reading method.

- **Moving mirror:** a Michelson interferometer with one movable mirror, which the student drags in the schematic. Moving it by Δd sends fringes past the fiducial. Students count them and use N = 2Δd/λ to find λ, which is the bench task.
- **Fractional shifts:** students read a fractional fringe shift with the same eyepiece and micrometer drum the in-lab Activity uses. The drum reads a length, so they first measure the fringe spacing (crosshair on two neighbouring bright fringes), then the fringe's position, and enter the shift in fringes as position ÷ spacing.
- **Time difference:** students convert a time difference into a fringe shift with ΔN = cΔt/λ, the bridge to the aether experiments.
- **Answers:** graded numeric Questions, keyed by State expressions.
- **White light:** a white-light toggle exists in Standalone mode only. It is not part of the Activity.

### In-lab Activity: "Aether experiments"

Three Parts. Students may do them in any order relative to the bench.

**Part 1: Light in a moving medium (Moving medium Mode).** Exploration only, with no graded entry.
- **The message:** light rides the aether. It moves at c/n relative to the aether, so however fast the aether in the water drifts, that much is added to light's lab speed.
- **Panels:** one tile per Model, drawn in the lab frame only (no viewpoint selector). Four toggle buttons, one per Model, show and hide the tiles, with at least one always shown. One Model fills the width; two or more tile two to a row in Model order, so all four make a 2×2 grid. Every tile draws speeds on the same scale. Each shows water flowing at v, with wavefronts crossing it at that Model's lab speed. Every moving thing advances by velocity × frame time, so changing a slider or the wind's direction re-aims motion without anything jumping. (Chosen from variant B of the throwaway mockup on branch `prototype/aether-medium-mockup`, commit 8a41cc9.)
- **Water:** the water's flow is shown as scattered arrows that drift with it, in a water colour.
- **Aether:** a continuum, shown as scattered arrows in a second colour that point along its drift and move with it. An arrow's length is proportional to the drift speed, and there are no arrows where the aether is at rest.
  - **Stationary:** no aether arrows (the aether is at rest).
  - **Total drag:** the aether drifts with the water, at v.
  - **Fresnel:** the aether in the water drifts uniformly at fv = (1 − 1/n²)v, so its arrows are shorter and slower than the water's. Fresnel's n²-density argument is left to the paper hint.
- **Arrow sum:** under each aether panel, stacked arrows "light relative to the aether" (c/n) + "the aether's drift" = "light in the lab". The drift arrow is the drag made visible.
- **Lorentz/Einstein panel:** shows relativistic velocity addition with no aether, in the same stacked layout: "light, seen from the water" + "the water" = "light in the lab", falling short of the plain sum.
- **Aether wind toggle and direction dial:** the toggle is off by default. When on, Earth's motion E through the aether (fixed strength, on its own exaggeration) is added per Model as a lab-wide wind. E lies in the plane of the picture at an angle ψ from the light, set by dragging a dial that shows the tube, Earth's motion and the wind. Each Model's drift is a vector:
  - Stationary: the aether in the water drifts at −E.
  - Fresnel: the water drags the aether relative to the wind, so it drifts at f·v (along the light) − (1 − f)E, the wind cut to 1/n² of itself.
  - Total drag: no wind (Earth drags its aether), so the drift stays v.
  - Lorentz/Einstein: no aether, so nothing changes.

  The aether arrows follow the full drift. Light's lab speed, the wavefronts and the arrow sum use its component along the light. This sets up Michelson–Morley and shows why Total drag survives it. Why Fizeau's loop cancels the wind is left to an Activity Task and is not shown in the Tool.
- **Controls:** the four Model toggles; a Water speed slider (0 to the top speed, its reset at 0) with a Reverse flow button, State v staying signed; an n slider whose reset goes to 1 (air); the Aether wind toggle and the wind-direction dial. Running n down to 1 makes Stationary, Fresnel and Lorentz/Einstein alike (no drag in air); Total drag still differs, its light carried at c + v.
- **No numbers:** no speed readout, no f and no formula, because students derive f = 1 − 1/n² on paper during lab.
- **Labels:** the aether panels are labeled as the 1880s models.
- **Prompts:** the exploration asks how fast the aether drifts compared with the water (not what share of it moves), and an ungraded follow-up has students turn on the aether wind, turn the dial, and say which Models have a wind through the lab and what an experiment that turns with Earth would see.

**Part 2: Fizeau (Fizeau Mode).**
- **Display:** an apparatus schematic, the eyepiece with its micrometer drum, and a plot of reversal shift ΔN_rev against water speed v with a small readings table under it. All three were settled in the prototype (see Further Notes); their arrangement on the page still needs work.
  - **Schematic:** drawn after the instructor's Fizeau figure, in the app's flat style. Left to right: end mirror, lens, the C-shaped water tube (inlet at the top, outlet at the bottom, so the water runs opposite ways in the two arms), slit plate, lens, beam splitter. The source is below the splitter and the eye is to its right. Two coloured beams go round in opposite senses, with direction arrows. Moving dashes in the water show the flow at a pace set by v. The v arrows, the dashes and a legend saying which beam runs with the flow all flip on Reverse.
  - **Eyepiece:** a round telescope field of vertical fringes with a crosshair and a short fiducial scale. The crosshair is moved by dragging a micrometer drum below the eyepiece. The drum reads the crosshair's travel in the eyepiece in mm, and a large readout shows the micrometer reading. The fringe spacing in the field is proportional to λ (a fixed mirror tilt).
- **Task order:**
  1. **Predict:** students enter f for each of the four Models. Each value immediately draws that student's prediction line on the plot. Submit grades all four against State-expression keys.
  2. **Reveal:** once the prediction Task passes, the correct Model lines appear and the reading Controls unlock.
  3. **Measure:** students first measure the fringe spacing with the drum and note it (ungraded; they need it to convert their mm readings to fringes on paper). Then they set a water speed (ramp up to the historical ~7 m/s) and turn the drum to put the crosshair on a chosen bright fringe. Pressing Reverse flow locks that first reading, which stays visible as a dashed crosshair in the eyepiece and a mark on the drum. The fringes slide to their new position over about a second so the student can follow one of them. The student turns the drum onto the same fringe, and Record stores the difference, the shift on reversal, as one point on the plot.
  4. **Export:** Copy CSV copies the readings (in mm) to the clipboard. The conversion to fringes, the slope fit and its uncertainty happen on paper, and the measured slope is not entered back into the app.

**Part 3: Michelson–Morley (Michelson–Morley Mode).**
- **Display:** the interferometer on its stone slab, with a wind arrow and both beam paths, the same eyepiece and micrometer drum, and a plot of fringe reading against rotation angle θ.
- **Task order:**
  1. **Predict:** students enter the normalized M–M shift for each Model. Each draws that student's cos 2θ curve. Submit grades them.
  2. **Reveal:** passing reveals the correct Model curves and unlocks the reading Controls.
  3. **Measure:** students first measure and note the fringe spacing, as in Fizeau. Then one turn of 16 marks: the student turns the slab by dragging it (it snaps to the nearest mark) or with Next mark. At each mark the student turns the drum onto a reference fringe, and Record stores the micrometer reading.
  4. **Export:** Copy CSV. On paper, students convert the readings to fringes with their measured spacing, students test whether the data is consistent with zero or with the cos 2θ signal, estimating the uncertainty from the scatter of this one run.

**Everything else is on paper.** The derivations (students do the Taylor expansions themselves), the elimination table, the July 1887 seasonal loophole, and the Lorentz vs. Einstein discussion all live in the paper companion.

### Standalone mode

All four Modes as tabs. The prediction lock is off, every Model curve can be toggled, and L, λ, the noise level and white light (Interference Mode) can be adjusted. For example, an instructor can show why Michelson's 1881 arms (1.2 m) were too short.

## User Stories

1. As a PHY 2300 student, I want a pre-lab that shows me how moving a mirror sends fringes past a mark, so that I can measure the laser's wavelength quickly when my group gets the bench.
2. As a student, I want to count fringes for a known mirror displacement and compute λ from N = 2Δd/λ, so that I have practised the bench calculation before lab.
3. As a student, I want to read a fractional fringe shift with the eyepiece and micrometer drum in the pre-lab, so that the in-lab reading method is already familiar.
4. As a student, I want to convert a time difference into a fringe shift with ΔN = cΔt/λ, so that I can connect light-travel-time arguments to what an interferometer shows.
5. As a student, I want the pre-lab graded as I go, so that I know I'm ready before lab.
6. As a student, I want to download the pre-lab Report, so that I can turn it in on Brightspace before lab.
7. As a student, I want to see light crossing moving water under each of the four Models side by side, so that I can picture what "drag" means in each theory.
8. As a student, I want to see the Fresnel aether drift slower than the water, and an arrow sum that adds that drift to light's speed c/n, so that I see how drag sets light's lab speed and have a hint for deriving f on paper.
9. As a student, I want to slide n toward 1 and watch the drag differences disappear, so that I understand why air hardly drags light.
10. As a student, I want the Moving-medium panels to show no numbers, so that my paper derivation of f isn't handed to me.
11. As a student, I want the Lorentz/Einstein panel to show velocity addition with no aether, so that I see the same coefficient arise without a medium.
12. As a student, I want to enter my predicted drag coefficient for each Model before I can take any Fizeau data, so that I commit to a prediction first.
13. As a student, I want my entered values to draw my own prediction lines on the plot, so that I can see what my derivation implies.
14. As a student, I want Submit to tell me whether my predictions are right, so that a wrong derivation is caught before I interpret data.
15. As a student, I want a Hint after a few failed Attempts at the predictions, so that I'm not stuck behind a locked experiment.
16. As a student, I want the correct Model lines revealed after my predictions pass, so that I can judge my data against all four theories.
17. As a student, I want to set the water speed, put the eyepiece crosshair on a fringe, reverse the flow, follow that fringe as it slides and set the crosshair on it again, so that I take readings the way Fizeau did.
18. As a student, I want an apparatus schematic in which the beams, the water flow and the "with the flow" legend all change when I reverse, so that I can see which beam the water helps.
19. As a student, I want each recorded reversal shift to appear on the ΔN-vs-v plot, so that I can see the trend build up.
20. As a student, I want readings to scatter as real readings do, including my own error in setting the crosshair, so that my uncertainty analysis is meaningful.
21. As a student, I want to see that every Model gives a straight line through the origin and that only the slope tells them apart, so that I understand what Fizeau's experiment can and can't distinguish.
22. As a student, I want to copy my Fizeau readings as CSV, so that I can fit the slope and its uncertainty on paper or in a spreadsheet.
23. As a student, I want to enter my normalized M–M prediction for each Model before taking data, so that I commit first.
24. As a student, I want my M–M predictions drawn as cos 2θ curves over the angle plot, so that I see the 180° period my derivation implies.
25. As a student, I want the correct M–M curves revealed after my predictions pass, so that I can compare the null data to a 0.4-fringe prediction.
26. As a student, I want to rotate the interferometer through 16 marks and read the fringe position at each, so that I collect one historical-style turn of data.
27. As a student, I want to see the wind arrow and both beam paths turn with the slab, so that I connect the arm orientation to the predicted signal.
28. As a student, I want to copy my M–M readings as CSV, so that I can test "consistent with zero" against "consistent with cos 2θ" on paper.
29. As a student, I want the Total drag and Stationary aether Models clearly labeled as strawmen, so that I don't mistake them for historical theories.
30. As a student, I want a note on the Total drag Model about historical Stokes, so that I know these experiments didn't rule Stokes out.
31. As a student, I want a note on the Lorentz/Einstein Model saying they agree empirically but differ in explanation, so that I don't think the data chose Einstein over Lorentz.
32. As a student, I want to do the three in-lab Parts in any order, so that the bench rotation doesn't block me.
33. As a student, I want my in-lab work saved as I go, so that a bench turn in the middle of a Part doesn't lose anything.
34. As a student, I want to download the in-lab Report, so that I can turn in my graded predictions.
35. As an instructor, I want each Activity's Report to hold the graded predictions and the prediction Attempts, so that I can see who derived the coefficients correctly.
36. As an instructor, I want recorded readings to stay out of the Report and live only in the student's CSV, so that the Report stays small and the analysis lives on paper.
37. As an instructor, I want to set the reading noise per Part as a Setup value, so that I can run the historical level one term and a harder level another.
38. As an instructor, I want the noise to default to roughly historical levels, so that the Activity works without tuning.
39. As an instructor, I want the Activity to fix tube length, arm length and λ at historical values, so that every student's predictions are judged at the same settings.
40. As an instructor, I want prediction keys written as State expressions on the Part's n, L and λ, so that changing a Setup value can't leave a stale key.
41. As an instructor, I want Standalone mode to expose L, λ, noise, white light and every Model curve, so that I can demo things like the 1881 arm length in lecture.
42. As an instructor, I want both Activities listed under PHY 2300 on the site index and in the README, so that students find them.
43. As an instructor, I want both Activities to open in the Activity editor like the others, so that I can adjust Tasks and Hints.
44. As a student on a narrow screen, I want the Tasks in the Task drawer and the Displays still readable, so that I can work on a laptop beside the bench.
45. As a student, I want the fringes in the eyepiece to get wider or narrower as λ changes, and the micrometer to read a length, so that I learn to measure the fringe spacing and express a shift in fringes myself.
46. As a student, I want to move the interferometer's mirror by dragging it, and turn the M–M slab by dragging it, so that I work the apparatus directly rather than through side-panel sliders.
47. As a student, I want to turn on an aether wind in the Moving medium panels, so that I see which Models have Earth's motion blowing through the lab before I meet Michelson–Morley.

## Implementation Decisions

### Glossary

- **New term, Model:** "One of the theories of light and the aether whose predictions the Aether Tool draws: Stationary aether (no drag), Total drag, Fresnel partial drag, and Lorentz/Einstein. _Avoid_: world, theory (in UI)." Add it to the glossary as part of this work.

### Aether engine (pure module, no DOM)

The deep module, which all Modes and both Activities depend on.

- **Model table:** for each Model, its drag coefficient as a function of n and its normalized M–M factor (1 or 0), plus its label and note text.
- **Light speed in a moving medium:** lab speed for a Model given n and ±v. Fresnel uses c/n ± fv. Lorentz/Einstein uses exact relativistic velocity addition, whose first order is 1 − 1/n². Total drag uses c/n ± v and Stationary uses c/n.
- **Fizeau reversal shift:** ΔN_rev for a Model, from the exact travel-time difference over two tubes of length L with flow reversed. To first order this is 8Ln²fv/(λc).
  - **Historical defaults:** L ≈ 1.49 m, n = 1.333, λ ≈ 526 nm, v up to ≈ 7 m/s. These give a Fresnel ΔN_rev of about 0.4 fringe at the top speed.
- **M–M fringe shift:** ΔN(θ) for a Model, from the exact round-trip times in two arms of length L with an in-plane aether wind v. To second order this is (Lv²/λc²)·cos 2(θ − φ) about its mean, so the peak-to-peak value is 2Lv²/(λc²).
  - **Historical defaults:** L = 11 m, v = 30 km/s (orbital speed only, at a fixed wind azimuth φ), λ ≈ 550 nm, giving about 0.4 fringe.
  - **Null Models:** Lorentz/Einstein and Total drag give zero.
- **Interference:** the fringe count for a mirror displacement (N = 2Δd/λ) and for a time difference (ΔN = cΔt/λ), and the fringe intensity pattern for a given fractional offset. The white-light pattern sums several wavelengths.
- **Fringe spacing:** the spacing of the fringes in the eyepiece's focal plane, in mm, proportional to λ at a fixed mirror tilt. The implementer picks the tilt so a fringe is a few tenths of a mm and about 100 to 180 px on screen across 400 to 700 nm. A shift in fringes is a micrometer length ÷ the spacing.
- **Aether drift (Moving medium):** the aether's lab-frame drift in the water for a Model, a 2-D vector (along and across the light), given n, v and an optional in-plane wind E at angle ψ to the light: Stationary −E, Total drag v, Fresnel f·v − (1 − f)E; none for Lorentz/Einstein.
- **Noisy readings:** the displayed fringe position for nature at a configuration is the nature value plus Gaussian noise with Setup σ. New noise is drawn each time a configuration is presented (each flow reversal, each arrival at a mark), never seeded per Run. The random source can be injected so tests are deterministic.
- **Normalization:** converts a dimensionless prediction (f, or the normalized M–M factor) into the fringe-unit line or curve, which the plot draws in mm by multiplying by the true fringe spacing.
- **CSV text:**
  - **Fizeau columns:** v (m/s) and the shift on reversal (mm).
  - **M–M columns:** mark, θ (degrees) and reading (mm).
  - **Header:** the fixed setup values as a short header the student can keep: L, λ and n for Fizeau; L, λ, the aether wind v and n = 1 (air) for M–M (v is needed to normalize the readings). The header does not carry the fringe spacing: the student measures it.

### Tool

- **Tool contract:** framework v1's, with Modes `interference`, `medium`, `fizeau` and `mm`, and panel layout `side`.
- **Prediction entries:** number Controls in the Tool, one per Model per experiment. They publish their values as State. A Condition on the prediction Task tests each against a State-expression key, for example `1 - 1/n^2` for Fresnel f, with a tolerance of about ±0.02. This keeps all grading inside the existing framework, with no framework change.
- **Student prediction curves:** drawn live from the entry Controls' values.
- **Correct Model curves:** one Revealable layer per Model per experiment. The prediction Task hides them and the following Task shows them.
- **Reading Controls:** the micrometer drum, Reverse flow, Record, rotate-to-next-mark and Copy CSV are Controls. The prediction Task's Controls list leaves them out, so they are locked until it passes.
- **Eyepiece and micrometer drum:** one shared Display and Control, used by the pre-lab, Fizeau and M–M. The eyepiece shows a round field of fringes with a crosshair, drawn at a fixed scale in px per mm, so the fringe spacing on screen follows λ. Dragging the drum moves the crosshair with the pointer at that scale, with no magnifier and no fine nudge. A reading is the micrometer value, the crosshair's offset from the fiducial in mm (scale ticks every 0.01 mm). Readings, the readings tables, the Fizeau and M–M plots' reading axes and Copy CSV are all in mm; the reading noise σ stays a Setup value in fringes, converted with the spacing.
- **Interference mirror:** the student drags the movable mirror in the schematic at a fine gain fixed in µm per px (about one fringe per 20 px at 633 nm), and arrow keys move it when it has focus. The mirror's drawn travel stays exaggerated. It replaces the Δd slider and keeps the Control id `dd`, so an Activity can still lock it; the Δd readout stays.
- **Fizeau reading flow:** Reverse flow locks the current micrometer reading as the first placement, then flips the flow and draws fresh noise. The fringes then animate to their new position. The first placement stays drawn as a dashed crosshair and a drum mark. Record is enabled only once the fringes have settled on the opposite flow direction. It stores (reading on flow +) − (reading on flow −) at the current v and clears the first placement. Changing the speed also clears it.
- **Fizeau schematic:** a Display that redraws on Reverse and on speed change, with the flow animation's pace set by v and no animation at v = 0.
- **M–M reading flow:** the slab steps through 16 marks. The student drags the slab round and it snaps to the nearest mark on release, drawing fresh noise on each arrival; Next mark stays as a button (and the keyboard route). Record stores the micrometer reading at the current mark. One turn is one dataset, and re-recording a mark replaces it.
- **Readings are not State:** recorded readings stay inside the Tool and go out only through Copy CSV. State publishes only counts (such as the number of readings), so Report snapshots don't carry the data. Copy CSV follows the least-squares Tool's clipboard pattern, including its textarea fallback.
- **Setup values per Part:** noise σ, plus the historical L, λ and n. The Activity fixes them. Standalone exposes them as Controls.
- **Standalone mode:** no prediction lock, every Model layer can be toggled, and the white-light toggle appears in Interference Mode.

### Activities

- **Format:** pure data (JSON) in the Tool's activities, with encoded answer keys, following the Phasors and Fourier Activities. Course "PHY 2300".
- **Interferometry pre-lab:** one Part in Interference Mode. Its Tasks are fringe count → λ, a fractional shift in fringes (measured as micrometer position ÷ measured fringe spacing), and Δt → ΔN. All are numeric Questions with State-expression keys.
- **Aether experiments:**
  - **Parts:** Moving medium, Fizeau, Michelson–Morley.
  - **Moving medium Part:** a single exploratory Task with recorded-only (free text) observation Questions at most, ending with the ungraded aether-wind follow-up.
  - **Fizeau and M–M Parts:** each has a prediction Task (Condition-graded, with a Hint after failed Attempts), a measurement Task (reveal layers, unlock readings, a Condition requiring a minimum number of readings), and an export Task.
- **Setup values:** the implementer picks them from the historical numbers above.
- **Listings:** add the Tool and both Activities under PHY 2300 on the root index and in the README.

## Testing Decisions

A good test checks behaviour through a public seam, not internals. There are three seams, the same as the Phasors and Fourier Tools. Most coverage lives in the first two. E2e is deliberately thin, because past specs overtested at that level.

1. **The aether engine, with node:test** (prior art: the Phasors and Fourier engine unit tests). This is where the physics is pinned down.
   - Each Model's f and M–M factor match the table, at several n.
   - At small v, the exact Fizeau ΔN_rev matches the first-order 8Ln²fv/(λc). The Fresnel and Lorentz/Einstein results agree to first order.
   - The historical Fizeau setup gives a Fresnel ΔN_rev of about 0.4 fringe at the top speed, and Total drag gives about 2.3× that.
   - The exact M–M ΔN(θ) has period 180° and a peak-to-peak value matching 2Lv²/(λc²). The historical setup gives about 0.4. The null Models give 0 at every θ.
   - N = 2Δd/λ and ΔN = cΔt/λ.
   - The fringe spacing is proportional to λ, and a length ÷ spacing gives fringes.
   - Each Model's aether drift matches its formula with and without the wind, and Fresnel's drift equals Stationary's at n = 1.
   - Noisy readings with an injected random source are reproducible, and their scatter matches σ over many draws.
   - Normalization round-trips from a dimensionless prediction to a fringe curve and back.
   - The CSV text has the stated columns and header.
2. **Both Activities, through the runner core with `stubTool`** (prior art: the Phasors Activity unit test).
   - Each Activity names the `aether` Tool, its Parts use the intended Modes and Setups, and the course is PHY 2300.
   - Correct prediction values pass the prediction Conditions and wrong ones fail, including swapping the Fresnel and Total drag values.
   - The prediction Task hides the Model layers and leaves the reading Controls out. The next Task shows the layers and exposes the readings.
   - Every key agrees with the engine at the Part's Setup.
   - The pre-lab's numeric keys agree with the engine.
3. **Playwright end-to-end: three spec files, each written only by the ticket that creates its page.**
   - **Standalone page:** the four Mode tabs load. One Fizeau reading (drag the drum, Reverse flow, drag again, Record) adds a plot point. Copy CSV produces text with the header.
   - **Pre-lab Activity page:** Name gate, Submitting one numeric Task, and downloading the Report.
   - **In-lab Activity page:** the reading Controls are locked before the prediction Task passes, and Submitting correct predictions reveals the Model curves and unlocks Record.
   - **Display fit:** add the Tool to the display-fit spec's list.
   - **E2e budget:** no e2e for drawing details, colours, animation, the Moving-medium panels, or physics values. Those belong to the engine and runner seams. Other tickets run the existing suite but add no e2e files.

## Out of Scope

- **The paper companion:** derivations, the uncertainty analysis, the elimination table, the July 1887 loophole, and Lorentz vs. Einstein. The instructor writes these separately.
- **Earth's motion:** orbital and solar drift, sidereal time, latitude, seasonal runs and Miller's data. Earth's motion is fixed at 30 km/s in-plane, and appears outside M–M only as the Moving medium aether-wind toggle.
- **Other experiments:** stellar aberration and any experiment that rules out historical Stokes (Airy, Hoek, Sagnac, Michelson–Gale, Kennedy–Thorndike).
- **Model choice and hidden Models:** a true-world or Model selector for the measured data, and mystery mode.
- **Counterfactual data:** simulated noisy readings for Models other than nature.
- **In-app fitting:** fitting the data in the app, or entering measured slopes or amplitudes back into the app.
- **Drift:** thermal drift in M–M readings, and multiple turns or sessions.
- **Reading aids:** a magnified view or fine-nudge keys for the micrometer drum (the Interference mirror's arrow keys are not a reading aid).
- **Tilt control:** an adjustable mirror tilt; the fringe spacing depends on λ only.
- **Seeded noise:** per-Run seeded noise, and readings in the Report.
- **White light in the Activity:** it appears in Standalone only.
- **Framework changes:** none are planned.

## Further Notes

- **Stokes:** Wikipedia's aether-drag article says Stokes reproduced Fresnel's coefficient by having the aether condense inside a medium. It says his aberration theory fell to Lorentz's 1886 argument. Michelson–Gale (1925) refuted the later Stokes–Planck variant. These are secondary sources; check a primary or history-of-physics source before finalizing the note text on the Total drag Model.
- **Fizeau's measurement:** Fizeau (1851) reported about 0.46 fringe on reversal at about 7 m/s, against about 0.40 from Fresnel's coefficient. Michelson and Morley (1886) repeated it more precisely. The instructor-set noise lets a run be as clean as 1886 or as rough as 1851.
- **M–M normalization:** the normalized M–M prediction is defined on peak-to-peak, so the historical 0.4-fringe figure corresponds to a normalized value of 1.
- **Revision (2026-12-02):** after a review of the built Tool, three things changed, now written into the sections above and ticketed as 11 to 17. (1) The Moving medium aether was drawn as dots, and it was not clear what drag had to do with the arrows' lengths: the aether is now a drifting continuum, each aether panel shows the arrow sum c/n + drift, and an optional aether wind was added. (2) The eyepiece was drawn at a fixed px per fringe, so the pattern never changed with λ: the micrometer now reads mm and the spacing follows λ, and students convert to fringes themselves. (3) Students kept trying to drag the apparatus: the Interference mirror and the M–M slab are now dragged directly.
- **Implementation order:** a natural ticket order is: engine → Tool shell with four Modes and the eyepiece/micrometer drum → Interference Mode and the pre-lab Activity → Fizeau Mode → M–M Mode → Moving medium Mode → in-lab Activity → listings and glossary.
- **Prototype verdict (2026-11-28):** the throwaway prototype of the Fizeau reading interaction (archived on the branch `prototype/aether-fizeau-reading`, commit 0526143; open `tools/aether/prototype-fizeau-reading.html` from that branch, variant D is the chosen one) compared a fringe strip with a cursor, an eyepiece with a micrometer drum, and an intensity scan with a guided stepper. The instructor chose a combination: the eyepiece and drum for the measurement, the two-placement flow (Reverse locks the first reading) with the plot from the strip variant, and the apparatus schematic redrawn after their own Fizeau figure. The stepper variant was rejected. Every element worked; the page layout still needs design work. The prototype is not part of the Tool and should not ship.
