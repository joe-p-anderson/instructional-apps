# Spec: the Accelerators Tool ("Particle Accelerators")

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md). This Tool builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)) and the shell revision. It respects [ADR 0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, distinct interactions as Modes) and [ADR 0003](../../docs/adr/0003-major-versioned-framework-folder.md). ADRs 0001, 0004 and 0005 only apply once an Activity exists (see Out of Scope). Structure, testing and site listing follow the [Diodes spec](../diodes/spec.md) and the [Muon decay spec](../muon-decay/spec.md), including the muon decay spec's practice of a throwaway mockup reviewed before a Mode is built.

## Problem Statement

PHY 2300 (Modern Physics) has a lab on particle accelerators. It is built around one idea: **many small pushes in step with the particle beat one big push**. The lab uses bench work (the e/m tube and the optics bench) and paper calculations (a Newtonian-speeds pre-lab, design calculations, comparisons with real machines and a synthesis table). Students have no way to *run* an accelerator:

- **Linac.** Students can calculate L_n = v_n/2f, but they never see a particle arrive at a gap with the wrong polarity when V or f doesn't match the tube lengths. They also never see the first tubes shrink toward zero as the injection energy drops.
- **Cyclotron.** The bench e/m tube shows a circular orbit, but not the spiral, the dees, or the RF staying in step. The famous breakdown (the orbit frequency drifting off f_RF as energy grows) is only told, never seen. Students also lack the tools to see that the failure energy depends on the dee voltage.
- **Synchrotron.** Students hear that B and f_RF "must ramp", but they never see what happens when one ramp is frozen. They also never compare how strongly electrons and protons radiate.
- **Focusing.** The optics bench shows that a converging and a diverging lens together focus. The link to a quadrupole, which focuses in one plane and defocuses in the other, stays abstract.

The lab is **mainly about the Newtonian regime**: accelerating charged particles with E and B fields. Relativity is where the Newtonian designs break. The instructor also wants the Tool to be usable in later courses, after relativity, so relativity has to be present but not on by default.

## Solution

A new Tool, `accelerators` ("Particle Accelerators"), built on framework v1, with four Modes: **Linac**, **Cyclotron**, **Synchrotron** and **Quadrupole**. It uses the standard `side` Panel layout. It is listed under PHY 2300.

There is **no Activity for now**. The instructor will design the Activity (one Activity, one Part per Mode, covering only the simulation outcomes) once the Tool settles. The pre-lab, the e/m bench, the optics bench, the real-machine comparisons (Fermilab, Lawrence, APS, LHC) and the synthesis stay on the paper worksheet. The Tool is built so those comparisons can be checked in it.

**Each Mode starts with a throwaway UI mockup.** The instructor reviews it before that Mode is built, and the verdict is written back into this spec.

### Shared across Modes

- **Particle picker:** electron, proton, deuteron, alpha (e⁻, p, d, α), with exact charges and masses. It is shared by all four Modes.
- **Relativity toggle:** in every Mode, **off by default**.
  - Off: Newtonian kinematics, K = ½mv² and p = mv.
  - On: γ, K = (γ−1)mc² and p = γmv.
- **v > c flag:** with relativity off, speeds above c are allowed and the physics stays Newtonian. Every v/c readout turns red and a badge reads "v > c: Newtonian model invalid". This links back to the pre-lab, where students found the energies for c/2 and 3c/4, and gives students a reason to try the toggle.
- **Time Controls**, in Linac, Cyclotron and Synchrotron:
  - Play / Pause / Reset.
  - A speed slider that sets the gaps or turns per second. In the Synchrotron it sets how long the whole run takes to play instead (see Synchrotron Mode, Playback).
  - **Run to end**, which computes the whole run at once, fills every plot and readout, and leaves the animation on the last few turns or gaps. This keeps realistic settings (hundreds of turns, or 10⁷ for an LHC-like ring) usable.
- **Energy readouts** in eV with SI prefixes, and as K/mc².
- **Phase φ** is shown from −180° to +180° everywhere: the φ plots, the Gap voltage tab's x-axis, the tables and the State. The design crest is at +90°, and a phase wrapping past 180° never jumps across a 0/360° seam on a plot.

### Linac Mode

A drift-tube (Wideröe-style) linac. Gaps are thin, and adjacent gaps see opposite polarity, so the field must reverse once while the particle is inside each tube.

- **Build, then detune:**
  - The student sets the particle, the design gap voltage V₀, the design frequency f₀, the number of gaps N, and the injection energy K_inj. Then they press **Build**.
  - Build lays out the tubes as L_n = v_n/(2f₀), where v_n is the design speed inside tube n: the injection speed for tube 1, and the speed after gap n − 1 for later tubes (each gap gives qV₀ on crest). Gap n sits at the exit of tube n, under the kinematics of the current relativity setting.
  - Changing a design Control (or the particle or relativity) leaves the built tubes in place and lights **Build ●**, so a student can run the old tubes with the new setting.
  - **Build sets the running V and f back to V₀ and f₀**, so the first run on every new machine is on crest.
- **Running sliders:** the running gap voltage V and the running frequency f are separate sliders. They start at the design values and can be detuned without rebuilding.
  - **V:** 0 to 2 V₀ in 1 % steps.
  - **f:** ±10 % of f₀ in 0.1 % steps. The phase slip grows as about 180° · n · Δf/f, so a 12-gap machine loses crest near ±4 % and a 40-gap one near ±1 %.
  - Each reads as its raw value, with "design" or the detuning (e.g. "+3.0 %") under it, and a ▲ marks the design value on the track.
- **Changing any parameter resets time** to injection and empties the plots, as in the Cyclotron. This covers V, f, the particle and relativity. Speed is not a parameter.
- **Gap kick:** ΔK = qV sin φ, where φ is the RF phase when the particle reaches the gap. The design puts every arrival on crest (φ = 90°). When detuned, φ drifts from gap to gap. K grows more slowly and then turns over, and once φ passes 180° (shown wrapped, as negative φ) the particle is decelerated. There is no synchronous-phase or phase-stability physics.
  - If a gap leaves K ≤ 0, the run ends there, with a grey "Stopped at gap n" badge. The particle does not turn back.
- **Injection energy K_inj:** stands in for the electrostatic first stage. As K_inj → 0, L₁ → 0, which is the reason an electrostatic stage is needed.
- **Time Controls:** the shared ones, plus:
  - **◀ Back** and **Step ▶.** Step runs on to the next gap crossing and pauses there, and Back returns to the previous crossing. Play, Run to end and Reset are unchanged.
  - **Speed** in gaps/s, from 0.5 to 4 (2 RF cycles/s, since each gap is half an RF period), default 2. The cap keeps the polarity flips from flashing fast.
  - **Inject particles**, at the top of the time Controls, on by default. Off: there is no particle and only the RF runs. The tubes flip polarity, black arrows show E in each gap (from the + tube to the − tube) growing and reversing, and the Gap voltage cursor sweeps. Play loops for ever and Speed reads in RF cycles/s. Step, Back and Run to end are disabled, and Reset goes back to phase 0. The readouts show f, the period and the gap V in place of K.
- **Displays** (mockup variant A: the whole machine to scale across the top, two tabbed cells underneath):
  - **Drift-tube diagram:** the tubes to scale across the full width, with **Fit / ×4 / ×16** zoom (zoomed views follow the particle) and a scale bar.
    - The tubes are tinted + / − and flip at f.
    - Each gap is outlined in its colour: teal for odd gaps and purple for even, kept apart from the + / − tints.
    - An arrow over each gap shows the force on the particle now: green forward, red backward.
    - Each arrival flashes a ring and leaves a mark under its gap: a green dot on crest, orange off crest, and a red ✕ for a wrong-polarity, decelerating arrival. A caption describes the last arrival.
  - **Left cell, tabs K vs gap | Tube table** (K vs gap shown first):
    - **K vs gap**, with the dashed **design line** K_inj + n·qV₀. It stays put while the student detunes, so the gap between it and the run is the effect of detuning.
    - **Tube table:** n, L_n, v_n and K_n for each tube, plus the total length. Students check a hand design against it number by number, and see L_n level off at c/2f for electrons when relativity is on.
      - v is given in **m/µs**, with a **m/µs | β** switch (β = v/c). With f in MHz, L_n = v_n/(2f) then comes out directly in metres.
      - It pages (‹ ›) instead of scrolling, and follows the current tube while playing. Wrong-polarity arrivals are marked ✕ in their rows.
      - A **Show** switch hides it, so students can compute it by hand first. Hiding it also hides the total-length readout (and the length in the Build note), while the to-scale diagram and its scale bar stay. In the free Tool it is on by default. An Activity Task can start the table hidden and locked (🔒 on its tab) until the student submits their own table.
      - The m/µs | β and Show switches sit in the tab bar while the table tab is open.
  - **Right cell, tabs Gap voltage | φ vs gap** (Gap voltage shown first):
    - **Gap voltage:** V_gap against RF phase over one period, from −180° to +180° (with ns underneath). It has one curve for odd gaps and one for even, in the teal and purple gap colours, and a cursor sweeps across it as time runs. Each arrival leaves a dot on its gap's curve: on the crest when tuned, drifting when detuned. The half of the cycle that accelerates the chosen particle is shaded (it flips for an electron), and the crest is marked. This is what φ vs gap sums up: φ vs gap alone isn't clear to students unless they see the gap field oscillate and where the particle meets it relative to the peak.
    - **φ vs gap.**
  - **Both gap axes** (K vs gap and φ vs gap) run from 1 to N from Build, filling in as gaps are reached, so the points never jump as the axis rescales and the empty axis gives nothing away.
- **Readouts,** in a strip at the top of the Display area: K, K/mc², v/c, total K/q (the single potential difference that would do the same job, compared with V₀), total length, and the v > c badge.
- **Reduced motion:** with the OS set to reduce motion, the parts that flip every half RF cycle are hidden while it plays: the tube tints, the gap arrows and the Gap voltage cursor. They show again when paused or stepping.
- **Electrons:** with relativity off, electron tubes keep growing as √n and v passes c (flagged). With it on, they approach equal lengths c/2f.

### Cyclotron Mode

- **Controls:**
  - B, from mT (e/m tube scale) up to about 2 T.
  - **Extraction radius R_ext**, where the beam is extracted. The dees (the magnet) are drawn at R = R_ext/0.8, so the extraction circle sits inside them. The Control sets R_ext rather than R, so Lawrence's 0.39 m (his orbit radius at extraction) goes straight in. The mockup still has an R slider with R_ext = 0.8 R; that is the one point where the Mode differs from it.
  - Dee voltage V.
  - **f_RF slider:** it sets the detuning Δf/f_c, from −2 % to +2 % of f_c in 0.01 % steps, centred on f_c.
    - The detuning is the stored setting, so changing B or the particle keeps it.
    - The slider reads as the raw f_RF, with the detuning under it ("+0.20 % from f_c").
    - Typing takes either a frequency (15.2 or 15.2 MHz) or a detuning (+0.2 %). Values are clamped to ±2 %, and a typed value can be finer than a step.
    - The tolerance for staying on crest is about 1/(4N) for N turns, so at low V no slider step is fine enough. Match f_c or typing is expected there.
  - **Match f_c**, an inline button beside the slider, sets the detuning to 0, so f_RF = qB/2πm for the current particle and B, using the rest mass.
  - **Track f_RF** (synchrocyclotron), a checkbox: f_RF follows the particle's actual orbital frequency. Under Newtonian kinematics f_c does not change, so this only matters with relativity on.
    - It disables the slider and Match f_c. The slider keeps the student's setting and goes back to it when Track is turned off.
    - The followed frequency shows on the Frequency plot and in the readouts.
  - **Inject particles**, at the top of the time Controls, on by default, as in the Linac. Off: there is no particle, and the RF runs on its own (Play loops for ever, Run to end is disabled, and Speed reads in RF cycles/s). The dees swap polarity, and E in the gap reverses with them.
  - **Changing any parameter resets time** to injection, and with it the plots' turn axis. Speed is not a parameter.
- **Physics:**
  - Two thin gap crossings per turn, each ΔK = qV sin φ.
  - Between gaps, a semicircle of radius r = p/(qB) at the particle's orbital frequency.
  - The beam is extracted when r reaches R_ext. If it never gets there, the run ends as **stalled** once K falls below half its peak.
  - **Injection point:** the particle starts on the gap, displaced along it so that the spiral's outer turns are centred on the extraction circle. Without this, a high V (few, widely spaced turns) leaves the spiral visibly off-centre.
- **Displays** (mockup variant A: the dees on the left at full height, plots and readouts on the right):
  - **Top-down dees and spiral:** two D's inside radius R, with a dashed extraction circle at R_ext and a ◆ at the injection point.
    - The dees are tinted + / − and flip at f_RF.
    - Gap arrows: with no particle they show E across the gap. With one, they show the force on it: green speeds it up across the gap, red slows it.
    - The particle traces its spiral. The spiral is decimated: every k-th turn is drawn so lines stay at least 3 px apart (k from the mean spacing between turns), and the last turns are drawn in full. A caption says which turns are drawn.
  - **K vs turn**, with a dashed **"all on crest"** line: K after n crossings at the full qV, up to K_max. Even slight dephasing then shows as lost energy.
  - A tabbed cell under it: **Gap voltage | φ at gap | Frequency**.
    - **Gap voltage** (shown first, as in the Linac): V_gap vs RF phase over one period, from −180° to +180°. There is one curve for odd crossings and one for even ones, since the particle crosses the single gap both ways. A cursor sweeps the RF phase now, and dots mark the last 40 arrivals, older ones fading. The latest dot is ringed and labelled, and a crossing that slowed the particle has a red rim.
    - **φ at gap:** φ vs turn, from −180° to +180°.
    - **Frequency:** f_RF and f_orbit (raw, in prefixed Hz) vs turn, with f_c dashed. The scale is at least ±0.2 % of f_c, so an in-step run reads as flat lines. With relativity on, it shows f_orbit falling as 1/γ. This replaces a live f_orbit vs f_RF readout.
  - **Readouts:** the turn counter; K and v/c; the **peak K** in MeV and in units of mc²; **K_max** = q²B²R_ext²/2m, with the share of it reached; the outcome (running / extracted at R_ext / stalled); f_RF and f_orbit. With no particle, they show only f_RF and its period.
  - **Reduced motion:** while playing faster than 2 RF cycles/s (which includes the default 20 turns/s), or whenever the OS asks for reduced motion, the parts that flip every half RF cycle are hidden: the dees' tint, the gap arrows, the particle and its current half-turn, and the Gap voltage cursor. The growing spiral and the plots carry the motion, and a caption on the dees says what is hidden.
- **Reframed failure outcome:** with relativity on and f_RF matched to the rest-mass f_c, the phase slips by about π·K/mc² per gap. Accumulated over n ≈ K/qV gaps, this gives a failure energy of roughly **K_fail/mc² ≈ √(qV/mc²)**. Students measure K_fail at several dee voltages and find it rises with V: fewer turns means less accumulated slip. "A few percent of mc²" is quoted as typical of real dee voltages, not as a fixed 2%.
- **Lawrence check:** the B range, R_ext range and deuteron let students confirm their hand-calculated B ≈ 1.5 T (R_ext = 0.39 m, 8 MeV deuterons).

### Synchrotron Mode

- **Ring:** bending magnets of bending radius ρ, joined by field-free straight sections, with one RF cavity in a straight giving ΔK per turn = qV sin φ (harmonic number 1).
  - The circumference is C = 2πρ + the total straight length. The straights have no Control: their length is a fixed multiple of ρ (8 arcs, each straight 0.7ρ in the mockup).
  - B = p/qρ uses the bending radius, and the revolution frequency is v/C.
- **Controls:**
  - ρ, K_inj, ΔK per turn (via cavity V), and B_max (the magnet limit).
  - The beam pipe half-width has no Control: it is fixed at ±30 mm.
  - **Ramp B** and **Ramp f_RF** toggles. When on, B tracks p/(qρ) and f_RF tracks v/C turn by turn.
  - Both ramps are required in Newtonian kinematics too, because v grows.
- **Failures:**
  - **B frozen:** the orbit radius p/(qB) grows until the beam position x reaches the outer beam-pipe wall (+30 mm) and the beam is lost.
  - **f_RF frozen:** the bunch slides off the RF phase and stops gaining energy.
  - **B_max reached:** B can no longer keep up, so the orbit moves outward and the beam is lost or extracted at that energy.
- **Radiation:** always on.
  - Relativity off: classical Larmor loss per turn, U = q²v³/(3ε₀c³ρ).
  - Relativity on: Liénard, U = q²β³γ⁴/(3ε₀ρ).
  - The loss is subtracted from each turn's gain. Newtonian electrons lose about 10⁵ times more than protons at the same K, but never hit a ceiling. With relativity on, the γ⁴ ceiling appears for electrons.
- **Displays:**
  - **Layout (variant B, ticket 07):** the ring view with the pipe strip under it on the left; one plot area on the right with tabs **Ramps** | **Loss vs gain**.
  - **Ring view:** top-down ring of bending-magnet arcs and straights, beam circulating counterclockwise, with the beam pipe drawn as a band, the RF cavity, and the beam's orbit offset drifting outward when B is frozen. No undulators, wigglers or beam lines.
    - One automatic radial exaggeration widens both the pipe band and the offset, so the band's edge is the wall. It is labelled on the ring (e.g. "radial ×30"); there is no scale menu.
    - The magnets are filled by B/B_max and the RF cavity by cavity V, with a key.
    - The orbit offset is shown as the **beam position x**, measured from the pipe's centreline.
  - **Pipe strip,** under the ring: the pipe at true scale (−30 … +30 mm), with the beam's dot and its recent trail at x.
  - **Playback:** the play head moves through the run's real time at a steady rate, so the whole run plays in a set time (the speed slider, "Plays in … s"). The dot's speed around the ring is proportional to v (1 lap per second is c), so it speeds up as the beam gains energy and levels off near c with relativity on. On a long run one animated lap stands for many real turns; it never stands for fewer than one.
  - **Ramp plots** (the Ramps tab, stacked): B(t), f_RF(t) and K(t).
    - B(t) and f_RF(t) show the value the beam needs as a pale band, so a frozen ramp shows as a growing gap, with a "% vs needed" callout at the play head.
    - K(t) shows K_inj + n·qV (every turn on crest, no radiation) as a dotted "no losses" line. It is an upper bound, not a needed value, so it has no callout.
  - **Loss vs gain per turn against K** (the Loss vs gain tab, log-log): radiation loss per turn against RF gain per turn, with the B_max limit marked as a dashed vertical line. Their crossing is the radiation ceiling, marked with a labelled dot. Faint loss curves for the other particles are always drawn, so e⁻ vs p shows the ~10⁵ ratio.
  - **Revealable layers** (a later Activity can hide them while it asks for that quantity; no switch in the Controls column, all shown by default): the B_max line, the needed-B band and its callout, the needed-f band and its callout, the "no losses" line, and the ceiling dot.
  - **No turn scrubber:** the time Controls are the shared ones plus "Plays in".

### Quadrupole Mode

- **Controls:**
  - Quad gradient g, 0.5–100 T/m (log slider, default 5), and length ℓ, 0.05–3 m (default 0.2). Both quads share g and ℓ, so a pair always has equal |f|.
  - **Lattice:** Single | Pair, plus Quad 1 F (focus x) | D (focus y); a pair is quad 1 then the opposite type, with spacing d (a slider, 0.1–3 m, default 0.5). Default: Pair FD, quad 1 at z = 0.5 m.
    - **F | D follows the magnet** (settled at the ticket 11 grilling): switching the particle between positive and negative keeps the pole polarity, the N/S labels and the field, so the beam's focusing plane flips and quad 1's selection flips F ↔ D (FD reads DF).
  - Beam momentum p, entered as kinetic energy (log slider, 1 keV–10 GeV, default 50 MeV) with p computed from it; uses the shared particle and relativity setting (default proton, Relativity off, giving f ≈ 1.02 m and f²/d ≈ 2.08 m).
  - A readout of the focal length **f = p/(q·g·ℓ)**.
  - **Cloud** (the shared time Controls plus stepping and a cursor):
    - Play / Pause / Reset, speed and Run to end carry the cloud along z, slowing inside each quad so the force arrows can be read. The time base ignores the real speed: at 1× the cloud crosses the whole side view in about 5 s, the same for every particle and energy; the speed slider runs from 0.25× to 4×, and Run to end jumps to the end of the view.
    - **Back / Step** beside Play jump the cloud to the previous / next stop from wherever it is. The stops are listed: Entrance, Quad 1, Quad 2, x focus, **Strong focus (f²/d)**, y focus (a single quad: Entrance, Quad 1, its focus, Exit), the strong-focus stop picked out in green. A focus past the end of the view has no stop.
    - The cloud is seeded, with rms 4 mm and 0.25 mrad in x and y; the angle spread gives each focus a finite waist, so sizes at f²/d are "about" d/f.
    - A **z (cursor)** slider, or drag the cursor along the side view. Stepping, the slider and dragging all pause Play.
- **Overall focal point** (settled at review, ticket 10): **f²/d past quad 2**, the strong-focusing point. With an equal-|f| pair the x and y foci land at f²/d − f and f²/d + f, but the exit angle is the same in both planes, so at f²/d the beam is round and about d/f of its entrance size: the smallest it gets in both planes at once. The x and y foci are shown too.
  - **d ≥ f** (ticket 11 grilling): allowed, and flagged. The x ray then crosses the axis before quad 2 and leaves it diverging, so there is no x focus past Q2 and the beam at f²/d is larger than at the entrance. The strip reads "d ≥ f: no x focus past Q2, so the pair doesn't focus both planes"; the Strong-focus stop, its ✓ and the green ring are dropped, and f_total = f²/d is still shown.
  - **A single quad** has no overall focal length or focal point (null, shown as "focuses one plane only"); only its one-plane focus at f is shown.
- **Displays** (variant D, ticket 10): the side view across the top; under it, two cross-sections side by side (**Entrance**, held for comparison, and **Cursor**); a focal-check strip under both.
  - **Cross-section (x–y):**
    - the four pole tips, field lines and force arrows on the particles;
    - a **Gaussian cloud** of non-interacting beam particles that squashes into an ellipse (focused in one plane, defocused in the other) as it passes a quad.
    - The Entrance panel always shows z = 0; the Cursor panel follows the cloud and is titled with the stop's name when the cloud is on one.
  - **Side view along z:** thin-lens x and y beam envelopes (2σ) through the lattice, the pole pieces, the beam pipe, the x and y foci, and the cursor.
    - Its span is 1.2× the farthest focus past quad 2, at least 1.5 m and at most 12 m. A focus past the view gets an arrow at the right edge with its distance (e.g. "y focus → 65 m"); the strip still gives its value and ✓.
    - With one quad, x converges while y diverges (or the reverse).
    - With a pair, both converge. The overall focal point (f²/d) is marked with a green ring and a bracket from Q2 labelled with f²/d and the mean of the foci, checked against **1/f_total = d/f²** (equal and opposite f), tying back to the optics bench.
  - **Focal-check strip:** the x and y foci past Q2, their mean, f_total = f²/d with a ✓, and σx, σy at f²/d against the entrance size (round, about d/f of it). With one quad it says which plane focuses at f and that a pair focuses both.

## User Stories

### Instructor

1. As the instructor, I want one Tool with Linac, Cyclotron, Synchrotron and Quadrupole Modes, so that the whole accelerators lab runs from one page and one future Activity.
2. As the instructor, I want a throwaway UI mockup of each Mode before it is built, so that I can fix the layout and interaction before any engine work is spent on it.
3. As the instructor, I want every Mode to start in Newtonian kinematics, so that the lab stays focused on E&M acceleration.
4. As the instructor, I want a relativity toggle in every Mode, so that a later course can use the same Tool after relativity.
5. As the instructor, I want speeds above c flagged but not prevented, so that students see where the Newtonian model breaks without the simulation hiding it.
6. As the instructor, I want the particles e⁻, p, d and α, so that the Tool covers the pre-lab particles, the bench electrons and Lawrence's deuterons.
7. As the instructor, I want Run to end, so that realistic machines with hundreds or millions of turns finish at once.
8. As the instructor, I want the linac built from a design V₀ and f₀ and then detuned with separate sliders, so that students can predict and then see loss of phase.
9. As the instructor, I want a K_inj Control on the linac, so that students see why an electrostatic first stage is needed.
10. As the instructor, I want the cyclotron's f_RF as a slider with a Match f_c button, so that students can find resonance and also try, and fail, to rescue a relativistic beam by retuning.
11. As the instructor, I want a Track f_RF option on the cyclotron, so that a later course can show the synchrocyclotron fix.
12. As the instructor, I want the cyclotron's peak K shown in units of mc², so that students can measure K_fail against the dee voltage.
13. As the instructor, I want Ramp B and Ramp f_RF toggles on the synchrotron, so that students predict and see the two different failures.
14. As the instructor, I want classical Larmor loss shown even without relativity, so that students meet radiation as part of classical E&M.
15. As the instructor, I want a quadrupole Mode that uses magnet units (g, ℓ, p) and shows f, so that the optics-bench rule 1/f = d/f² carries over to real magnets.
16. As the instructor, I want the Tool listed under PHY 2300 with a Standalone page, so that I can demo it in lecture and students can find it.
17. As the instructor, I want the State to publish the key values (K, φ, L_n, K_fail, B, f, U, f_total), so that a later Activity can grade against them.

### Student: shared

18. As a student, I want to pick the particle, so that I can compare electrons, protons, deuterons and alphas in the same machine.
19. As a student, I want energies shown in eV and as K/mc², so that I can relate them to the pre-lab and to the relativity threshold.
20. As a student, I want v/c readouts that turn red past c, so that I notice when the Newtonian answer is impossible.
21. As a student, I want Play, Pause, a speed slider and Run to end, so that I can watch the first steps slowly and still get the result.

### Student: Linac

22. As a student, I want to press Build and see the tubes laid out by L_n = v_n/2f, so that I see the tubes grow as the particle speeds up.
23. As a student, I want a tube table of L_n, v_n/c and K_n with the total length, so that I can check my hand design.
24. As a student, I want to change the running V or f after building and predict the outcome, so that I learn the tubes only fit one speed profile.
25. As a student, I want the gaps coloured by polarity as they flip, so that I see the particle arrive at a gap with the wrong sign when phase is lost.
26. As a student, I want K vs gap and φ vs gap plots, so that I see the phase walk off and the energy turn over.
27. As a student, I want to lower K_inj toward zero and watch L₁ shrink, so that I understand why a first electrostatic stage is needed.
28. As a student, I want a readout of total K/q beside V₀, so that I see what single potential difference would have been needed.
29. As a student, I want to build an electron linac with relativity on and see the tubes become equal, so that I see why electron linacs use equal tubes.

### Student: Cyclotron

30. As a student, I want to watch the particle spiral outward through the dees, so that I connect the growing radius to growing energy at fixed B.
31. As a student, I want f_orbit shown beside f_RF, so that I see that the orbit frequency doesn't change with radius in the Newtonian case.
32. As a student, I want a Match f_c button, so that I can set resonance for any particle and B.
33. As a student, I want the predicted K_max = q²B²R²/2m beside the K reached, so that I can confirm the relation.
34. As a student, I want a turn counter, so that I can relate the number of turns to the dee voltage.
35. As a student, I want to turn on relativity and see φ walk off and K peak, so that I see the cyclotron fail.
36. As a student, I want the peak K in units of mc², so that I can record K_fail at several dee voltages and see it rise with V.
37. As a student, I want to set a deuteron, R_ext = 0.39 m and my calculated B, so that I can check my Lawrence calculation.
38. As a student, I want to set the e/m tube's B and the electron, so that I can see the f_c I calculated for the bench.

### Student: Synchrotron

39. As a student, I want to see the beam stay on the design orbit with both ramps on, so that I see that B and f_RF together hold the radius fixed.
40. As a student, I want to freeze the B ramp and see the orbit hit the outer wall, so that I see why B must rise with p.
41. As a student, I want to freeze the f_RF ramp and see the beam slip out of phase, so that I see why f must rise with v.
42. As a student, I want B(t), f(t) and K(t) plotted against what the beam needs, so that I see that the two ramps have different shapes.
43. As a student, I want loss per turn against gain per turn, so that I see where radiation limits a ring.
44. As a student, I want to compare electrons and protons at the same K, so that I see why electron rings are limited by radiation and proton rings by magnet strength.
45. As a student, I want a B_max Control, so that I see the magnet limit on a proton ring.
46. As a student, I want to set the ring's ρ and ΔK per turn to LHC-like values and Run to end, so that I can check my turn-count estimate.

### Student: Quadrupole

47. As a student, I want to see the force arrows on a Gaussian cloud in one quad, so that I see it focus in one plane and defocus in the other.
48. As a student, I want to pass the cloud through a second, opposite quad, so that I see the beam focused in both planes overall.
49. As a student, I want x and y envelopes along z through one or two quads, so that I can compare with the optics bench.
50. As a student, I want the overall focal point marked beside 1/f = d/f², so that I can check the formula.
51. As a student, I want to raise the beam momentum and see f grow, so that I see why stiffer beams need stronger quads.

## Implementation Decisions

### Mockups first, one per Mode

- **What a mockup is:** each Mode's first ticket is a throwaway, clickable prototype in the style of the muon decay and Activity editor mockups.
  - Rough physics is fine (placeholder curves).
  - It uses the v1 theme so it looks like the site.
  - It is not linked from any listing.
  - It may offer two or three layout variants via `?variant=`.
- **Review:** the instructor reviews each mockup. The verdict is recorded under `## Answer` in the ticket and written back into this spec.
- **Branching:** the prototype moves to a throwaway `prototype/accelerators-<mode>` branch and is never merged.
- **Order:** a Mode's build tickets are blocked by its mockup. The mockups don't block each other or the Tool shell.

### The accelerator engine

A pure module (or a small family of pure modules behind one interface) with no DOM. It is the Tool's only source of physics, and every Display is drawn from its output.

- **Kinematics** (particle, relativity flag): K ↔ v ↔ p ↔ γ, and the v > c flag in Newtonian mode.
- **Particles:** e⁻, p, d, α with CODATA charges and masses (in MeV/c²).
- **Linac:**
  - `build(particle, V₀, f₀, N, K_inj, relativistic)` → tube lengths L_n, design v_n and K_n, and the total length.
  - `run(built linac, V, f)` → for each gap, the arrival time, phase φ_n (−180° to +180°), ΔK_n and K_n, plus the end state: through the last gap, or stopped at the gap where K ≤ 0.
  - The particle drifts at constant speed inside each tube, and its arrival time at each gap sets the phase.
- **Cyclotron:** `run(particle, B, R_ext, V, f_RF mode/value, relativistic)` → for each gap crossing, the phase, K, r, the orbit centre and f_orbit; the turn count; extracted-at-R_ext or stalled (K below half its peak); and the peak K.
  - The motion is a semicircle at the actual γ between thin gaps.
  - Track f_RF sets f_RF equal to the current f_orbit.
- **Synchrotron:** `run(particle, ρ, K_inj, cavity V, ramp B on/off, ramp f on/off, B_max, relativistic)` → for each turn (or a sample of turns when there are very many), the K, B, f_RF, required B and f, orbit radius, phase and radiation loss U; and the outcome (reached target, hit wall, lost phase, or reached the radiation ceiling or B_max).
  - Larmor or Liénard is chosen by the relativity flag.
  - With 10⁶ or more turns, the turn loop is replaced by a coarse step (many turns per step) that agrees with the turn-by-turn result where they overlap.
- **Quadrupole:**
  - Focal length f = p/(q g ℓ).
  - Thin-lens 2×2 transfer matrices in x and y (F focuses x and defocuses y; D the reverse) and drifts.
  - The envelope along z for a lattice.
  - The overall focal point of a pair.
  - The field B = g(y, x) and the force on a particle at (x, y) for the cross-section's arrows.
  - A seeded Gaussian cloud and its transformation through each element.

### Tool and Modes

- **Tool contract:** framework v1, with Modes `linac`, `cyclotron`, `synchrotron` and `quadrupole`. Each Mode can be mounted several times on one page (ADR 0002), and each Part keeps its own State.
- **Panel layout:** `side`.
- **Controls with ids:**
  - **Shared, with the same ids in every Mode:** particle, relativity and the time Controls.
  - **Per Mode:** the Controls listed under each Mode above, including each Mode's revealable layers (Synchrotron: see its Displays), which have ids but no switch in the Controls column.
- **Displays:** one id per Display listed above. They never scroll, drawn text is at least 13 px, and the Tool passes display-fit.
- **Colours:** from the framework plot theme, with each quantity in one colour across all Displays (K, φ, B and f_RF especially).
- **Animation and engine:** the animation only replays the engine's precomputed run, or extends it step by step. Run to end and the animation always agree.

### State

- **Every Control value.**
- **Shared derived values:** K, K/mc², v/c, γ and the v > c flag.
- **Linac:** built (yes/no), each L_n and the total length, K at each gap and the final K, φ at each gap (−180° to +180°), total K/q, and the gap the run stopped at if K reached 0.
- **Cyclotron:** f_c (rest), f_RF and its detuning, f_orbit, turns, the outcome (extracted / stalled), K_peak and K_peak/mc², and the predicted K_max (at R_ext).
- **Synchrotron:** B, f_RF, the required B and f, turns, the outcome, the loss per turn U and the gain per turn.
- **Quadrupole:** f for each quad, the lattice (as the control shows it, so beam-relative) and quad 1 polarity (the sign of g, for the magnet), the overall focal length f_total = f²/d and focal point (f²/d past quad 2; null for a single quad), and the x and y foci (true values even past the view; null for a plane with no focus).

These leave room for a later Activity's Conditions and State-expression keys (ADR 0005).

### Site

- **Pages:** a Standalone page at the Tool's folder, with one tab per Mode.
- **Listings:** add the Tool under PHY 2300 in the root index and the README, after Muon Time Dilation.

## Testing Decisions

Good tests check behaviour through a public seam, not internals. There are two seams, the same as the Diodes and Muons Tools'. The mockups are reviewed by eye and get no tests.

1. **The accelerator engine, with node:test** (prior art: the Diodes, Muons and Phasors engine unit tests).
   - **Kinematics:** round trips K ↔ v ↔ p in both modes. Newtonian v > c is flagged at K > ½mc². Relativistic v < c always.
   - **Linac build:**
     - L_n = v_n/2f₀ for each tube, with L₁ → 0 as K_inj → 0.
     - Newtonian proton L_n grows as √n at K_inj ≪ nqV₀.
     - Relativistic electron L_n approaches c/2f₀.
   - **Linac run:**
     - At the design V and f, every φ_n = 90° and K_n = K_inj + n·qV₀.
     - A detuned f makes φ drift steadily, and K turns over.
     - A V above V₀ (with relativity off) also makes the phase drift.
     - A run decelerated to K ≤ 0 stops at that gap.
     - φ_n is reported in −180°…+180°.
   - **Cyclotron:**
     - f_orbit = qB/2πm, independent of r and K, with relativity off.
     - At Match f_c with relativity off, φ stays on crest and extraction happens at K = q²B²R_ext²/2m.
     - A run that does not extract is stalled once K falls below half its peak.
     - With relativity on, K_peak/mc² grows with V roughly as √V, within a stated band of √(qV/mc²).
     - Track f_RF removes the slip.
     - A deuteron at R_ext = 0.39 m and B ≈ 1.5 T extracts near 8 MeV.
   - **Synchrotron:**
     - With both ramps on, the orbit radius stays at ρ, and B = p/qρ and f = v/C every turn.
     - With B frozen, the radius grows and the outcome is "hit wall" once x reaches +30 mm.
     - With f frozen, the phase slips and the outcome is "lost phase".
     - Larmor U = q²v³/(3ε₀c³ρ). The electron/proton loss ratio at equal K matches (m_p/m_e)^{3/2}.
     - Liénard reduces to Larmor at β ≪ 1, and an electron ring stalls where U equals the gain.
     - The coarse-step and turn-by-turn results agree.
   - **Quadrupole:**
     - f = p/(qgℓ).
     - F focuses x and defocuses y, and D the reverse.
     - An FD or DF pair with equal |f| has 1/f_total = d/f² (thin lens) in both planes.
     - The x and y foci land at f²/d ∓ f past quad 2, and at f²/d the rms sizes are equal and about d/f of the entrance size.
     - The cloud's second moments transform by the matrices.
     - Switching a positive particle for a negative one keeps the sign of g and swaps the focusing plane.
     - With d ≥ f there is no x focus past quad 2, and a single quad has no overall focal length.
2. **Playwright Standalone specs** (prior art: the Diodes, Muons and Phasors standalone specs). These check wiring only, not physics values:
   - **Page:** the page loads four Mode tabs, and the particle and relativity toggles exist in each.
   - **Linac:** Build fills the tube table, Run to end fills the plots, and detuning f changes φ in State.
   - **Cyclotron:** Match f_c sets the f_RF slider, Run to end gives an outcome, and the relativity toggle changes K_peak.
   - **Synchrotron:** turning off a ramp changes the outcome.
   - **Quadrupole:** switching single to pair changes the overall focal readout, raising K raises f, and switching p to e⁻ flips the Quad 1 F | D selection.
   - **v > c badge:** appears for a Newtonian electron run that passes c.
   - **Display fit:** add the Tool to the display-fit spec's list.
   - **E2e budget:** no e2e for physics values, animation timing or drawing details. Those belong to the engine, or to the eye during the mockups.

## Out of Scope

- **Any Activity** (Parts, Tasks, Conditions, Questions, Report). It will be designed after the Tool settles. The State is designed to support it.
- **Pre-lab, bench work and paper work:** the pre-lab, the e/m bench, the optics bench, the synthesis table and the real-machine data. They stay on the worksheet. There are no named Fermilab, Lawrence, APS or LHC Setups.
- **Accelerator types not modelled:** RFQs, electrostatic (Van de Graaff or Cockcroft–Walton) stages beyond the K_inj stand-in, betatrons and FFAGs.
- **Beam physics not modelled:** synchronous-phase and phase-stability physics, bunches longer than one particle (except the quad cloud), space charge, and longitudinal dynamics in the synchrotron beyond a single particle's phase.
- **Magnet details:** magnet fringe fields, weak focusing in the cyclotron, and thick-lens quads. Full FODO lattices beyond a pair are also out.
- **Electron radiation in the cyclotron and linac.**
- **No changes to** the framework or other Tools.

## Further Notes

- **Origin:** this spec came from a grilling session with the instructor. The key choices settled there:
  - one Tool with four Modes;
  - Activity deferred, with non-sim work on paper;
  - linac Build, then detune, with sinusoidal gap kicks;
  - a cyclotron f_RF slider with Match f_c, plus Track f_RF;
  - the 2% outcome reframed as K_fail ∝ √V;
  - synchrotron ramp toggles;
  - radiation shown classically (Larmor) without relativity;
  - quads in magnet units;
  - relativity in every Mode, off by default;
  - v > c allowed but flagged;
  - Play / speed / Run to end.
- **Mockup scope (requested with the spec):** each Mode gets a UI mockup as its first stage. The mockup should settle Display arrangement in the `side` layout, how the time Controls look, and the Mode's particular open questions:
  - **Linac:** the compressed scale for long machines; table placement. Settled at review (ticket 02): variant A, the whole machine to scale with zoom.
  - **Cyclotron:** how dense the spiral can get before it needs zoom or decimation. Settled at review (ticket 04): variant A, a decimated spiral.
  - **Synchrotron:** how exaggerated the orbit offset and pipe are; turn sampling for very long runs. Settled at review (ticket 07): variant B with A's automatic labelled exaggeration on the ring and a true-scale pipe strip; the pipe fixed at ±30 mm; time-compressed playback with the dot's speed proportional to v (see Playback).
  - **Quadrupole:** cross-section beside or above the side view; stepping vs animating the cloud. Settled at review (ticket 10): variant D, B's stacked layout and animation with Back / Step through six stops including the strong focus at f²/d, entrance and cursor cross-sections side by side, and a cursor slider / drag.
- **Physics notes for the worksheet** (not built into the Tool):
  - Lawrence's 37-inch: p = √(2mK) ≈ 173 MeV/c for 8 MeV deuterons, so B = p/(0.3R) ≈ 1.5 T at R = 0.39 m.
  - LHC ramp: about 11.2 kHz × about 20 min ≈ 10⁷ turns at about 0.5 MeV per turn.
  - Verify the Fermilab linac figures (201.25 MHz, 750 keV injection, 116 MeV drift-tube linac) before they go on the worksheet.
- **Defaults taken without explicit confirmation:**
  - The synchrotron has a K_inj Control.
  - The quad cloud is non-interacting, with thin lenses.
  - The listing goes after Muon Time Dilation.
  - The B range reaches mT so the e/m tube's f_c can be shown.
  - The synchrotron uses harmonic number 1.
- **Implementation order:** Tool shell and shared kinematics → for each Mode: mockup → engine → Mode build → (Cyclotron) relativity and Track f_RF; (Synchrotron) radiation and B_max → listings and e2e. The four mockups can run in parallel with the shell.
