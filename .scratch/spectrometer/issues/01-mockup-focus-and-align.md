# 01: Mockup: Focus and align Mode, without squaring

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Focus and align Mode looks and feels before it is built. Start from the spec's wireframe "Mockup 1: Focus and align" and its sections "Focus and align Mode" and "Engine: focus". Optics can be rough, but the direction of the parallax and the order of the steps must be right. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The eyepiece view shows the Cross hairs with the Reflection (Prism face) or the slit image (Collimator), and each blurs with its own misfocus.
- [x] The eyepiece ring starts nearly pulled out. Pushed in, the Cross hairs become sharp, then stay sharp while the page says the eye is straining.
- [x] Moving the eye makes the image slide against the Cross hairs: with the eye when the image is farther away, against it when nearer, not at all in focus.
- [x] A range of telescope settings looks sharp but still shows parallax.
- [x] With the telescope off, the collimator's parallax can be removed and its beam still isn't parallel.
- [x] The ray diagram shows the returning focus in front of, at or behind the Cross hairs, and can be hidden.
- [x] New start draws a new misfocus.
- [x] The page doesn't quote the manual's parallax rule, which the instructor is still checking.
- [x] The instructor can judge how close counts as "in focus", for sharpness and for parallax.
- [x] Every variant in the spec's open-points table can be switched on the page.
- [x] Exaggerations, simplifications and assumed dimensions are marked on the page.
- [x] Every Control works from the keyboard.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/spectrometer-focus`, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match before its build tickets start.

## Review 1

The instructor reviewed commit `6126f30`. The goals weren't clear, the ray diagram left out the eyepiece, it wasn't clear what the lines were, and the sliders weren't linked to the instrument. The redesign was agreed in a grilling session (2026-12-25) and is in the spec's "Focus and align Mode".

## Prototype, second version

Branch `prototype/spectrometer-focus`, commit `ff44010`, file `tools/spectrometer/prototype-focus.html`. Links: `&step=1|2|3`, `&seed=`, `&start=`, `&rays=0`, `&card=1`, `&rock=1`, `&L=`, `&M=`, `&T=`, `&pos=`, `&w=1036` or `&w=420`, and `&note=1` for the list of things to judge.

Checked at 1280 x 800, 390 x 812 and in the 1036 px frame.

| Open point | Variants (* = shown first) |
|---|---|
| Parallax size | `par=A` true scale, `B` x 10, `C`* x 40 |
| How close is "in focus" | `tol=fine`, `medium`*, `loose` |

After trying `881d68f`, the instructor chose the geared drag, found the slit too coarse, and asked for an eye that rocks by itself. The other drags were removed, a millimetre now takes a fixed length of drag (65 px eyepiece, 80 px ring M, 130 px slit), and the rocking eye was added (1.6 mm each way every 2.6 s, off at first).

Drawn on assumptions, to check at the bench:

- The Reflection is paler than the Cross hairs.
- Ring M stays in place as it turns.
- The image moves with the eye when it is farther away than the Cross hairs (the manual's page 11 disagrees).

## First version (superseded)

Branch `prototype/spectrometer-focus`, commit `6126f30`, file `tools/spectrometer/prototype-focus.html`. `&seed=`, `&start=`, `&arr=collimator`, `&rays=0`, `&L=`, `&M=`, `&T=` and `&pos=` link a case, `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge, with buttons that jump to seven cases.

| Open point | Variants (* = shown first) |
|---|---|
| Parallax size | `par=A` true scale, `B` × 10, `C`* × 40 (added: at × 10 the slide is about 3 px at the edge of "in focus") |
| Reflection when aligned | `refl=A` on the Cross hairs, `B`* a little below |
| Eye strain | `strain=A`* words, `B` eye drawing |
| Moving the eye | `eye=A`* drag or slider, `B` slider only |
| How close is "in focus" | `tol=fine`, `medium`*, `loose` |

Tolerances, as the gap between the image and the Cross hairs. The telescope ring's range is half of this.

| | Looks sharp | No parallax |
|---|---|---|
| fine | ±0.25 mm | ±0.05 mm |
| medium | ±0.50 mm | ±0.12 mm |
| loose | ±0.80 mm | ±0.20 mm |

The eye is said to strain from 0.625 mm inside the relaxed setting. The parallax direction was checked against a separate ray trace and agrees with the spec, not with the manual's page 11. The bench check is still needed.

## Gaps found in the spec

1. **Life-size parallax is about 1 px on screen.** The telescope's exit pupil is only about 3 mm, so the eye can't move far. × 40 is reduced smoothly when far out of focus, and the page says so.
2. **The medium tolerances are looser than a real eye,** by the builder's estimate: about 8′ of blur at the sharp limit, against about 4′ for fine.
3. **"Parallel" needs its own tolerance.** A telescope and a collimator that each just pass can add up to 1.5 times the parallax limit. The mockup allows that much.
4. **The carried error is small in absolute terms.** A telescope 1 mm off leaves a beam that seems to come from 40 m away. With the ray diagram on, the page gives the distance.
5. **The spec doesn't say what the eye focuses on.** The mockup assumes the Cross hairs whenever it can.
6. **Distances missing from the spec:** 100 mm from objective to prism face, and from objective to collimator lens, are assumed and not marked on the page.
7. **Is the Reflection dark in the real telescope?** The page says so, from general knowledge of Gauss eyepieces. Check at the bench.

## Rough

- The medium in-focus range is about 2.5 px of slider travel, or 6 presses of an arrow key.
- On a phone, opening Rings covers the ray diagram.
- A small starting error always means the telescope is too far out. The build should draw starts evenly.

## Answer (2026-12-25)

**Approved by the instructor.** The final mockup is commit `ff44010` on `prototype/spectrometer-focus`, file `tools/spectrometer/prototype-focus.html`. The spec's "Focus and align Mode" describes it. The decisions:

| Open point | Choice |
|---|---|
| Structure | Three steps, all open, each with its goal |
| Ray diagram | Replaced by the cutaway, with the rays as a layer inside it |
| Dragging | Geared only: 65 px per mm for the eyepiece, 80 for ring M, 130 for the slit |
| Moving the eye | Drag, slider, or the rocking eye, which starts off |
| Eye strain | The eye drawn in the close-up, labelled |
| Reflection when aligned | A little below the Cross hairs, until squaring |
| How close is "in focus" | Medium: sharp within ±0.50 mm, no parallax within ±0.12 mm |
| Parallax size | Left at x 40, the default. Not discussed separately |

Still to check at the bench: whether the Reflection is paler than the Cross hairs, whether ring M stays in place as it turns, and which way the image slides when the eye moves.

## Notes for the build

- **Letter legend (instructor, 2026-12-26).** There should be a legend somewhere for all the letter labels, saying what part each letter names. Where it goes is not decided.
