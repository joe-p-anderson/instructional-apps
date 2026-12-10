# 04: UI mockup of the Cyclotron Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Cyclotron Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** how dense the spiral can get before it needs zoom or decimation (hundreds of turns); where the K and φ vs turn plots, the f_orbit vs f_RF readout, the turn counter and the K_max readout sit; and how the f_RF slider, Match f_c and Track f_RF read together.

**Decisions needed from the instructor:**

- **Variant:** A (decimated spiral, plots right), B (true-scale spiral with magnifier, readout strip on top) or C (zoom and fade, plots underneath, f/f_c plot).
- **f_RF slider:** it spans 0.5–1.5 f_c and re-centres on f_c. Its steps are too coarse to reach resonance by hand, so students need Match f_c or typing. Keep that, narrow the range, or use finer steps?
- **Stall rule:** the mockup calls a run stalled once K falls below half its peak. Keep that, or end the run at the peak itself?

**Blocked by:** None (can start immediately)

**Status:** ready-for-human

- [x] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [x] Every Display listed for the Cyclotron Mode in the spec appears, with stand-in data that moves when the Controls change
- [x] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [x] The mockup is marked as a prototype and is not linked from any listing
- [ ] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [ ] After approval, the prototype moves to the throwaway branch `prototype/accelerators-cyclotron` and is deleted from `accelerators`

## Comments

**Mockup built, awaiting the instructor's review.** File `tools/accelerators/cyclotron.prototype.html` on branch `prototype/accelerators-cyclotron` (self-contained apart from the v1 theme CSS; not linked from any listing; marked PROTOTYPE in the header). Open it with `node scripts/static-server.js 4173`, then `http://localhost:4173/tools/accelerators/cyclotron.prototype.html?variant=A` (or `B`, `C`); the ◀ ▶ buttons in the header or ← → switch variants.

All variants share the `side` Controls column: particle picker (e⁻ p d α), Relativity (off by default), B (1 mT–2 T), R, dee voltage V, the f_RF group, and the time Controls (Play / Pause, Reset, Run to end, speed in turns/s). The physics is a rough gap-crossing map (ΔK = qV sin φ per gap, a half turn at qB/2πγm between gaps), good enough that the defaults (proton, 1 T, 50 cm, 20 kV, matched) extract at 12 MeV after ~300 turns, relativity on stalls near 3.5 MeV with φ walking off, Track f_RF rescues it, a Newtonian electron raises the v > c badge, and the Lawrence deuteron (1.5 T, 39 cm) reaches 8.2 MeV.

- **A: Dees left, plots right · decimated spiral.** Dees full height on the left; K vs turn and φ vs turn stacked on the right with a readout card (turn, K, v/c, peak K, K_max = q²B²R²/2m with % reached, outcome, f_RF and f_orbit with a ±2 % deviation bar). Spiral: every k-th turn drawn so lines stay ≥ 3 px apart, last 3 turns in full (caption says "every 7th turn drawn"). f_RF: Match f_c sits beside the slider; Track f_RF is a checkbox that greys the slider, which then follows the live f_RF.
- **B: Readout strip on top · magnifier.** All readouts in one strip above the Displays; dees left; K and φ share one turn axis on the right. Spiral at true scale (hundreds of turns become a solid disc) with a round magnifier (×N chosen so turns are ~10 px apart) following the particle. f_RF: a "Set by slider / Track f_orbit" choice above the slider, with Match f_c and the f_c value under it. Time Controls at the top of the column.
- **C: Plots underneath · zoom and fade.** Dees left; an f/f_c vs turn plot (f_RF and f_orbit) and a narrow readout column top right; K and φ side by side underneath. Turn counter and K_max vs K reached are drawn on the dees. Spiral: last 8 turns dark, older faded, with Fit / ×4 / ×16 / ×64 zoom that follows the particle. f_RF: the slider track carries an f_c tick; Track f_RF moves the thumb live.

Open points for the review: the f_RF slider spans 0.5–1.5 f_c and re-centres on f_c when the particle or B changes (its 0.05 % steps are too coarse to hit resonance by hand over hundreds of turns, so Match f_c or typing is needed); the run stops as stalled once K falls below half its peak.

