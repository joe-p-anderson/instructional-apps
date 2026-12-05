# Spec: the Diodes Tool ("Diode Circuit Behavior")

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md). Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)) and the shell revision. Respects [ADR 0001](../../docs/adr/0001-json-report-with-report-viewer.md), [ADR 0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md), [ADR 0003](../../docs/adr/0003-major-versioned-framework-folder.md), [ADR 0004](../../docs/adr/0004-activities-stored-as-json.md) and [ADR 0005](../../docs/adr/0005-state-expression-answer-keys.md). Follows the [Semiconductors spec](../semiconductors/spec.md) and the Phasors Tool for structure, testing and site listing.

## Problem Statement

In PHY/EGR 3120, diodes come right after the semiconductors lectures ("Bands and Junctions"). Students meet the diode as a circuit element and have to find the current through it. The diode's I–V relation is nonlinear (Shockley) or piecewise (ideal), so the current cannot be found from Ohm's law alone. The standard tool is the **load line construction**, and the students meet the same difficulties with it every year:

- **"The load line is about the diode."** Students think the straight line depends on the diode. In fact it comes only from the source and the resistor (KVL and Ohm's law): its intercepts are V_in on the voltage axis and V_in/R on the current axis.
- **"A diode is always 0.7 V."** Students treat the drop as fixed even when V_in is below the knee or the diode is reverse biased. There, the intersection gives I ≈ 0 and V_d ≈ V_in.
- **"On or off is the diode's choice."** Students think a diode is simply on or off. Really it is the circuit (V_in against the knee) that decides. That idea leads directly to a rectifier's dead zone and conduction interval.
- **"Full wave is just two half waves."** Students miss that a bridge rectifier has two diode drops in its conduction path, and which pair conducts on each half-cycle.

The instructor has two Python sketches (`DiodesLoadLines/diodeequation.py` and `DiodesLoadLines/diodeOperatingPoint.py`): matplotlib plots of the Shockley curve, the load line and the transfer curve, with draft Task questions. No Tool lets students drag a load line, switch diode models, or reason through a rectifier diode by diode.

## Solution

A new Tool, `diodes` ("Diode Circuit Behavior"), built on framework v1, with two Modes: **Load line** and **Rectifier**.

Two Activities are built on the Tool, each about 50 minutes, listed under PHY/EGR 3120 after the semiconductors Activities:

1. **"Diodes and the Load Line"** (Load line Mode).
2. **"Rectifiers"** (Rectifier Mode).

The takeaway shared by both: *the circuit alone (KVL + Ohm) fixes a straight load line; the diode alone fixes its I–V curve; the current is where both are true at once. As V_in changes in time, that point slides along the curve, and a rectifier is no more than that.*

### Diode models

There are two models, chosen with a switch:

- **Ideal (constant drop):** I = 0 for V_d < V_on; V_d = V_on for any I ≥ 0. A **V_on slider** runs from 0 to 1 V (default 0.7 V), so V_on = 0 gives the perfect switch and 0.3 V gives germanium. This makes the "always 0.7 V" belief a setting students can question.
- **Shockley:** I = I₀(e^{V_d/(n·V_T)} − 1), with V_T = kT/q.
  - **n** slider: 1 to 2.
  - **I₀** slider by decade: 10⁻¹⁵ to 10⁻⁹ A, default 10⁻¹⁴ A.
  - **T** slider in °C: 0 to 100 °C, with K shown beside it.
  - A **V_T read-out** in mV.

The switch is a pure switch: only the active model's curve is drawn. The inactive model's sliders grey out. The scale is realistic silicon (mA and kΩ), so the Shockley knee lands near the ideal model's 0.7 V and the two can be compared directly.

### Load line Mode

- **One I–V plot:**
  - **Axes:** V_d on the horizontal axis, about −3 to +3 V; I_d on the vertical, fixed at about −5 to +30 mA. The axis never autoscales, so dragging R visibly pivots the line around V_in: steep means small R and more current.
  - **Curves:** the active diode curve and the load line I = (V_in − V_d)/R.
- **Circuit Controls:**
  - **V_in**, from −3 to +3 V, and **R**, from 100 Ω to 1 kΩ.
  - Each is set by dragging the intercept handle on the plot (the V-axis intercept sets V_in; the I-axis intercept sets V_in/R, and so R) or with a slider. The sliders and the handles stay in sync.
- **Operating point:** a marked point at the intersection, with read-outs V_d, I_d and V_R = V_in − V_d.
  - It is a Revealable layer, so an Activity can hide the point and its read-outs while students read the intersection off the grid.
  - The State keeps publishing these values while they are hidden.
- **Transfer plot (V_R against V_in), beside the I–V plot:**
  - Each V_in the student visits leaves a dot at (V_in, V_R), so students build the transfer curve one load line at a time.
  - A "full curve" toggle draws the complete curve, and a clear button removes the dots.
  - The dots are cleared when R or the diode model or its parameters change, because the old dots belong to a different curve.
- **Load line toggle:** an Activity can hide the load line, its handles and the circuit Controls, for its "diode alone" Tasks.

### Rectifier Mode

- **Circuits:** a selector between **half-wave** (one diode and a load R) and **full-wave bridge** (four diodes and a load R). The load is resistive only, with no smoothing capacitor.
- **Source:** v_in = V_p sin θ.
  - **V_p** slider: up to 10 V, default 3 V.
  - **R** slider: 100 Ω to 10 kΩ.
  - **Phase θ:**
    - In an Activity, each Task sets the phase.
    - In Standalone, a phase slider is free.
- **Display: the schematic only**, with no I–V plot in this Mode.
- **Student decisions:** each diode is clickable, ON or OFF, and every diode starts in an unset state. The decision uses the **constant-drop rules** with the current V_on:
  - ON means V_d = V_on, and requires I ≥ 0.
  - OFF means I = 0, and requires V_d ≤ V_on.
- **Assume-and-verify:**
  - Once every diode is set, the tool solves the circuit under the student's assumption.
  - **Contradiction:** any diode whose assumption contradicts its rule turns red, with **no numbers shown**.
  - **Consistent:** when every diode agrees with its rule, the current path is drawn and the values appear: each diode's I or V_d, and v_out across R.
  - **No consistent solution:** if the assumed circuit has none (for example two conducting diodes in parallel fighting a source), every involved diode is flagged.
- **v_out(t) strip under the schematic:**
  - **Student points:** each consistent result plots a point at (θ, v_out).
  - **Revealed waveform:** a Revealable layer, the full v_out(θ) over one cycle, with the intervals where all diodes are off shaded.
  - **Model switch on the revealed waveform:** the same ideal (V_on) ↔ Shockley switch and sliders as the Load line Mode, so students can compare how the diode's behaviour shapes the output (the bridge's two-drop loss, the soft Shockley turn-on). The student's own on/off decisions stay constant-drop whatever this switch shows.
  - **Standalone:** the reveal is a toggle.

### Activity 1: "Diodes and the Load Line" (PHY/EGR 3120)

1. **The diode alone** (load line hidden):
   - Students switch between ideal and Shockley.
   - Then, with Shockley, they explain how T, n and I₀ each move the knee, the three text Questions from `diodeequation.py`.
2. **The load line:**
   - **Derivation:** a choice Question, from `diodeOperatingPoint.py`: "The load line I = (V_in − V_d)/R does not depend on: KVL / KCL / Ohm's law / it depends on all."
   - **Dragging:** students drag each intercept and see what it sets.
   - **Switching models:** they switch the diode model and note that the line did not move.
3. **Reading the operating point** (operating point layer hidden):
   - Students read I_d (and V_d) off the intersection and type it, judged with a tolerance against a State expression. Then the layer is revealed.
   - A Task with V_in < V_on: students find I ≈ 0 and V_d ≈ V_in, so the diode is not always at 0.7 V.
   - A "why the intersection?" text Question, from `diodeOperatingPoint.py`.
4. **The transfer curve:**
   - Students sweep V_in from −3 to +3 V to build V_R against V_in.
   - They identify the dead zone and the slope-1 region.
   - They explain why the circuit, not the diode, decides on or off.

### Activity 2: "Rectifiers" (PHY/EGR 3120)

Built on the Rectifier Mode with Activity-chosen phases. Its goals:

- assume-and-verify the half-wave and the bridge at chosen instants, including at least one instant in a dead zone;
- show which bridge pair conducts on each half-cycle;
- show the bridge's two drops and wider dead zone;
- after the reveal, compare the waveform under V_on = 0, 0.7 V and Shockley.

Settled so far. Setup: V_p = 3 V and V_on = 0.7 V throughout Parts A and B.

- **Instant Tasks:** each one requires a consistent assumption (a Condition) and asks for v_out as a numeric Question. The schematic's values stay hidden until Submit, so students compute v_out from their own on/off decision before the circuit confirms it.
- **Part A, Half-wave:**
  - instants at 90° (ON, v_out = 2.3 V), 270° (OFF, reverse biased, v_out = 0) and 8° (v_in ≈ 0.42 V: positive but OFF, the dead zone);
  - then the waveform is revealed, and students type the turn-on angle (key `asin(V_on/V_p)` in degrees, ±1°) and explain the shaded gap.
- **Part B, Bridge:**
  - instants at 90° (one pair ON, v_out = 1.6 V), 270° (the other pair ON, v_out still +1.6 V) and 20° (v_in ≈ 1.03 V: above one drop but below two, so all OFF, aimed at "full wave = two half waves");
  - then the waveform is revealed, and students type the peak (V_p − 2V_on) and the turn-on angle (`asin(2*V_on/V_p)`).
- **Part C, Compare models:** **not yet settled** (see Further Notes). It contrasts V_on = 0, 0.7 V and Shockley on the revealed waveforms of both circuits.

## User Stories

### Instructor

1. As the instructor, I want a Load line Mode that shows the diode curve and the load line on one I–V plot, so that students find the current as an intersection.
2. As the instructor, I want the load line set only by V_in and R, so that students see it does not depend on the diode.
3. As the instructor, I want a switch between the ideal and Shockley models, so that students compare an approximation with the full equation on the same load line.
4. As the instructor, I want the ideal model's V_on to be a slider from 0 to 1 V, so that "always 0.7 V" becomes a setting students can question, and V_on = 0 gives the perfect switch.
5. As the instructor, I want Shockley parameters n, I₀ and T as sliders, with V_T shown, so that students see what moves the knee.
6. As the instructor, I want realistic silicon values (I₀ near 10⁻¹⁴ A, mA and kΩ), so that the numbers match the parts students use in lab.
7. As the instructor, I want a fixed current axis, so that changing R visibly pivots the load line.
8. As the instructor, I want to hide the operating point and its read-outs in a Task, so that students read the current off the graph before they see it.
9. As the instructor, I want numeric answers judged against State expressions, so that the key follows whatever V_in and R the student has set.
10. As the instructor, I want the transfer curve built from the V_in values students visit, so that they see it is a sequence of load line solutions.
11. As the instructor, I want to hide the load line in a Task, so that the first Part studies the diode curve alone.
12. As the instructor, I want a Rectifier Mode with half-wave and bridge circuits, so that students meet both rectifiers in one Tool.
13. As the instructor, I want students to decide which diodes are on, so that they reason instead of watching an animation.
14. As the instructor, I want the tool to flag contradictions in a student's on/off assumption without giving numbers, so that the circuit, not the tool, tells them they were wrong.
15. As the instructor, I want values and the current path to appear only for a consistent assumption, so that the numbers reward the reasoning.
16. As the instructor, I want each Task to set the source phase, so that I choose the instants students analyze, including one in the dead zone.
17. As the instructor, I want a revealed output waveform with its own diode-model switch, so that students compare how the diode's characteristics shape the output.
18. As the instructor, I want both Activities listed under PHY/EGR 3120, so that students find them next to Bands and Junctions.
19. As the instructor, I want the Tool usable in Standalone mode, so that I can demonstrate in lecture without an Activity.

### Student: Load line Mode

20. As a student, I want to drag the V-axis intercept to set V_in, so that I see that V_in is where the line meets the axis.
21. As a student, I want to drag the I-axis intercept to set V_in/R, so that I see how R sets the slope.
22. As a student, I want sliders that stay in sync with the handles, so that I can set exact values.
23. As a student, I want to switch the diode model and watch the load line stay put, so that I see the line belongs to the circuit.
24. As a student, I want the operating point marked with V_d, I_d and V_R, so that I can check my reading of the graph.
25. As a student, I want to set V_in below the knee and see the current go to nearly zero, so that I see when the diode is effectively off.
26. As a student, I want a reverse V_in to put the operating point on the flat part of the curve, so that I see reverse bias in the construction.
27. As a student, I want each V_in I visit to leave a dot on the transfer plot, so that I build V_R against V_in myself.
28. As a student, I want a "full curve" toggle on the transfer plot, so that I can compare my dots with the whole curve.
29. As a student, I want the dots cleared when the diode or R changes, so that I don't mix two different curves.
30. As a student, I want to change T and see V_T and the knee move, so that I connect temperature to the diode's behaviour.
31. As a student, I want to change n and I₀ and see the knee move, so that I know which parameters set the turn-on voltage.

### Student: Rectifier Mode

32. As a student, I want to choose half-wave or bridge, so that I can analyze each circuit.
33. As a student, I want to click each diode ON or OFF, so that I state my assumption.
34. As a student, I want diodes whose assumption contradicts the circuit to turn red, so that I know which guess to revise.
35. As a student, I want to see the current path and v_out once my assumption is consistent, so that I know I have solved that instant.
36. As a student, I want each solved instant plotted on a v_out strip, so that I build the rectified waveform from my own decisions.
37. As a student, I want to see the full waveform revealed with the dead zones shaded, so that I can compare it with my points.
38. As a student, I want to switch the revealed waveform between ideal (various V_on) and Shockley, so that I see how the diode shapes the output.
39. As a student, I want to see that the bridge conducts through two diodes at a time, so that I understand why its peak is V_p − 2V_on.
40. As a student in Standalone, I want a free phase slider, so that I can explore any instant.

### Student: Activity shell

41. As a student, I want each Task to tell me which Controls to use, so that I know what to do.
42. As a student, I want my numeric answers checked with a tolerance, so that reading-off-a-grid error isn't marked wrong.
43. As a student, I want to download a Report at the end, so that I can turn it in to Brightspace.

## Implementation Decisions

### The diode engine

A pure module with no DOM, holding all the physics. Its interface:

- **Diode current:** I(V_d) for each model.
  - Ideal: I is zero below V_on; at V_on it is a vertical segment, returned as a drawable polyline.
  - Shockley: I(V_d) from the equation.
- **Thermal voltage:** V_T(T).
- **Operating point** (V_in, R, model) → {V_d, I_d, V_R}.
  - Ideal is solved in closed form: if V_in ≤ V_on, I = 0 and V_d = V_in; otherwise I = (V_in − V_on)/R.
  - Shockley is solved by a safeguarded Newton iteration (bracketed between the reverse and the ideal-like limits), replacing the script's `fsolve`. It must converge across the whole slider ranges, including large forward exponents and reverse bias.
- **Transfer curve** (R, model, V_in range) → points (V_in, V_R).
- **Rectifier assume-and-verify** (circuit, v_in, R, V_on, assumed states) → either `consistent` with every diode's I or V_d and v_out, or `contradiction` with the set of offending diodes, or `no solution` with the involved diodes.
  - Each assumed-ON diode is a V_on source, and each assumed-OFF diode an open circuit.
  - It is a small linear nodal solve over the half-wave (1 diode) or bridge (4 diodes, 16 assumptions).
- **Rectifier true solution** (circuit, v_in, R, model) → the correct states and v_out. For the ideal model, it is found by trying the assumptions; for Shockley, by solving the nonlinear circuit directly.
- **Rectifier waveform** (circuit, V_p, R, model) → v_out(θ) over one cycle, plus the all-off intervals.

### Tool and Modes

- **Tool contract:** the Tool follows framework v1's Tool contract, with Modes `loadline` and `rectifier`. Each Mode must support being mounted several times on one page (ADR 0002), and each Part keeps its own State. The panel layout is chosen to fit the two-plot Load line Display; `side` is the default unless display-fit says otherwise.
- **Controls with ids:**
  - **Shared:** the model switch, V_on, n, I₀ and T, with the same ids in both Modes.
  - **Load line:** V_in, R, the load line visibility, the operating-point Revealable layer, the transfer full-curve toggle, and clear dots.
  - **Rectifier:** the circuit selector, V_p, R, phase (shown in Standalone and hidden by Activities that set it in their Setup), the diode on/off states, and the waveform Revealable layer.
- **Draggable intercept handles:** these use the framework UI kit's handle (prior art: the Phasors and Least-squares handles).
- **Displays, each with an id:**
  - Load line: the I–V plot and the transfer plot.
  - Rectifier: the schematic and the v_out strip.
- **Rendering:**
  - Drawn from engine output only.
  - Colours come from the framework plot theme, and each quantity has one colour across Displays.
  - Displays never scroll, and drawn text is at least 13 px. The Tool must pass display-fit.
- **Schematic:**
  - Drawn per circuit, with each diode a click target that cycles unset → ON → OFF.
  - A contradiction colours the diode red, with no value labels.
  - A consistent state draws the current path and labels.
  - The value labels (each diode's I or V_d, and v_out) are a Revealable layer, so an Activity can keep them hidden until Submit while the student predicts v_out. The State keeps publishing the values.

### State

The State publishes:

- **Every Control value:**
  - Mode, model, V_on, n, I₀, T;
  - Load line: V_in, R;
  - Rectifier: circuit, V_p, R, phase, each diode's assumed state.
- **Derived values:**
  - V_T;
  - Load line: V_d, I_d (in mA as well as A, for convenient keys), V_R, and the number of transfer dots;
  - Rectifier: whether the assumption is complete, consistent or contradictory; the true states; v_out (when consistent); the number of student points on the strip.

Conditions can be written against these, for example "consistent", "V_in < V_on", "model = shockley" or "transfer dots ≥ 8". Numeric answer keys are State expressions, for example `I_d_mA` or `V_in - V_d`. The visual snapshot is a PNG of the Displays.

### Activities

- **Data:** both Activities are pure data in the Tool's activities, course "PHY/EGR 3120", with encoded answer keys (ADR 0004 and ADR 0005), following the Semiconductors and Phasors Activities.
- **Setups:** the implementer picks the values.
- **Question types:**
  - Conceptual checks are `choice` Questions.
  - Explanations are `text` Questions, recorded only.
  - Readings off the graph are numeric Questions with a tolerance suited to reading a grid (about ±0.5 mA for current and ±0.05 V for voltage, adjustable).

### Site

- **Pages:** a Standalone page and one Activity page per Activity.
- **Listings:** add the Tool and both Activities under PHY/EGR 3120 in the root index and the README, after the semiconductors entries.
- **The `DiodesLoadLines/` folder:** its two Python scripts are the reference for this spec. Remove the folder once the Tool ships.

## Testing Decisions

Good tests check behaviour through a public seam, not internals. These are the three seams, the same as the Fourier, Phasors and Semiconductors Tools':

1. **The diode engine, with node:test** (prior art: the Phasors and Semiconductors engine unit tests).
   - **Ideal I–V:** I = 0 below V_on, and the vertical segment is at V_on. V_on = 0 gives the perfect switch.
   - **Shockley I–V:** I(0) = 0, and I → −I₀ in reverse. Raising T raises V_T. Raising I₀ or lowering n moves the knee down; at 10⁻¹⁴ A and n = 1 the knee is near 0.6–0.7 V at 25 °C.
   - **Load line:** the intercepts are V_in and V_in/R, and no input to the load line depends on the model.
   - **Operating point:**
     - It satisfies both the diode curve and the load line to a tight tolerance across the slider ranges (Shockley Newton convergence included, reverse V_in included).
     - Ideal: V_in ≤ V_on gives I = 0 and V_d = V_in.
     - V_R = V_in − V_d.
   - **Transfer curve:** zero output in the dead zone and slope → 1 above the knee for the ideal model; Shockley is monotonic and lies within a small band of the ideal curve when V_on is near the knee.
   - **Rectifier assume-and-verify:**
     - For every one of the 2 (half-wave) and 16 (bridge) assumptions at positive, negative and dead-zone v_in, exactly the true assumption is consistent, and every other is flagged on at least one diode.
     - Bridge at v_in > 2V_on: the correct pair conducts and v_out = v_in − 2V_on. The opposite pair conducts for negative v_in, and v_out keeps its sign.
     - Half-wave v_out = v_in − V_on above V_on, and 0 otherwise.
   - **Waveform:**
     - Dead-zone width: sin⁻¹(V_on/V_p) for the half-wave and sin⁻¹(2V_on/V_p) for the bridge.
     - Peaks: V_p − V_on and V_p − 2V_on.
     - Shockley's waveform is continuous with no sharp turn-on.
2. **The Activities, through the runner core with `stubTool`** (prior art: the Phasors and Semiconductors Activity unit tests).
   - Both Activities name the `diodes` Tool, and their Parts use the intended Modes and Setups.
   - Hidden layers are hidden where the Task asks for a reading and shown afterward.
   - Correct `choice` answers pass and wrong ones fail. The State-expression numeric keys judge correctly against a stub State.
   - The answer keys are encoded.
3. **Playwright end-to-end tests** (prior art: the Phasors and Semiconductors standalone and activity specs).
   - The Standalone page loads both Mode tabs.
   - Dragging the V_in handle changes the V_in slider and State, and the same holds for R.
   - Switching the model leaves the load line endpoints unchanged and moves the operating point.
   - Visiting V_in values adds transfer dots, and changing R clears them.
   - In Rectifier, clicking a wrong assumption flags a diode with no values shown; clicking the right one draws the path and adds a strip point.
   - The waveform reveal toggles, and its model switch changes the waveform.
   - Each Activity page: the Name gate, Submitting a numeric reading Task, the layer appearing after Submit, and downloading the Report.
   - Add the Tool to the display-fit spec's list.

## Out of Scope

- **Smoothing capacitors**, ripple, and any time-stepped circuit simulation.
- **Center-tapped full-wave** rectifiers.
- **Diode features beyond the two models:** a piecewise-linear model with a series resistance, reverse breakdown and Zener regulation, and diode capacitance and recovery.
- **Other circuits:** clippers, clampers, voltage multipliers, LEDs and photodiodes.
- **Large V_in in the Load line Mode:** V_in stays within ±3 V, so there is no zoom inset or autoscaling.
- **Shockley in assume-and-verify:** student on/off decisions always use the constant-drop rules. Shockley appears in the Rectifier Mode only on the revealed waveform.
- **No changes to:** the semiconductors Tool or any other Tool.

## Further Notes

- **Origin:** this spec came from a grilling session with the instructor. The key choices settled there:
  - a new Tool rather than new Modes in semiconductors;
  - two Activities;
  - a constant-drop ideal model with a V_on slider;
  - realistic silicon scales;
  - V_in capped at ±3 V with R from 100 Ω to 1 kΩ and a fixed current axis;
  - a pure model switch with no ghost of the other curve;
  - a schematic-only Rectifier with student assume-and-verify, contradiction flags and no numbers;
  - Activity-chosen phases;
  - a revealed waveform with its own model switch.
- **Open item: Activity 2.** The instructor paused the Activity 2 design. Parts A and B are settled above, and Part C's Questions are not. Confirm Part C with the instructor before building the Activity 2 ticket. The Tool itself does not depend on it.
- **Defaults taken without explicit confirmation:** Rectifier R from 100 Ω to 10 kΩ; V_p up to 10 V with a default of 3 V; removing `DiodesLoadLines/` once the Tool ships.
- **Implementation order:** a natural ticket order is: engine → Tool shell with both Modes and the shared model Controls → Load line plot with handles and the operating-point layer → transfer plot → Rectifier schematic and assume-and-verify → v_out strip and the revealed waveform → Activity 1 → Activity 2 (after the outline is confirmed) → site listing and e2e tests.
