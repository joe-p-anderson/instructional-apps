# 04: UI mockup of the Cyclotron Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Cyclotron Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** how dense the spiral can get before it needs zoom or decimation (hundreds of turns); where the K and φ vs turn plots, the f_orbit vs f_RF readout, the turn counter and the K_max readout sit; and how the f_RF slider, Match f_c and Track f_RF read together.

**Decisions needed from the instructor:**

- **Variant:** A (decimated spiral, plots right), B (true-scale spiral with magnifier, readout strip on top) or C (zoom and fade, plots underneath, f/f_c plot).
- **f_RF slider:** it spans 0.5–1.5 f_c and re-centres on f_c. Its steps are too coarse to reach resonance by hand, so students need Match f_c or typing. Keep that, narrow the range, or use finer steps?
- **Stall rule:** the mockup calls a run stalled once K falls below half its peak. Keep that, or end the run at the peak itself?

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [x] Every Display listed for the Cyclotron Mode in the spec appears, with stand-in data that moves when the Controls change
- [x] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [x] The mockup is marked as a prototype and is not linked from any listing
- [x] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [x] After approval, the prototype moves to the throwaway branch `prototype/accelerators-cyclotron` and is deleted from `accelerators`

## Answer

**Approved (2026-12-11)** after the second look, with the decisions below. They are written back into the spec (Cyclotron Mode, the engine, State and tests). One change was made while writing them back: the instructor chose to make the radius Control the **extraction radius R_ext**, with the dees drawn at R_ext/0.8, so that Lawrence's R = 0.39 m (his orbit radius at extraction) goes straight in. The mockup still sets R with R_ext = 0.8 R.

**First review (2026-12-11): not yet approved.** The instructor settled the points below and the mockup was revised to show them, for a second look before approval.

- **Variant A**: dees on the left, the spiral decimated, plots on the right. B and C are dropped.
- **Inject particles**, as in the Linac. Off: no particle, the RF runs on its own and Play loops for ever. The dees swap polarity and E in the gap reverses.
- **Extraction radius R_ext = 0.8 R**, drawn as a dashed circle inside the dees. K_max = q²B²R_ext²/2m.
- **Injection point:** moved along the gap so the spiral's outer turns are centred on the extraction circle. Without this, a high V (few, widely spaced turns) leaves the spiral visibly off-centre.
- **Gap voltage tab**, as in the Linac: V_gap vs RF phase over one period, sharing the φ cell and shown first. It has a curve for odd crossings and one for even crossings (the particle crosses the single gap both ways), a sweeping cursor, and a dot for each arrival.
- **"All on crest" line on the K plot:** K after n crossings at the full qV, up to K_max. Even slight dephasing then shows as lost energy.
- **Frequency as a plot, not a readout:** f_RF and f_orbit (raw, in MHz) vs turn, with f_c dashed, in a third tab of the φ cell. The point is to show f_orbit falling as 1/γ for a relativistic particle. The ±2 % deviation bar and the Δ readout are gone.
- **Reduce motion:** while it plays fast, the parts that flip every half RF cycle are hidden. These are the dees' polarity shading, the gap arrows, the particle and its current half-turn, and the Gap voltage cursor. Pausing or slowing down shows them again.
- **Changing any parameter resets time** to injection, and with it the plots' turn axis. Speed is not a parameter.

Settled in a follow-up grilling (2026-12-11):

- **f_RF slider sets the detuning** Δf/f_c, from −2 % to +2 % of f_c in 0.01 % steps, centred on f_c. A wide sweep is rarely useful, because a few % off stalls within the first turns. The detuning is the stored setting, so changing B or the particle keeps it. The slider reads as the raw f_RF (e.g. 15.2757 MHz), with the detuning under it (+0.20 % from f_c). Typing takes either a frequency (15.2 or 15.2 MHz) or a detuning (+0.2 %). Values are clamped to ±2 %, and typed values can be finer than the step. Match f_c stays beside it. The tolerance for reaching the peak is about 1/(4N) for N turns, so no slider step is fine enough at low V: Match f_c or typing is expected there.
- **Track f_RF on disables the slider.** It keeps the student's setting and returns to it when Track is turned off. The followed frequency shows on the Frequency plot and in the readouts, not on the slider.
- **Stall rule kept:** a run that is not extracted ends as stalled once K falls below half its peak.
- **Fast cutoff kept:** above 2 RF cycles/s the shading, the gap arrows and the particle are hidden. That includes the default 20 turns/s, where the growing spiral and the plots carry the motion.


## Comments

**Mockup built, awaiting the instructor's review.** File `tools/accelerators/cyclotron.prototype.html` on branch `prototype/accelerators-cyclotron` (self-contained apart from the v1 theme CSS; not linked from any listing; marked PROTOTYPE in the header). Open it with `node scripts/static-server.js 4173`, then `http://localhost:4173/tools/accelerators/cyclotron.prototype.html?variant=A` (or `B`, `C`); the ◀ ▶ buttons in the header or ← → switch variants.

All variants share the `side` Controls column: particle picker (e⁻ p d α), Relativity (off by default), B (1 mT–2 T), R, dee voltage V, the f_RF group, and the time Controls (Play / Pause, Reset, Run to end, speed in turns/s). The physics is a rough gap-crossing map (ΔK = qV sin φ per gap, a half turn at qB/2πγm between gaps), good enough that the defaults (proton, 1 T, 50 cm, 20 kV, matched) extract at 12 MeV after ~300 turns, relativity on stalls near 3.5 MeV with φ walking off, Track f_RF rescues it, a Newtonian electron raises the v > c badge, and the Lawrence deuteron (1.5 T, 39 cm) reaches 8.2 MeV.

- **A: Dees left, plots right · decimated spiral.** Dees full height on the left; K vs turn and φ vs turn stacked on the right with a readout card (turn, K, v/c, peak K, K_max = q²B²R²/2m with % reached, outcome, f_RF and f_orbit with a ±2 % deviation bar). Spiral: every k-th turn drawn so lines stay ≥ 3 px apart, last 3 turns in full (caption says "every 7th turn drawn"). f_RF: Match f_c sits beside the slider; Track f_RF is a checkbox that greys the slider, which then follows the live f_RF.
- **B: Readout strip on top · magnifier.** All readouts in one strip above the Displays; dees left; K and φ share one turn axis on the right. Spiral at true scale (hundreds of turns become a solid disc) with a round magnifier (×N chosen so turns are ~10 px apart) following the particle. f_RF: a "Set by slider / Track f_orbit" choice above the slider, with Match f_c and the f_c value under it. Time Controls at the top of the column.
- **C: Plots underneath · zoom and fade.** Dees left; an f/f_c vs turn plot (f_RF and f_orbit) and a narrow readout column top right; K and φ side by side underneath. Turn counter and K_max vs K reached are drawn on the dees. Spiral: last 8 turns dark, older faded, with Fit / ×4 / ×16 / ×64 zoom that follows the particle. f_RF: the slider track carries an f_c tick; Track f_RF moves the thumb live.

Open points for the review: the f_RF slider spans 0.5–1.5 f_c and re-centres on f_c when the particle or B changes (its 0.05 % steps are too coarse to hit resonance by hand over hundreds of turns, so Match f_c or typing is needed); the run stops as stalled once K falls below half its peak.


**Mockup revised after the first review (2026-12-11)**, same file, for the second look. It is now variant A only, and opens without `?variant=`. Changes:
- **Inject particles** toggle at the top of the Time Controls, on by default.
  - Off: Run to end is disabled, Reset goes back to phase 0, and Speed reads in RF cycles/s (Speed / 20). The plots keep their axes but stay empty. The readouts show f_RF and its period.
  - The dees are tinted + / − with the Linac's tube colours. With no particle, black arrows show E across the gap. With one, the arrows show the force on it: green speeds it up across the gap, red slows it.
- **R_ext = 0.8 R** (dashed circle), with K_max, its readout and the outcome ("extracted at R_ext") to match. A ◆ marks the injection point on the gap. At 200 kV it sits 4.9 cm above the centre.
- **φ cell tabs: Gap voltage | φ at gap | Frequency.**
  - Gap voltage shows dots for the last 40 crossings only, older ones fading, since a run can make thousands of crossings. The latest is ringed and labelled, and a crossing that slowed the particle has a red rim.
  - Frequency's scale is at least ±0.2 % of f_c, so an in-step run reads as flat lines.
- **K plot:** dashed "all on crest" line, with "now … · on crest …" above the plot.
- **Fast play:** "fast" means more than 2 RF cycles/s, so the default 20 turns/s counts as fast. A caption on the dees says what is hidden. With the OS set to reduce motion, everything listed is hidden whenever it plays.
- **Fixed:** the spiral's decimation measured the gap between turns at the peak, which is about zero when a run stalls, so it drew "every 1126th turn" out of 209. It now uses the mean gap between turns.

Checked in the browser at 1400×850, with the particle on and off: matched, detuned 0.2 % (stalls at 3.2 MeV), 200 kV, relativistic with a fixed and a tracking f_RF (f_orbit falls from 15.245 to 15.12 MHz), and playing vs paused. There are no console errors.

**f_RF slider revised after the follow-up grilling (2026-12-11).** The slider is now the ±2 % detuning described under `## Answer`. It has 400 steps, reads as raw f_RF with the detuning on a line under it, parses typed frequencies and percentages, and is disabled while Track is on. Checked in the browser at 1366×768, with no console errors and no scrolling:
- Matched: extracted at 7.68 MeV.
- +0.20 % (slider): stalled at 3.19 MeV.
- +0.03 % (typed): extracted.
- 15.2 MHz (typed): −0.2964 %.
- 16 (typed): clamped to +2 %.
- Track on and then off: the slider is disabled, and the setting is kept.

**Approved and archived (2026-12-11).** The spec carries the decisions. The prototype stays on the throwaway branch `prototype/accelerators-cyclotron` (at commit 52745f3), and is deleted from `accelerators`.
