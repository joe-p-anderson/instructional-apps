# 02: Mockup: STM Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the STM Mode looks and feels, and whether it fits the time. It follows the spec's wireframe "Mockup 2: STM": an energy diagram linked to a microscope, a bias, named metals and an unknown, and a feedback loop. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The energy diagram and the microscope show the same gap, and both follow the bias, the metal and the tip.
- [x] With feedback off the student moves the tip. With feedback on the loop holds the target current, and at V = 0 it drives the tip into the sample, with a way to recover.
- [x] Record adds a settled Tip reading, and the readings copy as CSV.
- [x] A scan crosses a single-atom step with feedback on or off, and one graph shows tip height and current together.
- [x] The unknown's work function can't be read off the page. Matching its slope to a named metal's is accepted.
- [x] Every variant in the spec's open-points table can be switched on the page.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/tunnelling-stm`, not merged into the Tool.
- [x] ~~Someone who hasn't seen the page is timed on Part 2.~~ Moved to [ticket 08](08-activity-part-2.md); it doesn't block the build.
- [x] The instructor approves the revised page (commit `f640242`), and the verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode and tickets 05, 06 and 08 are updated to match.

## Answer

**Approved by the instructor, 2026-12-16:** branch `prototype/tunnelling-stm`, commit `f640242`, file `tools/tunnelling/prototype-stm.html`. `&note=1` lists what is new.

| Point | Choice |
|---|---|
| Scan graph | Two tracks, tip height above current. The current is on a log scale, so both terraces can be read |
| Scans kept | The latest with feedback on and the latest with it off, together |
| ψ shading | Tails and overlap, with a note that the purple is strengthened and the current falls much faster |
| Atoms | One picture for every metal and the unknown, not to scale. Changing the step but not the bonds "looks bad" |
| Unknown's barrier | Generic height and gap, φ = ?, with a dashed top |
| Naming the metal without the graph | Accepted. One 0.1 nm move on each metal picks the right one 97 to 99% of the time (simulated) |
| Dip at the step | Stays. The page doesn't explain it; a multiple-choice Question in the scan Task asks about it |
| e^(−κd) and e^(−2κd) | Covered in lecture. Nothing is added to either Mode or to Part 1 |
| Bias window | Drawn to scale. The explore Task opens at 0.5 V, where it is easy to see; measuring stays at 0.1 V |
| Timing | 21 minutes is a soft target: students use their own laptops and can finish after lab |

**Fixed on the way:** after a feedback-off scan, turning feedback on and scanning again started the tip inside the upper terrace and crashed it. Checked for all four metals and the unknown at 10 pA, 1 nA and 10 nA. The build needs the same care.

**Accepted as shown:** on the log scale the dip is a small notch when both scans are shown, and clearer with only the feedback-on scan.

## Prototype, second version

Branch `prototype/tunnelling-stm`, commit `a0ae0ad`, file `tools/tunnelling/prototype-stm.html`. `&view=scan` opens Scan, `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge.

| Open point | Variants (* = shown first) |
|---|---|
| Wave | `wave=A`* one wave, `B` two tails (Bardeen) |
| Scan graph | `graph=A`* one plot with two axes, `B` two tracks |
| Scans kept | `keep=A`* feedback on and off, `B` latest only |

Unknown: `sample=27` Pt, `41` Ca, `58` Mg, `93` W. For the timing trial, use `?bar=0&sample=NN` and don't show the person this list. Reloading loses the readings.

**Simulated, 400 runs a metal:** six settled readings from 10 pA to 10 nA give φ within 0.35 eV at least 99% of the time, with a worst error of about 0.4 eV. The loop settles in under a second.

### Revised after the instructor's first look

Commit `e496f9b`. **Decided:** feedback is good as it is; two tails, not one wave; the atoms are the larger picture; ψ is shaded over the atoms again. The table's `wave` switch is gone. Added: `shade=A`* tails and overlap, `B` tails only, `C` none. Fixed: the scan graph's tip height could leave its axis, and Record gave no reason when it was disabled. The waves sit at the source's highest filled level, with a key for the yellow bias window and no energy slider. **Still open then:** `graph`, `keep`, `shade` and the timed trial. See the Answer above.

## Found while building it

1. **The loop lags at the step.** With feedback on, the current dips to about a third of the target for a moment. The loop runs faster during a scan to limit this. The dip shows the loop at work, but students may ask about it.
2. **After a scan with feedback on, the tip goes back to where it started.** Otherwise, turning feedback off and scanning again would drive it into the upper terrace.
3. **Is φ for the unknown really hidden?** Settled in the Answer. The pictures use a generic metal and gap, but a student could still match the unknown's slope to a named metal's without using the formula, or learn it from the size of the step.


## First version, rejected (2026-12-16)

Commit `b92050d`. The instructor: it "doesn't really accomplish anything pedagogically". It had no link between the barrier, the potential difference and the work function, and no feedback. The redesign is in the spec. What follows is that version's record, kept for its gaps.

### Prototype, first version

Branch `prototype/tunnelling-stm`, commit `b92050d`, file `tools/tunnelling/prototype-stm.html`. `&view=scan` opens Scan, `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge.

| Open point | Variants (* = shown first) |
|---|---|
| Measure and Scan | `views=A`* a switch, `B` one picture |
| Ammeter | `ammeter=A`* steady, `B` flickers |
| Record | `record=A`* logs the display, `B` typed |
| Scan trace | `trace=A`* linear, `B` log, `C` none |
| Tail of ψ | `tail=A` none, `B`* faint shading |

Metals: `sample=27` Pt, `41` Ca, `58` Mg, `93` W. For the timing trial, use `?bar=0&sample=NN` and don't show the person this list. Reloading loses the readings.

### Gaps found in the spec

1. **Scan height is not set, and it matters.** With the exact decay length, one pair of currents gives the step height within 0.04 nm every time at tip height 0, but only 27–66% of the time at 0.2 nm. `views=A` therefore always scans at the starting height.
2. **Tip height has no range.** The mockup uses 0–0.60 nm in steps of 0.01.
3. **"A floor of about 1 pA"** could mean an offset or random noise. The mockup uses noise around zero, since the spec allows negative readings.
4. **CSV units aren't given.** The table and CSV are in nA, while the ammeter switches between nA and pA.
5. **Pasted CSV may land in one spreadsheet column.** Not tested, and it could affect the timing.
6. **Record during a scan isn't covered.** It is hidden in `views=A`; `views=B` adds a position column.
