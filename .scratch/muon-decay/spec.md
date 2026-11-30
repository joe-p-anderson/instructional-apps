# Spec: the Muon Time Dilation Tool (Frisch & Smith, 1963)

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new terms **Site**, **Energy band**, **Exposure** and **Reading** defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects [ADR 0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes). Follows the [Aether spec](../aether/spec.md) for structure and test seams.

Source: D. H. Frisch and J. H. Smith, "Measurement of the Relativistic Time Dilation Using μ-Mesons," *Am. J. Phys.* **31**, 342 (1963), and the film *Time Dilation: An Experiment with μ-Mesons*.

## Problem Statement

Students in PHY 2300 meet muon time dilation as a worked example: "muons made high in the atmosphere reach the ground because their clocks run slow." That version skips everything that makes Frisch and Smith's experiment convincing:

- **Choosing which muons to count.** The experiment only works because a slab of iron picks out a narrow band of speeds (0.9950c–0.9954c). The muons in that band are the ones that get through the iron and then stop in the plastic. Students never have to use a range–energy curve to choose that slab. They also never have to work out why about 1 ft of iron comes off at sea level, to make up for the air the muons crossed on the way down.
- **Measuring the clock.** The lifetime at rest is not an assumption. It is measured from oscilloscope photographs, one decay pulse at a time, with all the detector's quirks: a masked start, a sweep that ends at 8.5 µs, and false pulses from two muons passing close together.
- **The comparison itself.** About 563 counts/h at the summit against 408/h at sea level, where the at-rest clock predicts about 27/h.

The real apparatus is 10 tons of iron on a mountain top, so students can only watch the film. They can't make the choices or take the data themselves.

## Solution

A new Tool, **Muon Time Dilation** (`muons`), with two Modes, used in Standalone mode. No Activity is built yet. Students set up the detector, take time exposures of the masked oscilloscope face at both Sites, and read each decay time by eye with a movable graticule. They type each Reading into a table and export the Readings as CSV. The histograms, the lifetime fit and the time-dilation factor are done elsewhere (a spreadsheet, Python, or on paper).

### New terms

- **Site:** where the detector sits. **Mt. Washington** (6265 ft, 60.0 cmHg) or **Cambridge** (10 ft above sea level, 76.0 cmHg). The 218 g/cm² of air between them is what the muons cross on the way down.
- **Energy band:** the range of total energies, at the top of the iron, of the muons that get through the iron and stop in the plastic. Its lower edge is the energy whose range equals the iron thickness. Its upper edge is the energy whose range equals the iron plus the plastic.
- **Exposure:** one timed photograph of the masked oscilloscope face, as in the paper's Fig. 5. It is taken at one Site with one iron thickness, lasts 1, 2, 5 or 10 simulated minutes, and has a counter total.
- **Reading:** one decay time, in µs, that a student reads off an Exposure and types into its table.

### Detector setup Mode

Students choose the iron here, using the graphs.

- **Controls:**
  - **Site selector:** Mt. Washington or Cambridge.
  - **Iron stepper:** adds or removes whole layers of iron bars, 3 in (7.62 cm, about 60 g/cm²) each, from 0 to 16 layers (0–4 ft). The paper's setups are 10 layers (2½ ft, 600 g/cm²) at the summit and 6 layers (1½ ft, 359 g/cm²) at Cambridge. The readout gives the thickness in ft and in g/cm².
- **Displays:**
  - **Side view:** the pile of iron bars, layer by layer, over the plastic scintillator cylinder (11 in tall, 11 in across) and its photomultiplier. At Cambridge, a short note shows the 218 g/cm² of air the muons have already crossed.
  - **Range–energy plot,** like Fig. 7: range in iron (g/cm²) against total energy (in units of m_μc², with a second axis in joules). Two horizontal lines mark the iron thickness and the iron plus the plastic. The Energy band between them is shaded on the energy axis.
  - **Speed plot,** like Fig. 8(a): v/c against E/m_μc².
  - **γ plot,** like Fig. 8(b): γ against E/m_μc².
- **Layout (the instructor's decision after the code review; it replaces the mockup's top toolbar):** the standard `side` layout. The Controls column holds a Detector section (the Site selector, the iron stepper and the thickness readout) and a Plot section (Range (Fig. 7), v/c (Fig. 8a) or γ (Fig. 8b)). The Display shows the side view on the left and the one chosen plot, large, on the right.
- **Reading v/c to 4 decimals:** the v/c plot's axis closes in on the band (major lines every 0.001, minor every 0.0001), so the band's edges can be read to about 0.0001 off the grid. Only the axis range moves with the iron; the band's values are still not printed.
- **No number readouts of the band.** The app doesn't print E, v/c or γ for the band. Students read them off the graphs, which is the point of having the graphs. State still publishes them, so a future Activity can grade against them.

### Oscilloscope Mode

Students take Exposures and Readings here.

- **Setup Controls:** each Mode keeps its own State, so this Mode has its own Site selector and iron stepper. A hint over them reminds students to pick the iron in Detector setup. Every Exposure is stamped with the Site and iron in force when it was taken. Changing them doesn't clear earlier Exposures.
- **Schematic:** an apparatus schematic after the paper's Fig. 2.
  - **Detector:** the iron pile, drawn with the current number of layers, over the scintillator and photomultiplier.
  - **Signal chain:** the signal splits at A. One branch goes through the amplifier and discriminator to trigger the Tektronix 581 sweep. The other goes down the delay cable to the vertical input.
  - **Recording:** the camera faces the scope. The counting photomultiplier looks at the unmasked part of the face and feeds the register. It sees only decay pulses (and false pulses), never the start pulse, which the mask hides.
  - **Live behaviour:** while the live view or an Exposure runs, each muon flashes the scintillator and pulses travel down the chain. The register on the schematic is the same counter as the Exposure's; the live view doesn't add to it. At the live view's 21/s the wires can't show every muon: past 16 in flight a through-going muon is left off the schematic, and a decay or false pulse always shows (the oldest pulse in flight, of any kind, makes way for it). During an Exposure only the visible pulses (decays and false pulses) flash the schematic; the through-going muons aren't animated at the Exposure's 24× speed-up.
  - **Placement:** the schematic sits beside the live scope face, side by side, as in the mockup's variant A, and may be the smaller of the two.
- **Layout (the instructor's decision after the code review):** the standard `side` layout. The Controls column holds, in sections: Detector (the hint, Site, iron, thickness), Live view (Mask on), Exposure (length, Take exposure / Stop exposure), Exposures (a View selector: the live scope or one Exposure's photo), Readings (the table of the Exposure in view) and Export (Download CSV, Copy CSV). The Display shows one view at a time in the same space: the bench (the scope face beside the schematic), or the photo of the Exposure in view. The Display never scrolls; a long Readings table scrolls the Controls column, as the framework allows.
- **Live view (settled by the mockup):** the scope showing traces as they come, in real time: about 21 traces/s at the summit (19/s at Cambridge), with a short phosphor persistence (about 0.1 s). Most traces are one-pulse traces like Fig. 4(a), with an occasional decay double pulse like Fig. 4(b). The mask is off by default, and a "Mask on" toggle lays the mask over the live face, so it shows the Fig. 4(c) view an Exposure records.
- **Trace and pulse shape (after Fig. 4):** the baseline sits near the top of the face and pulses go down from it. Each pulse is a right triangle with a sharp left edge, 0.2 µs wide. The start pulse sits at t = 0. A decay pulse is between 3 minor and 3 major divisions deep, more or less at random. The mask hides the baseline and the whole start pulse (the first 0.5 µs), so only the tips of decay pulses show below its edge. There is no slit S; the paper's slit only positioned the trace, and the Tool doesn't need it.
- **Exposure:**
  - **Taking one:** the student chooses 1, 2, 5 or 10 min and presses **Take exposure**. A sped-up animation plays (a 10-min Exposure takes about 20–30 s), with a simulated clock and a counter.
  - **What the student sees:** the mask hides the undeflected traces and the first ~0.5 µs, as in Fig. 4(c). Decay pulses appear one by one, each coming out from behind the mask edge at its time. The through-going traces leave nothing visible.
  - **Counter:** goes up by one for each decay pulse that comes out from behind the mask. That includes false pulses, just like the photomultiplier counter in the paper.
  - **When it ends:** the finished Exposure becomes a photo and comes into view at once. The View selector goes back to the live scope or to any earlier Exposure's photo; Take exposure brings back the live scope.
- **Photo:**
  - **Look:** a Polaroid-style image like Fig. 5, which can be zoomed and panned.
  - **Hidden t = 0:** a dotted line on the mask shows where the hidden trace start sits, as in the paper's Fig. 4(c). This is the t = 0 students measure from.
  - **Graticule:** 1 µs major divisions with 0.2 µs minor ticks along a centre ruler. Students drag it **vertically only** to lay the ruler row against each pulse, as in the film. It can't move sideways, so t = 0 stays fixed to the sweep.
- **Readings table:** sits beside the photo in view, in the Controls column. Students type one decay time per row (µs), and can add and delete rows. The table shows how many Readings it holds next to the counter total, so students can tell whether they have missed any pulses.
- **Export:** **Download CSV** saves a `.csv` file and **Copy CSV** puts the same text on the clipboard (see the columns under Implementation Decisions).

### Physics, in short

- **Selecting the muons:** the iron picks out an Energy band, using real muon range data for iron, with the plastic counted as iron-equivalent (about 30 g/cm²).
- **Summit rate:** set by a summit muon spectrum, normalized so that 10 layers at Mt. Washington give about 563 visible true decays/h at the counter. False pulses (about 2½%) come on top, so the counter reads about 576/h. The summit rate barely depends on the iron (about 1% a layer).
- **Sea-level rate:** each muon reaching Cambridge started at the summit with more energy and was slowed by the air. It decays in flight on its own clock: its survival is exp(−∫dt/(γ(t)τ)), where γ falls as it slows. With the right iron this gives about 408 visible true decays/h (the counter reads about 415/h with the false pulses); with the wrong iron the count comes out wrong, by about 4% a layer (about ±10% at 4 or 9 layers instead of 6). No muons are made between the two altitudes.
- **Muons come straight down.** There is no angular spread.
- **Decays at rest in the plastic:**
  - **Charge mix:** μ⁺ and μ⁻ in a fixed ratio.
  - **μ⁺:** decays with τ = 2.197 µs.
  - **μ⁻:** gets captured by carbon nuclei. It has a shorter effective lifetime (about 2.03 µs), and a captured μ⁻ makes no decay electron. Overall, the plastic shows a lifetime of about 2.1 µs.
- **Detector quirks, all kept:**
  - **Mask delay:** decays before about 0.5 µs are hidden behind the mask.
  - **Sweep end:** decays after the 8.5 µs sweep are lost.
  - **False pulses:** a second through-going muon inside the sweep makes a pulse at a uniformly random time. At about 21 through-going muons/s at the summit (about 19/s at sea level) this is about 2½% of the counts.

## User Stories

1. As a PHY 2300 student, I want to see the detector as a pile of iron bars over a plastic scintillator and a photomultiplier, so that I can picture the apparatus from the film.
2. As a student, I want to add or remove iron one bar layer at a time, so that choosing the iron feels like stacking the real pile.
3. As a student, I want the iron thickness shown in both ft and g/cm², so that I can move between the pile and the range curve.
4. As a student, I want a range–energy plot for muons in iron, so that I can find which muon energies stop in my detector.
5. As a student, I want lines on the range plot for the iron and for the iron plus the plastic, so that I can see the two ranges that set the band.
6. As a student, I want the selected Energy band shaded on the energy axis, so that I can see how the iron thickness moves and narrows it.
7. As a student, I want v/c and γ plots against E/m_μc², so that I can turn my Energy band into a speed band and a time-dilation factor.
8. As a student, I want the app *not* to print E, v/c and γ for my band, so that I practise reading them off the graphs.
9. As a student, I want to see that 2½ ft of iron selects about 0.9950c–0.9954c (the PDG range data give 0.99485c–0.99529c, E ≈ 9.87–10.31 m_μc²), so that I can check my reading against the paper.
10. As a student, I want to choose the Site (Mt. Washington or Cambridge), so that I can repeat the measurement at both altitudes.
11. As a student, I want the setup to show the 218 g/cm² of air above Cambridge, so that I can work out how much iron to remove to select the same muons the summit counted.
12. As a student, I want the wrong iron at sea level to give a wrong sea-level count, so that my iron choice matters.
13. As a student, I want to choose the Site and iron in the Oscilloscope Mode too, so that I can take data without switching tabs.
14. As a student, I want an apparatus schematic like the paper's Fig. 2 beside the scope, with pulses running from the scintillator through the electronics to the scope and counter, so that I understand what makes each trace.
15. As a student, I want a reminder in the Oscilloscope Mode to work out the iron in Detector setup, so that I don't take data with a guessed slab.
16. As a student, I want a live scope view of muons crossing the scintillator, so that I can see what one trace and one decay look like before taking an Exposure.
17. As a student, I want to see that nearly every trace is a through-going muon, so that I understand why the paper masked the scope face.
18. As a student, I want to lay the mask over the live view, so that I can see what the Exposure will record.
19. As a student, I want to choose an Exposure length of 1, 2, 5 or 10 minutes, so that I can trade photo crowding against counts.
20. As a student, I want the Exposure to play as a sped-up animation with a clock and a counter, so that I can watch decays build up without waiting ten real minutes.
21. As a student, I want each decay pulse to appear as it happens during the animation, so that I can see decays come at random times.
22. As a student, I want the finished Exposure kept as a photo I can come back to while the page is open, so that I can read it at my own pace.
23. As a student, I want to zoom and pan the photo, so that I can tell crowded pulses apart.
24. As a student, I want the hidden trace start shown as a dotted line on the mask, so that I know where t = 0 is.
25. As a student, I want to drag the graticule up and down against each pulse, so that I can read its time against the minor ticks as in the film.
26. As a student, I want the graticule to stay fixed in time, so that my t = 0 can't drift while I read.
27. As a student, I want to type each decay time into a table beside the photo, so that my Readings are kept with the Exposure they came from.
28. As a student, I want to add and delete rows in the table, so that I can fix a mistake.
29. As a student, I want to see how many Readings I've entered next to the counter total, so that I can tell whether I missed a pulse.
30. As a student, I want the counter to count every decay pulse, including false ones, so that the counts behave like the paper's.
31. As a student, I want decays after 8.5 µs to be missing, so that I meet the same cutoff the paper corrects for.
32. As a student, I want no decays before the mask edge, so that I learn why the paper's f(t) starts at 0.5 µs.
33. As a student, I want occasional false pulses at random times, so that I can estimate a background the way Sec. IV-G does.
34. As a student, I want the lifetime at rest to come out near 2.1 µs and not 2.2, so that I meet μ⁻ capture in the plastic.
35. As a student, I want to take several Exposures at each Site, so that I can build up enough counts for a histogram.
36. As a student, I want changing the Site or iron to keep my earlier Exposures, so that summit and sea-level data sit side by side.
37. As a student, I want every Exposure stamped with its Site, iron, length and counter total, so that I know where each Reading came from.
38. As a student, I want to download my Readings as a CSV file, so that I can make histograms and fit the lifetime in a spreadsheet or Python.
39. As a student, I want to copy the same CSV to the clipboard, so that I can paste straight into a spreadsheet.
40. As a student, I want the counter totals in the CSV, so that I can compare summit and sea-level rates per hour.
41. As a student, I want to export my Readings as CSV as I go, so that closing the tab doesn't lose an hour of reading. (The instructor's decision after the code review: the app doesn't save Exposures; the CSV is how students keep their data.)
42. As a student, I want summit and sea-level rates of about 563/h and 408/h of true decays with the right iron (the counter reads about 576/h and 415/h with the false pulses), so that my result agrees with the paper's within statistics.
43. As a student, I want each Exposure to have different random data, so that my results are mine and show real scatter.
44. As a student on a narrow screen, I want the photo and the readings table still usable, so that I can work on a laptop.
45. As an instructor, I want the Tool on the site index and in the README under PHY 2300, so that students can find it.
46. As an instructor, I want the physics to come from real muon range data and decay in flight, not hard-coded counts, so that the Tool answers "what if" questions honestly in lecture.
47. As an instructor, I want the Mode State to publish the Energy band, v/c and γ, so that a later Activity can grade students' readings of the graphs.
48. As an instructor, I want a share link to open the Tool with a given Site and iron, so that I can hand out a starting point.

## Implementation Decisions

### Glossary

Add **Site**, **Energy band**, **Exposure** and **Reading** to GLOSSARY.md as defined above. Don't use **Run** for "a batch of data at one setting". In this repo Run already means one student's work through an Activity. Use Exposure, or "Exposures at a Site".

### Muon engine

A pure module with no DOM. It holds all the physics and is the main test seam.

- **Range–energy:**
  - **Source:** the CSDA range of muons in iron, from the PDG muon tables (Groom, Mokhov and Striganov), stored as a short table and interpolated in log–log.
  - **Units:** energy is total energy in units of m_μc² (105.66 MeV).
  - **Functions:** range(E), and its inverse E(range).
- **Energy band:**
  - **Edges:** E_lo = E(iron) and E_hi = E(iron + plastic).
  - **Plastic:** iron-equivalent and fixed at about 30 g/cm², as in the paper.
  - **Shown in:** v/c and γ for both edges are part of State.
- **Kinematics:** v/c = √(1 − 1/E²) and γ = E, with E in units of m_μc².
- **Air:**
  - **Altitude to column:** a standard atmosphere scaled to the two pressures. Mt. Washington is 60.0 cmHg; the column to Cambridge is 218 g/cm², which is 13.6 × 16.0.
  - **Air stopping:** uses the PDG muon table for air. This makes 218 g/cm² of air worth about 277 g/cm² of iron at these energies (the paper says about 270).
- **Decay in flight:**
  - **Method:** step a vertical muon down from 6265 ft to 10 ft. At each step, lose energy by dE/dx in air and add proper time dτ = dt/γ. Survival is exp(−τ_total/τ_μ), with τ_μ = 2.197 µs in flight.
  - **Back-tracking:** a function returns, for a muon at sea level with energy E, the energy it had at the summit.
- **Rates:**
  - **Summit spectrum:** a smooth differential muon spectrum dN/dE at mountain altitude, roughly flat in E near 1 GeV. It is normalized so the paper's band (10 layers, Mt. Washington) gives 563 visible true decays/h at the counter (false pulses come on top).
  - **Summit rate:** the integral of dN/dE over the Energy band.
  - **Sea-level rate:** the integral over the band of dN/dE at the matching summit energy, times survival, with the Jacobian between the two energies.
  - **Through-going rate:** about 21/s at the summit and 19/s at sea level.
- **Decays at rest:**
  - **Charge mix:** a fixed μ⁺/μ⁻ ratio (a constant, about 1.25).
  - **μ⁺:** decays with τ = 2.197 µs.
  - **μ⁻:** has an effective lifetime of about 2.03 µs, and a capture fraction of about 8% gives no electron.
  - **Electron detection:** the probability is a constant, folded into the summit normalization.
- **Exposure generator:**
  - **Input:** Site, iron, length and a random source.
  - **Output:** an ordered list of events, each with a wall-clock time inside the Exposure, a decay time in µs, and a kind (true decay or false pulse).
  - **Mask:** events with decay time < 0.5 µs or > 8.5 µs are dropped.
  - **False pulses:** arrive at (through-going rate)² × 8.0 µs, with times uniform over the visible window.
  - **Counts:** Poisson.
  - **Counter total:** the number of visible events.
  - **Randomness:** the random source is injected, so tests are deterministic. The Tool draws fresh randomness for each Exposure and doesn't seed it per student.
- **CSV text:**
  - **Header:** one block giving the Tool, the mask delay (0.5 µs), the sweep end (8.5 µs) and the plastic iron-equivalent.
  - **Columns:** one row per Reading: `exposure`, `site`, `iron_layers`, `iron_ft`, `iron_g_cm2`, `length_min`, `counter_total`, `decay_time_us`.
  - **Empty Exposures:** an Exposure with a counter total but no Readings still gets one row with an empty `decay_time_us`, so its count isn't lost.

### Tool

- **Contract:** framework v1's, Tool id `muons`, title "Muon Time Dilation". Two Modes, `setup` (title "Detector setup") and `scope` (title "Oscilloscope"). Panel layout `side`.
- **Setup Mode State:** `site` and `layers` (Setup keys); `ironGcm2`, `ironFt`, `Elo`, `Ehi`, `vlo`, `vhi`, `gammaLo`, `gammaHi` (published, for future Activities).
- **Scope Mode State:**
  - **Setup keys:** `site`, `layers`, and `exposureMinutes` (1, 2, 5 or 10).
  - **Exposures list:** each entry has id, Site, layers, length, counter total, its event list (so the photo redraws the same), its graticule offset, and its Readings.
  - **Exposures in memory; share link:** the instructor's decision after the code review: the Exposures are not saved. They live in memory (and in State) while the page is open, and students keep their data by exporting the CSV. A share link carries only the Setup keys.
- **Photo rendering:** drawn from the stored event list on a canvas, in the style of Fig. 5. Pulses hang from the mask edge as the visible tips of right triangles, with the sharp edge at x = decay time and a faint glow. A dotted t = 0 line sits on the mask. The graticule is an overlay that can only be dragged vertically. Zoom and pan act on the photo and graticule together.
- **Exposure animation:** plays the event list in wall-clock order at a fixed speed-up, with a clock and counter readout, and can be stopped (a stopped Exposure is discarded). Only one Exposure runs at a time.
- **Live view:** real time with short persistence and a Mask on toggle, as decided by the mockup (see Oscilloscope Mode). It uses the same engine for trace rates and decay times.
- **Readings table:** number inputs in µs, one row per Reading, with add and delete. It shows "Readings n / counter N". Values outside 0–8.5 µs are allowed, but the row is flagged.
- **Listings:** add the Tool to the tool list, the site index and the README under PHY 2300.
- **Framework changes:** none.

## Testing Decisions

A good test checks behaviour through a public seam, not internals. There are two seams. Most of the coverage is in the engine. E2e stays thin, as in the Aether spec.

1. **The muon engine, with node:test** (prior art: the Aether and Phasors engine unit tests).
   - **Range table:** range(E) matches the PDG table at its tabulated points. E(range(E)) round-trips.
   - **Paper's summit band:** 600 g/cm² of iron plus 30 of plastic gives E_lo ≈ 10.0 and E_hi ≈ 10.5 m_μc², and v/c ≈ 0.9950–0.9954, within the width of one of the paper's grid lines: the PDG range data give E ≈ 9.87–10.31 and v/c ≈ 0.99485–0.99529.
   - **Kinematics:** at E = 10, v/c = 0.99499 and γ = 10.
   - **Air:** 218 g/cm² of air slows a muon by about as much as 270 g/cm² of iron, within a stated tolerance (the engine gives about 277).
   - **Flight time:** a 0.9952c muon takes about 6.4 µs to fall 1907 m.
   - **Survival:** with γ ≈ 8.4 the survival is about 0.72, as in the paper, within a stated tolerance: the engine's mean γ in flight is about 7.95 and its survival about 0.69. Without time dilation it would be about 0.05.
   - **Rates:** 10 layers at the summit give 563 visible true decays/h by construction (the counter, with false pulses, about 576/h). 6 layers at Cambridge give about 408/h (counter about 415/h), within the stated tolerance. Too much or too little iron at Cambridge moves that rate visibly (about ±10% at 4 or 9 layers); the summit rate barely depends on the iron.
   - **Exposure generator, with an injected random source:**
     - Reproducible for a fixed source.
     - No event before 0.5 µs or after 8.5 µs.
     - Over many Exposures, the mean count matches rate × length.
     - The true-decay times fit an exponential with a lifetime of about 2.1 µs.
     - False pulses are about 2½% of counts at the summit and spread evenly over the window.
     - Setting the capture fraction to zero gives a lifetime of 2.197 µs.
   - **CSV text:** has the header block, the stated columns and one row per Reading, and handles Exposures with no Readings.
2. **Playwright Standalone page, one spec file** (prior art: the Aether Standalone spec).
   - **Page:** the two Mode tabs load, and the title is right.
   - **Detector setup:** stepping the iron changes the thickness readout, and State publishes a band.
   - **Oscilloscope:** a 1-min Exposure finishes and puts a photo in the list with a counter total. Typing two Readings shows "Readings 2 / counter N". Copy CSV gives text with the header and two rows.
   - **Share link:** after an Exposure with a Reading, a share link carries only the Setup keys, and a reload leaves no Exposures (they live in memory).
   - **Display fit and Tool contract:** add the Tool to the display-fit spec's list. The existing Setup-keys contract spec covers it automatically.
   - **E2e budget:** no e2e for physics values, photo drawing, graticule drag details, animation timing or the live view. Those belong to the engine, or to the eye during the mockup.

## Out of Scope

- **Activities:** no guided Activity, Tasks, Conditions or Report for now. State publishes the band values so one can be added later.
- **Fitting in the app:** histograms, lifetime fits, the time-dilation factor and the accidental-background subtraction all happen outside the app.
- **Angular distribution:** muons come straight down. The cos²θ spread and the iron pile's finite width are not modelled.
- **Muon production:** no muons are made between the two altitudes (the paper's Sec. IV-A).
- **Other Sites:** other altitudes or latitudes, a variable atmosphere, and time-of-day changes.
- **Reading aids:** a cursor that snaps to pulses, click-to-record, or automatic logging of decay times. Readings are by eye.
- **Sideways graticule movement.**
- **Electronics drift:** discriminator thresholds, amplifier gain, and the paper's electronics drift.
- **Exposures in share links.**
- **Saving Exposures:** the app doesn't keep Exposures past the page (no autosave, no restore on reload); students keep their Readings by exporting the CSV.
- **Framework changes.**

## Further Notes

- **Mockup first.** Ticket 1 is a throwaway prototype, in the style of the Aether Fizeau prototype, that the instructor reviews before either Mode is built. It covers:
  - **Detector setup Mode:** the pile side view, the iron stepper, the Site selector, and the range, v/c and γ plots with the shaded Energy band. It also covers how these fit on the page.
  - **Oscilloscope Mode schematic:** the Fig. 2-style apparatus drawing with the live pile, the signal flowing on each muon, and its placement next to the scope face.
  - **Live view:** pace (real time at 21/s, or slowed), persistence, and the Mask on view.
  - **Exposure animation and photo:** the sped-up build-up, the dotted t = 0, and the vertically dragged graticule.

  Physics in the mockup can be rough (placeholder curves and rates). The engine ticket pins it down later.

  **Done.** The prototype is on branch `prototype/muon-decay-mockup` (`tools/muons/prototype-mockup.html`). The verdict is under `## Answer` in ticket 1: tabbed Detector setup, schematic side by side with the scope, a real-time live view, Fig. 4 pulse shape and no slit S.
- **Iron layer size:** 3-in layers make the paper's 2½ ft and 1½ ft exactly 10 and 6 layers. The paper notes it "should have used one less layer" at Cambridge. With 3-in layers, the iron that best matches the air (about 330 g/cm²) falls between 5 and 6 layers, which makes a good discussion point.
- **Normalization:** the summit normalization (563/h) and the through-going rates (21/s and 19/s) come from the paper's Table I and Sec. IV-G. The sea-level count is *not* normalized to 408. It comes out of the decay-in-flight calculation, and the engine tests pin it near the paper's value.
- **Bench-scope prior art:** the bench-scope Tool ([Spec 0002](../../docs/specs/0002-bench-scope.md)) already draws a scope graticule and traces. Reuse its drawing helpers where they fit, but this scope is a fixed-timebase 1963 Tektronix 581 face, not a bench scope with knobs.
- **Implementation order:** a natural ticket order is: mockup (Detector setup, Oscilloscope schematic, live view, Exposure photo) → engine → Tool shell with both Modes → Detector setup Mode with its plots → Exposure generator, animation and photo → graticule and Readings table → CSV export and persistence → live view (as the mockup decided) → listings, glossary and e2e.
