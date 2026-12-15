# Instructional Apps

Interactive single-page lecture activities: a simulation that students manipulate through a guided, staged series of tasks, ending in a file they turn in.

## Language

**Tool**:
A simulation with its own Controls and Displays, usable on its own indefinitely, independent of any lecture.
_Avoid_: app, sim, widget

**Standalone mode**:
Using a Tool with no Activity loaded: every Control available, work autosaved, no Tasks and no Report.
_Avoid_: free play, sandbox

**Mode**:
One of the distinct interactions a Tool offers (e.g. electric field, potential, Gauss's law within an electrostatics Tool).
_Avoid_: view, tab, screen

**Setup**:
The starting values a Tool is put into, such as preset Control values or a chosen Mode.
_Avoid_: preset, config, initial state

**Activity**:
A guided lecture exercise built on a single Tool: an ordered set of Parts that ends in a Report. One Tool can host many Activities.
_Avoid_: app, lab, assignment

**Activity editor**:
The instructor's page for building and changing Activities: it opens an Activity from the site's folder, edits its Parts, Tasks, Conditions and Questions against the live Tool, previews it, and saves it back.
_Avoid_: builder, authoring tool, designer

**Part**:
One major section of an Activity, shown to the student as a tab: a Mode and Setup of the Tool, with its own State and an ordered list of Tasks.
_Avoid_: tab, experiment, stage, section

**Task**:
One step within a Part: the Controls it exposes, an optional Condition, and its Questions.
_Avoid_: step, stage, exercise

**Control**:
An input the student uses to change the simulation (slider, toggle, draggable marker).
_Avoid_: knob, widget, input

**Display**:
A view that renders the simulation for the student (plot, diagram, canvas).
_Avoid_: graph, panel, view

**Panel layout**:
How the page arranges a Tool's Controls and Displays and an Activity's Tasks: `side`, `strip` or `banner`. Fixed per Tool; an Activity cannot change it. When the screen is too narrow for the Tool's Display, `side` moves its Tasks into the Task drawer.
_Avoid_: theme, skin, template

**Task drawer**:
The narrow-screen home of a `side` layout's Tasks: a bar above the Display with the current Task's title, Submit and last result, which opens over the Display to show the whole current Task.
_Avoid_: tasks panel, sidebar

**Revealable layer**:
A part of a Display that a Task can hide while it asks the student for that quantity and a later Task shows again (e.g. the resultant phasor, or Z_total). It is a Control, so Task hide and show lists act on it; hiding it hides its drawing and its readouts, while State keeps publishing its values.
_Avoid_: overlay, reveal, mask

**State**:
The named values a simulation exposes for tasks to read and record.
_Avoid_: params, sim variables

**Condition**:
A test on the State that a task requires to pass; it judges what the student did in the simulation, not what they wrote.
_Avoid_: check, goal

**Question**:
Something a task asks the student to answer; either graded (numeric with tolerance, multiple choice) or recorded only (free text).
_Avoid_: prompt, reflection

**State expression**:
A formula over a Part's State names (such as `1/sqrt(L*C)` or `I * 1000`), worked out from the live State at Submit. It can serve as a graded Question's answer or as a value a Condition tests, so the key follows what the Tool shows instead of being a number written in advance.
_Avoid_: formula, computed answer, derived key

**Submit**:
The student's deliberate act of committing the current state of a task for evaluation; values the student merely passes through are never evaluated.
_Avoid_: check, submission

**Attempt**:
One Submit of a task, with the State and answers at that moment and whether it passed. A Submit that repeats the previous failed Attempt's State and answers exactly is refused and is not an Attempt.
_Avoid_: try, submission

**Hint**:
Guidance a Task reveals after a set number of failed Attempts.
_Avoid_: help, tip

**Run**:
One student's work through an Activity in one browser, from first load onward; every Report from it carries the same Run fingerprint and the student's name.
_Avoid_: session, attempt (an Attempt is one Submit within a Run)

**Name gate**:
The screen that asks for the student's name before a Run starts. It is shown only when the browser has no stored name; a name entered once is used for every Activity on the site until the student signs out.
_Avoid_: login, sign-in screen

**Report**:
The file a student downloads from an Activity and turns in to Brightspace, holding their name, Attempts, answers and snapshots from one Run. It may be partial.
_Avoid_: submission, PDF, assignment

**Report Viewer**:
The page for opening Reports: instructors open a class's Reports together to check for duplicates, score and export grades; students open their own Report to read or print it.
_Avoid_: grader, dashboard

**Model** (Aether):
One of the theories of light and the aether whose predictions the Aether Tool draws: Stationary aether (no drag), Total drag, Fresnel partial drag, and Lorentz/Einstein.
_Avoid_: world, theory (in UI)

**Diode model** (Diode Circuit Behavior):
The I–V law the Diodes Tool gives its diode, chosen by a switch shared by both Modes: ideal (constant drop: no current below V_on, any current at V_on) or Shockley (I = I₀(e^(V/nV_T) − 1), set by n, I₀ and T). The Rectifier's assume-and-verify always uses the constant drop; the switch shapes only the revealed waveform there.
_Avoid_: Model (that is the Aether Tool's), approximation, diode type

**Site**:
Where the Muon Time Dilation Tool's detector sits: Mt. Washington (6265 ft, 60.0 cmHg) or Cambridge (10 ft above sea level, 76.0 cmHg). The 218 g/cm² of air between them is what the muons cross on the way down.
_Avoid_: location, altitude (in UI)

**Energy band**:
The range of total energies, at the top of the iron, of the muons that get through the iron and stop in the plastic scintillator. Its lower edge is the energy whose range equals the iron thickness; its upper edge, the energy whose range equals the iron plus the plastic.
_Avoid_: energy window, cut

**Exposure**:
One timed photograph of the masked oscilloscope face, as in Frisch and Smith's Fig. 5: taken at one Site with one iron thickness, 1, 2, 5 or 10 simulated minutes long, with a counter total.
_Avoid_: run (a Run is one student's work through an Activity), shot, batch

**Reading**:
One decay time, in µs, that a student reads off an Exposure and types into its table.
_Avoid_: measurement, data point

**Graticule** (Muon Time Dilation):
The transparent ruler laid over an Exposure's photo: 1 µs lines with a centre ruler ticked every 0.2 µs. The student drags it up and down only, against each pulse, so t = 0 stays fixed to the sweep.
_Avoid_: grid, cursor

**Live view**:
The Oscilloscope Mode's scope face in real time, whenever no Exposure plays: one trace per through-going muon (about 21/s), fading in about 0.1 s, with an occasional decay double pulse. "Mask on" lays the mask over it, so it shows the masked face an Exposure records. It adds to no counter.
_Avoid_: preview, demo

**Picture** (Gaussian Statistics):
Which of the three views of convolution the Gaussian Statistics Tool's Convolution Mode shows: the Dice grid (the 6 × 6 outcomes of two dice, a sum's cells lit along their anti-diagonal), the Joint plane (sampled (x, y) points with a band x + y = z) or Flip and slide (g(z − x) slid over f(x)). It is a Control, so Setups and Tasks can set or lock it.
_Avoid_: view, panel, diagram

**Error source** (Gaussian Statistics):
One named, independent contribution to the error in a hand-timed period, with its own parent shape: the *start delay* and the *stop delay* (reaction delays, each right-skewed: an exponentially modified Gaussian of mean 200 ms and σ 36 ms), the *timing error* (stop delay − start delay, nearly symmetric with mean 0) and the *stopwatch resolution* (uniform, ±5 ms). The Convolution Mode offers them beside the abstract shapes (uniform, triangular, exponential, bimodal, Gaussian), and offers *Start delay, subtracted* for Y, so stop − start is built by adding a mirrored shape.
_Avoid_: error term, noise source, component

**Cut** (Gaussian Statistics):
The threshold, in σ, beyond which a test in the Gaussian Statistics Tool's Tests Mode rejects H₀: 2σ, 3σ or 5σ, each shown with its two-tailed α (0.0455, 0.0027 and 5.7 × 10⁻⁷), the fraction of honest experiments it rejects. Every test is two-tailed. It is a Control, chosen before looking at the result.
_Avoid_: threshold, significance level (for the Cut itself; α is its significance level), confidence level
