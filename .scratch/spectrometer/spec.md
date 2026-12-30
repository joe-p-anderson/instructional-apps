# Spec: the Spectrometer Tool

Status: ready-for-agent

Vocabulary follows [GLOSSARY.md](../../GLOSSARY.md), plus the new terms defined below. Builds on framework v1 ([Spec 0001](../../docs/specs/0001-framework-v1.md)). Respects ADRs [0002](../../docs/adr/0002-one-tool-per-activity-with-modes.md) (one Tool, several Modes), [0004](../../docs/adr/0004-activities-stored-as-json.md) (Activities are JSON) and [0006](../../docs/adr/0006-log-beside-state.md) (Log beside State). Structure follows the [Tunnelling spec](../tunnelling/spec.md), including a throwaway mockup reviewed before each Mode is built.

**Scope change (instructor, 2026-12-26): the Divided circle Mode is not included.** Tickets 02, 09, 10 and 11 are `wontfix`. The Tool has two Modes, Focus and align and Condenser, and the Spectrometer setup Activity has no Divided circle Part. Everything below about the divided circle (its Mode, mockup, engine, State, Log, Activity Part, tests, and user stories 19 to 26 and 46) is kept only as a record and is not to be built. No Mode has a Log.

Items marked **(proposed)** were filled in while writing this spec and were not discussed with the instructor. The mockup reviews are the place to change them. Items marked **(assumed)** are stand-ins for measurements of the real instrument.

## Problem Statement

PHY 4120 students use an antique AO Spencer spectrometer for atomic spectra from discharge tubes, the C₂ bands of a butane flame, prism index and dispersion, and for the setup itself as a skill. Before any of that they must focus and align it, read its divided circle, and get enough light through the slit.

- **The manual is a wall of text.** [Estey's 1938 manual](https://ilg.physics.ucsb.edu/Courses/345/5L/docs/scopeManual.pdf) covers the steps in about five dense pages of letters and screws. Students follow it without knowing what good focus looks like or why the order matters.
- **The condenser section is missing.** The available copy omits pp. 16–32, which include it. The flame lab needs a condenser.
- **Errors don't announce themselves.** A telescope that merely looks sharp, a circle reading that is 30′ off, or a half-filled collimator all still give numbers.
- **Bench time is short,** and only one group can look through an eyepiece at a time.

## Solution

A new Tool, **Spectrometer** (`spectrometer`), listed under PHY 4120, used as a **pre-lab**. It teaches the reasoning; the hand skill stays at the bench. It has two Modes, in this order:

| Mode | What it teaches |
|---|---|
| Focus and align | Each step relies on the one before: eyepiece, telescope by auto-collimation, squaring, collimator. Parallax is a finer test of focus than sharpness |
| Condenser | When a lens is needed, and how wide it must be: a sharp image that covers the slit, and a filled collimator lens |

Two Activities, each with its own Report:

| Activity | Parts | Time (estimate) | Due |
|---|---|---|---|
| Spectrometer setup | Focus, Squaring (added when built) | About 12 min, 20 with squaring | Before the first spectrometer lab |
| Condenser | Condenser | About 10 min | Before the flame lab |

The Vernier Caliper Tool is unchanged.

### New terms

- **Cross hairs:** the real cross hairs in the telescope.
- **Reflection:** the image of the lit cross hairs that comes back from a prism face. Not a Reading or a Measurement, which belong to other Tools.
- **Auto-collimation:** focusing a telescope for parallel light by making the Reflection fall in the plane of the Cross hairs.
- **Squaring:** making the telescope's axis perpendicular to the bearing axis, and the prism faces parallel to it.
- **Circle reading:** one angle read off the divided circle with one vernier, in degrees and minutes.
- **Collimator fill:** the fraction of the collimator lens that is lit, seen from the slit.
- **Slit cover:** how evenly the part of the slit in use is lit along its height.

### Focus and align Mode

Revised after the instructor's review of the first mockup: its goals were unstated, the ray diagram left out the eyepiece, and the sliders weren't linked to the instrument.

- **Three steps, all open from the start.** Each states its goal, sets the arrangement and moves one part; the other two are locked.

| Step | Moves | Goal shown |
|---|---|---|
| 1. Eyepiece | L, slides (push-pull fit) | Make the cross hairs sharp with your eye relaxed |
| 2. Telescope | M, a knurled ring that turns; moves the Cross hairs and eyepiece together | Make the reflected cross hairs sharp, and still when you move your eye. The telescope is then set for parallel light |
| 3. Collimator | the slit, A, slides on its draw tube | Without touching the telescope, make the slit sharp and still. Its beam is then parallel |

- **The cutaway replaces the ray diagram.** The whole instrument from the side, after the manual's Figs. 1, 7 and 8 and with its letters, runs across the top. Below it, a close-up of the end being adjusted sits beside the eyepiece view. Step 3's close-up is split: the slit, and its image near the Cross hairs. It is an original drawing, not a copy of the figures.
- **Parts are dragged,** with a slider for each. Dragging is geared: a part moves less than the pointer, the slit least. Using either highlights the other.
- **Eyepiece view:** the round field with the Cross hairs and either the Reflection or the slit image, both labelled. The Reflection is a paler version of the Cross hairs. Step 1 shows the Cross hairs alone.
- **A card** in step 2 blocks the light to the prism face, so the Reflection vanishes and the real Cross hairs stay.
- **The eye** is drawn in the close-up. In step 1 the light reaches it converging, parallel or spreading, and it is labelled relaxed or straining. Following the manual, the eyepiece starts nearly pulled out.
- **Eye position:** a draggable eye, left and right. If the image and the Cross hairs lie in different planes, the image slides against them. With rays shown, lines of sight in the close-up show why.
- **Rocking eye, an option in steps 2 and 3:** the eye moves from side to side by itself while the student adjusts a part, as at the bench. It is off at first. Taking hold of the eye stops it.
- **Two tests of focus, in order:** blur gets students roughly there, but a range of positions looks sharp. Parallax finds the setting within that range.
- **Each step relies on the one before.** If the telescope is off, students can remove all the parallax at the collimator and its beam still isn't parallel.
- **Rays, a Revealable layer:** the light, the image positions, the focal-plane marks, the lines of sight and the eye's label. Hiding them leaves the instrument. In the Activity they are **shown for the first telescope focus, then hidden** for a second from a new start. In Standalone mode they are a toggle.
- **Check** answers in words, never with a position or direction, and clears when a part moves. With the telescope off in step 3 it says only that the beam isn't parallel. Activities hide it, because Tasks do the checking.
- **New start:** draws a new misfocus, so students can practise again.

### Squaring (part of Focus and align, built last)

- **Two Controls only:** telescope screw P, and table screw O for the face now in front of the telescope. A third Control turns the table to face 1, 2 or 3. Sideways aim and choosing the right screw are left for the bench, and the page says so.
- **Two pictures:** the eyepiece view, with the Reflection above or below the Cross hairs, and a side view of the instrument. Its tilts are drawn true, too small to see, until a toggle exaggerates them and marks them as such.
- **Three table screws,** one under the middle of each face, as the manual places the prism (p. 11). They go up through the ends of a three-armed bracket, with their knobs below it (photo, 2026-12-30). The view from above shows all three, with the one in use highlighted. The page says that turning one also tilts the other two faces, half as much and the other way.
- **The telescope** is hinged at the front, with P toward the eyepiece, so raising P lowers the Reflection. Confirmed on the lab's instrument (instructor's photos, 2026-12-30). The collimator's mount looks the same.
- **Turns** are counted from when the student came to the face. There is no record of earlier faces. After four arrivals, Check says if only one kind of screw has been turned.
- **What students find:**
  - one matched face proves nothing, because a tilted telescope and a tilted face can cancel;
  - correcting only at the table never fixes the telescope, and correcting only at the telescope never fixes the table;
  - correcting half at each converges in two or three trips around the prism.
- **Honest limit:** the page says that small tilts barely change a measured angle. Squaring keeps the image in view and at one height.

### Divided circle Mode (not included)

- **The scales:** a circle marked in half degrees and a vernier marked 0′ to 30′ in 1′ steps, with a few extra lines past each end, as on the instrument. A small picture from above shows the telescope, the circle and the two verniers.
- **Three exercises:**
  1. **Reading:** one vernier, to 1′.
  2. **Average:** two opposite verniers on a circle whose centre is slightly off the bearing axis. One reads high and the other equally low.
  3. **Angle:** the telescope at two positions. Students subtract the two Circle readings; some pairs pass 360°.
- **Answering:** students type degrees and minutes, then Check. Within ±1′ is correct.
- **Specific feedback for the usual mistakes:** exactly 30′ off points to the half-degree mark; giving one vernier's value for an average says that the other one was not used; an angle that should have passed 360° says so.
- **After a miss or Show answer:** the breakdown, with the half-degree mark and the matching lines highlighted. **Next** gives a new problem.

### Condenser Mode

Revised after the instructor's review of the first mockup: too many controls and vague goals, and no mention of landing a real image on the slit. Later reviews added the wedges and made step 4 a lens diameter slider. Approved.

- **Four steps, all open from the start,** each with its goal and only the parts it moves:

| Step | Moves | Goal shown |
|---|---|---|
| 1. Tube | the tube | Fill the collimator lens with light from the discharge tube |
| 2. Flame | the flame | Fill as much of the collimator lens as you can with the flame alone |
| 3. Condenser | a given lens | Put a sharp image of the flame on the slit, tall enough to cover it. Then look through the slit: is the collimator lens filled? |
| 4. Lens width | the lens and its diameter; the flame follows to keep the image sharp | Find the narrowest lens that fills the collimator lens. Then move the lens and find it again |

- **The sharp image is the method, the filled collimator lens is the test.** A blurred image can fill it too, but mixes light from different parts of the flame along the slit.
- **The collimator's wedge,** in every step: the light the collimator lens can accept, drawn back through the slit. Whatever comes first in it (tube, flame or condenser) must reach both edges, and red shows the gaps. This is numerical aperture without the name.
- **The condenser's wedge** (the tube's or flame's in steps 1 and 2): the light it sends through the slit, falling short of the collimator lens, matching it or spilling past it. Each wedge has its own toggle under Look, and both start on.
- **Rulers and widths on both sides of the slit,** so that students can compare width ÷ distance for the condenser and the collimator lens.
- **The rail, main picture:** source, lens and slit along a line, with the collimator lens behind the slit. Parts are dragged, with a slider for each. Seen from above in steps 1 and 2, and from the side afterwards.
- **Through the open slit,** always visible: the collimator lens, with its lit part. This is the manual's own check (p. 14).
- **On the slit's jaws,** in steps 3 and 4: the flame's image, upside down, sharpening and blurring as the lens moves.
- **Check** answers in words and names what is wrong, never a position. Step 4 has no Check: its pictures show the result. No percentages are shown.
- **Rays, a Revealable layer:** in steps 3 and 4 both foci of the condenser are marked F. Three rays from the flame's tip use them (parallel to the axis, through the centre, through the near focus) and meet at the image. Rays from its middle show the cone that fills the collimator lens. They start off in step 4.
- **Sources:** a **discharge tube**, whose holder can come close to the slit, and a **butane flame**, which can't.
- **One lens of any width,** in step 4: 10 to 50 mm, with a focal length of 75 mm. The rule to find: its width ÷ distance from the slit must be at least the collimator lens's, 25 ÷ 180 or about 1/7. Choosing a focal length is not taught.
- **What students find:**
  - a tube close to the slit fills the collimator with no lens;
  - farther back it fills only a narrow strip;
  - the flame can't get close enough, so it needs a lens;
  - moving the lens toward the slit widens the cone but shrinks the image;
  - a cone wider than the collimator accepts adds no light to the lines, only stray light;
  - **a lens never makes the source look brighter.** It makes it look bigger from the slit.
- **Why fill matters:** a half-filled collimator dims the lines and also blurs close ones, because less of the prism's width is used. The page states this and does not simulate it.

## Mockup stage

**Nothing in a Mode is built until its mockup is approved.** One throwaway page per mockup, with rough optics, opened and judged by the instructor, with the variants below on a switch.

- Each lives on its own branch, `prototype/spectrometer-<name>`, and is never merged into the Tool.
- Each is checked at 1280 × 800 and 390 × 812.
- The verdict goes in the mockup ticket under `## Answer`, naming the branch, the commit and each choice. This spec is then updated before the build tickets start.

| Order | Mockup | Blocks |
|---|---|---|
| 1 | Focus and align, without squaring | Its build, and the Focus Part |
| 2 | Divided circle | Its build, and the Circle Part |
| 3 | Condenser | Its build, and the Condenser Activity |
| 4 | Squaring | Its build, and the Squaring Part |

### Mockup 1: Focus and align (approved)

Settled in [ticket 01](issues/01-mockup-focus-and-align.md), whose Answer gives each choice. The final page is commit `ff44010` on `prototype/spectrometer-focus`.

```
+-- Controls ---+-- Display ---------------------------------------------+
| ADJUST        | [1 Eyepiece][2 Telescope][3 Collimator]   Goal: ...    |
|  L  [==o===]  | [Check]  result in words                               |
|  M  (locked)  |--------------------------------------------------------|
|  A  (locked)  | eye =[L|M]======telescope===   /\   ===collimator==A   |
| EYE           |-------------------------------+------------------------|
|  [===o==]     | close-up of the end adjusted  |       .------.         |
| LOOK          |  eye ( || G | + ---->         |      |  -+-   |        |
|  [ ] Card     |   <-L->        M              |       '------'         |
|  [x] Rays     |                               |      <- (eye) ->       |
| [ New start ] |-------------------------------+------------------------|
+---------------+--------------------------------------------------------+
```

### Mockup 2: Divided circle (not included)

| Open point | Variants | Suggestion |
|---|---|---|
| Magnifier | A: scales always close up. B: whole circle, with a close-up of each vernier. | **B** |
| Off-centre error | A: life-size, about 1′. B: exaggerated to 3–5′ and marked. | **B**: at ±1′, a life-size error can't show whether a student averaged |
| Scale curvature | A: curved, as in Fig. 11. B: straightened. | **A** |

### Mockup 3: Condenser (approved)

Settled in [ticket 03](issues/03-mockup-condenser.md), whose Answer gives each choice. The final page is commit `05650ef` on `prototype/spectrometer-condenser`. Step 4 is shown:

```
+-- Controls ---------+-- Display -------------------------------------------+
| MOVE                | [1 Tube][2 Flame][3 Condenser][4 Lens width]         |
|  Lens diameter      | Goal: ...                                            |
|   [=o=======]       |------------------------------------------------------|
|  Lens to slit       |  flame     15 mm lens        slit   25 mm collimator |
|   [===o=====]       |   /\        ()====----____    |   ____----||         |
| LOOK                |   ||        ()====----        |       ----||         |
|  [x] Collimator's   |  |----|----|----|----|----|----0----|----|----180    |
|      wedge          |-------------------------------+----------------------|
|  [x] Condenser's    |  On the slit's jaws           |  Through the open    |
|      wedge          |      [ image | slit ]         |  slit   ( ### )      |
|  [ ] Show the rays  |                               |                      |
+---------------------+------------------------------------------------------+
```

### Mockup 4: Squaring (approved)

Settled in [ticket 04](issues/04-mockup-squaring.md), whose Answer gives each choice. The final page is commit `998ed65` on `prototype/spectrometer-squaring`.

## User Stories

1. As a PHY 4120 student, I want to practise the setup before lab, so that my bench time goes to the measurement.
2. As a student, I want to see what the eyepiece view looks like out of focus and in focus, so that I recognise both at the bench.
3. As a student, I want to focus the eyepiece on the cross hairs first, so that I learn why it comes before everything else.
4. As a student, I want to be told when the cross hairs are sharp but my eye is straining, so that I learn to set the eyepiece for a relaxed eye.
5. As a student, I want to see the reflected cross hairs from a prism face, so that I know what I'm looking for in the real telescope.
6. As a student, I want to turn the telescope ring and see the reflection sharpen, so that I can find rough focus.
7. As a student, I want to move my eye sideways and see the reflection slide, so that I learn what parallax is.
8. As a student, I want to find that sharp isn't always in focus, so that I trust parallax over sharpness.
9. As a student, I want the direction of the slide to tell me which way to turn the ring, so that I don't hunt.
10. As a student, I want to see the rays while I focus the first time, so that I connect the view to the optics.
11. As a student, I want to focus again without the rays, so that I know I can do it at the bench.
12. As a student, I want to practise from as many new starts as I like, so that I can build confidence.
13. As a student, I want to focus the collimator with the telescope I've just set, so that I see why the order matters.
14. As a student, I want a bad telescope focus to spoil my collimator focus, so that I see how errors carry forward.
15. As a student, I want to line up one prism face and then find that the next is off, so that I learn that one face proves nothing.
16. As a student, I want to correct half the gap at the telescope and half at the table, so that I see the adjustment converge.
17. As a student, I want to try correcting everything in one place, so that I see why it fails.
18. As a student, I want to know how much a small tilt affects my angles, so that I spend effort where it counts.
19. As a student, I want to read the divided circle to 1′, so that I can use the instrument's full precision.
20. As a student, I want a miss of exactly 30′ to be named, so that I learn to check the half-degree mark.
21. As a student, I want to see the matching lines highlighted after a miss, so that I can correct myself.
22. As a student, I want a neighbouring vernier line to be accepted, so that an honest judgement isn't marked wrong.
23. As a student, I want to read both verniers and average them, so that I learn why there are two.
24. As a student, I want to subtract two readings that pass 360°, so that I don't make that mistake with real data.
25. As a student, I want to enter degrees and minutes separately, so that I don't have to convert to decimals.
26. As a student, I want unlimited practice readings in Standalone mode, so that I can prepare for the lab.
27. As a student, I want to look through the open slit at the collimator lens, so that I learn the check I'll do at the bench.
28. As a student, I want to see that a discharge tube close to the slit needs no lens, so that I don't add one needlessly.
29. As a student, I want to find that a flame can't be put close enough, so that I understand what a condenser is for.
30. As a student, I want to change the lens's diameter and find the narrowest that works, so that I can size a lens at the bench.
31. As a student, I want to compare width ÷ distance on both sides of the slit, so that I find the rule myself.
32. As a student, I want to slide the source and the lens, so that I see the image size trade against the cone.
33. As a student, I want to learn that a lens can't make a source brighter, so that I drop a common wrong idea.
34. As a student, I want my Setup, readings and starting positions to survive a reload, so that I don't lose work.
35. As a student, I want to download a Report, so that I can turn in the pre-lab.
36. As a keyboard user, I want every Control to work without dragging, so that I can do the whole pre-lab.
37. As a student sensitive to motion, I want the flame to stay still when my system asks for reduced motion, so that I can use the page.
38. As a student on a small laptop or phone, I want the eyepiece view and scales to stay readable, so that I can work anywhere.
39. As a student at the bench, I want the Controls named with the manual's words and letters, so that I can find them on the instrument.
40. As an instructor, I want each student to get different starts and readings, so that answers can't be passed along.
41. As an instructor, I want the condenser work in its own Activity, so that I can assign it just before the flame lab.
42. As an instructor, I want the setup Activity usable before squaring is built, so that I can use it sooner.
43. As an instructor, I want the instrument's dimensions kept in one place, so that I can replace assumed values with measured ones.
44. As an instructor, I want assumed dimensions marked on the page, so that students don't take them as the real instrument's.
45. As an instructor, I want exaggerations and simplifications stated, so that students aren't misled.
46. As an instructor, I want to see what each student typed for each circle reading, so that I can spot a shared misunderstanding.
47. As an instructor, I want to edit both Activities in the Activity editor, so that I can adjust Tasks without code.
48. As an instructor, I want a share link to open a Mode with a given Setup, so that I can demonstrate a case in class.
49. As an instructor, I want to review a mockup of each Mode before it is built, so that changes are cheap.
50. As an instructor, I want the Tool and Activities on the site index and in the README, so that students can find them.

## Implementation Decisions

### Modules

- **Optics and circle engine:** one pure module interface with no DOM, covering every Mode. It may be split internally, but callers and tests use one entry.
- **Instrument dimensions:** one module holding every assumed or measured size, each marked as one or the other. Nothing else repeats them.
- **Modes:** one module per Mode, each owning its Controls and Displays and drawing only what the engine returns.
- **Activities:** two JSON files, each beside a page made from the framework's template.
- **Layout:** `side`. The framework's Controls bar covers narrow screens.
- **Vernier Caliper Tool:** a model for seeded problems, breakdowns and judging. Its code is not shared or changed.
- **Framework changes:** none.

### Engine: focus

- **Thin lenses, small angles** throughout. Lengths in mm.
- **Auto-collimation:** Cross hairs a distance δ outside the objective's focal plane give a Reflection about δ inside it, so the gap is **2δ**. For a 200 mm objective with the prism face 50 to 200 mm away, the exact thin-lens gap is within 1% of 2δ for δ up to 2 mm.
- **Parallax direction:** worked out from the optics, not taken from the manual. When the image lies farther from the eye than the Cross hairs, it moves **with** the eye.
- **The manual says otherwise.** Page 11 has the image moving opposite to the eye when the Cross hairs are "outside" the focal plane, which reads as reversed. **The instructor will check on the real telescope.** The page must not quote the manual's rule until then.
- **The eyepiece:** too far out gives converging light, which no eye can focus, so the Cross hairs are blurred. From the relaxed setting inward they look sharp over a range, because the eye can focus nearer.
- **Sharpness is looser than parallax.** The range that looks sharp must be clearly wider than the parallax tolerance, or the main lesson is lost. From mockup 1, as the gap between the image and the Cross hairs: it looks sharp within ±0.50 mm, and shows no parallax within ±0.12 mm. A beam counts as parallel within 1.5 times the parallax limit.
- **An eyepiece that counts as set never contradicts the focus words.** What the eye can't make up of the eyepiece's error also blurs the image beside the Cross hairs, so an image lying on them looks just as they do. But while the Cross hairs look sharp, that error never takes the image across the ±0.50 mm limit: the view, its description, State and Check always agree. With the Cross hairs blurred, an eyepiece too far out can still sharpen an image that is too near.
- **The collimator is judged as the student sees it,** against the Cross hairs through the current telescope. A Task that needs a truly parallel beam therefore checks the telescope as well.

### Engine: squaring

- **Tilts, in arcminutes:** telescope *t*, and one for each of the three faces, *p₁*, *p₂*, *p₃*, which always **add to zero** for a prism whose faces share a vertical direction.
- **What the student sees:** the gap at face *i* is 2(*t* + *pᵢ*).
- **The table screw:** changing the current face's tilt by *x* changes each of the other two by −*x*/2.
- **Reference case,** from *t* = 4′ with the table level, correcting half at each on faces 1, 2, 3 in turn:

| After trip | 1 | 2 | 3 |
|---|---|---|---|
| Telescope tilt left, size | 0.63′ | 0.04′ | 0.002′ |

- **All at the table:** *t* stays at 4′ for ever.
- **Effect on a measured angle:** second order. With neighbouring faces tilted opposite ways, 10′ costs about 0.02′, and 1° about 0.6′.
- **Starting tilts:** 10′ to 20′ for the telescope and as much for the table, drawn at random, never already square. Any start that could lose the Reflection from view is drawn again. So is any start where face 1 can be matched, with one screw or with both, in a way that leaves face 2 nearly matched too.
- **Square** means the telescope's own tilt and all three gaps are within tolerance, not only the current face. The tolerance is **2′**.

### Engine: divided circle (not included)

- **A problem is whole minutes of arc.** For a Circle reading of *m* minutes, the half-degree mark is ⌊*m*/30⌋, the vernier line is the remainder, and that line meets the circle's mark number (half-degree mark + line).
- **The vernier:** 30 divisions covering 29 half-degree divisions.
- **The manual's examples** are test cases: the 24th line gives 7° 24′ after the 7° mark and 7° 54′ after the 7.5° mark.
- **Off-centre circle:** the two verniers read θ + *e* and θ + 180° − *e*. Both are whole minutes. Life-size, an offset of 0.02 mm on an 80 mm radius **(assumed)** gives up to 0.9′. In the Activity *e* is 3′ to 5′ **(proposed)**, so that one vernier alone is out of tolerance, and the page says it is exaggerated.
- **Judging:** ±1′, wrapped at 360°. Averages accept half minutes.
- **An angle problem** gives two single-vernier positions on a centred circle. The student types both Circle readings and the difference; the difference decides. Example: 352° 10′ to 14° 25′ is 22° 15′.
- **Problems are seeded** from a seed and a draw counter, as in the Vernier Caliper Tool. In an Activity, at least one angle problem in every two passes 360°.

### Engine: condenser

- **Back-tracing:** from points across the slit toward points across the collimator lens, each ray is followed backward through the condenser to the source. If it meets the source, that part is lit. This covers a lens that isn't exactly in focus, and no lens at all.
- **Width and height separately,** with the source as a plain rectangle.
- **Published:** Collimator fill across the width and the height, and Slit cover.
- **A working setup (proposed):** all three at least 90%.
- **Dimensions, all (assumed) until measured:**

| Item | Value |
|---|---|
| Collimator lens | f = 180 mm, 25 mm across (f/7.2) |
| Telescope objective | f = 200 mm, 25 mm across |
| Eyepiece | f = 25 mm |
| Eyepiece's field, at the Cross hairs | 6 mm in radius |
| Telescope and table screws | 20′ of tilt a turn |
| Slit height in use | 6 mm |
| Discharge tube, bright part | 1.5 × 50 mm, no closer than 10 mm to the slit |
| Flame, blue cone | 5 × 10 mm, no closer than 150 mm to the slit |
| Rail | up to 450 mm from source to slit |

- **With no lens:** the tube fills 100% of the collimator's width at 10 mm, about 54% at 20 mm and 21% at 50 mm. The flame at 150 mm fills about 25%.
- **Sharp:** each point of the flame spreads over no more than 1.5 mm on the slit's jaws. **Covers the slit:** the image is at least 6 mm tall.
- **Step 3,** with a 50 / 25 lens and the flame at 225 mm: sharp at 75 mm, but too short (5 mm). It passes with the lens at 147 to 152 mm.
- **Step 4,** f = 75 mm, lens 120 to 350 mm from the slit. The flame's distance follows from the lens's, so the image is always sharp and covers the slit. The narrowest whole-millimetre lens:

| Lens to slit (mm) | Just reaches the wedge's edges | Fills to 90% |
|---|---|---|
| 120 | 17 mm | 19 mm |
| 180 | 25 mm | 27 mm |
| 220 | 31 mm | 32 mm |
| 300 | 42 mm | 42 mm |

- **The wedge runs through the slit's middle,** so near the slit it is 1 to 2 mm more lenient than the full trace.
- **When real dimensions replace these,** the values are worked out again. The diameter slider must still reach the wedge's edges everywhere on the lens's range, and leave gaps at its narrow end.

### Different problems for each student

- **The Tool draws the start.** A Tool isn't told which Run it belongs to, so each Mode picks a random seed when mounted without one in its Setup.
- **It is kept** by `serialize()`, so autosave restores it with the Run and a share link carries it.
- **Each Part mounts its own instance,** so nothing carries over between Parts. The Squaring Part's Setup starts with the telescope already focused.

### Tool contract

- **State, Focus and align:** `step`, `eyepiece`, `telescope`, `collimator`, `eye`, `card`, `start` (how many starts have been drawn), `seed`; published `eyepieceFocus`, `telescopeFocus` and `collimatorFocus`. With squaring: `face`, `telescopeTilt`, the table tilts, and published `square`.
- **The focus values are choices in words,** such as "blurred", "sharp, but with parallax" and "in focus". A missed Condition then reads as advice ("Telescope focus = sharp, but with parallax; need in focus") and gives away no ring position.
- **State, Divided circle:** `exercise`, `seed`, `draw`, `offCentre`; published counts of correct readings, averages and angles, and of tries. The answer to the current problem is **not** in State.
- **State, Condenser (proposed):** `step`, `tube`, `flame`, `lens` (step 3's position), `lensDiameter` and `lensPosition` (step 4); published in words: `collimatorLens` ("not filled", "filled"), `image` ("blurred", "sharp, but too short", "sharp and covers the slit") and `lensWidth` ("too narrow", "just wide enough", "wider than needed"). `lensWidth` must allow for the 1 to 2 mm above.
- **Log:** the Divided circle Mode's checked answers, each with its exercise, what was typed, and the outcome. The other Modes have none.
- **Revealable layers:** the rays, the condenser's two wedges, and squaring's side view.
- **Show answer** ends a problem without counting it. The Activity hides it.
- **Listings:** the tool list, site index and README, under PHY 4120.
- **Glossary:** add the new terms above.

### Why the Tool judges circle readings itself

A Task's Hint appears after a number of misses and can't see what was typed, so it can't recognise a 30′ slip. The Vernier Caliper Tool already judges readings in the Tool with its own messages. The Divided circle Mode does the same, and Tasks check its counts with ordinary Conditions. This needs no framework change and lets one Task ask for several readings.

### Activity: Spectrometer setup

The Task list is a draft for the instructor to edit in the Activity editor. The conversation settled the Parts and their content, not the wording.

1. **Focus, about 12 minutes**
   1. *Eyepiece.* Bring the Cross hairs into focus with a relaxed eye. Question: why start from pulled out?
   2. *Telescope, rays shown.* Focus on the Reflection by sharpness, then remove the parallax. Question: the image moves with your eye; which is nearer to you, the image or the Cross hairs? A Condition checks the eyepiece as well as the telescope.
   3. *Telescope, rays hidden.* Press New start and do it again. A Condition checks for a second start and a telescope in focus.
   4. *Collimator.* Focus the slit with the draw tube only. A Condition checks the eyepiece, the telescope and the collimator, and the earlier steps stay open so that a student can put them right. Question: why not touch the telescope ring now?
2. **Squaring, about 8 minutes (added when built)**
   1. Match face 1. Predict what face 2 will show, then turn to it.
   2. Square the telescope. A Condition checks `square`. Question: why did one matched face not prove it?
3. **Divided circle, about 10 minutes (not included)**
   1. *Reading:* three correct.
   2. *Average:* one correct. Question: why does averaging opposite verniers cancel the error?
   3. *Angle:* two correct, at least one passing 360°.

### Activity: Condenser

Redrafted to match the approved mockup, and approved by the instructor (2026-12-26).

1. **Condenser, about 10 minutes**
   1. *Discharge tube, no lens.* Move it from 50 mm in until the collimator is filled. Question: what happens to the fill as it moves back?
   2. *Flame, no lens.* Bring it as close as allowed. Question: why can't this fill the collimator?
   3. *Flame, with a condenser.* Slide the given lens. A Condition checks for a sharp image that covers the slit, and a filled collimator lens.
   4. *Lens width.* Find the narrowest lens that works at one distance, then at another. A Condition checks `lensWidth`. Question: what do width ÷ distance on the two sides of the slit have in common?
   5. *Explain.* A lens 25 mm wide must stand 300 mm from the slit. Will it do, and why (free text)? Question: does the lens make the flame brighter, or make it look bigger from the slit?

## Testing Decisions

A good test checks behaviour through a public seam, not internals. There are three seams, agreed with the instructor: the same three used for Tunnelling and Electron Diffraction. No new ones are needed.

1. **The engine, with node:test.** Prior art: the Aether and Rutherford engine tests, and the Vernier reading tests.
   - **Focus:**
     - the auto-collimation gap is 2δ within 1%, and zero in focus;
     - the image moves with the eye when it is farther away, against it when nearer, and not at all in focus;
     - some settings look sharp but show parallax;
     - with the telescope off, removing the collimator's parallax leaves its beam not parallel.
   - **Squaring:**
     - the face tilts always add to zero;
     - the reference table is reproduced;
     - correcting only at the table leaves the telescope's tilt unchanged;
     - one matched face with a tilted telescope does not count as square.
   - **Divided circle:**
     - the manual's two examples;
     - every minute of a degree breaks down to one matching line;
     - the same seed and draw give the same problem;
     - ±1′ passes, 2′ fails, and 30′ off gets its own message;
     - one vernier alone fails an average problem;
     - differences past 360° come out right;
     - badly formed entries, such as 75 minutes, are refused with a message and not counted as tries.
   - **Condenser:**
     - the no-lens values, step 3's values and the table of narrowest lenses above;
     - fill never exceeds 100%;
     - in step 4 the image stays sharp and covers the slit at every lens position;
     - at every lens position, the diameter slider reaches both a lens that is too narrow and one that is wide enough, whatever the dimensions.
2. **Each Activity file, through the runner, with node:test.** Prior art: the Aether Activity tests.
   - Finished States pass every Task, for several seeds.
   - A telescope that is sharp but shows parallax fails, with feedback in words.
   - Task 1.3 fails without a second start.
   - A lens too narrow for its distance fails, and so does a blurred image that fills the collimator lens.
   - No feedback prints a ring position, a tilt or the current circle answer.
   - Saving and restoring a Run keeps its seed.
3. **The pages, one thin Playwright file.** Prior art: the Vernier and Rutherford Standalone specs.
   - Every shipped Mode loads in order.
   - A reload restores the start, the current circle problem and the Log.
   - Check accepts a correct reading and rejects a wrong one.
   - Hiding the rays leaves the instrument drawn.
   - Each Activity page loads and its first Task can be submitted.
   - The Tool joins the display-fit list. The Setup-keys spec covers the contract.

No e2e for optics values or drawing. Those belong to the engine, or to the eye in the mockups. Mockups have no tests.

## Out of Scope

- **Measuring spectral lines, minimum deviation, prism index or dispersion** in the Tool. Those are the bench labs.
- **Diffraction gratings** and their levelling.
- **The camera and Bunsen attachments,** and the comparison prism.
- **The vernier error curve** around the whole circle (the manual's Fig. 10).
- **Squaring with all the real screws,** sideways aim, and centring the telescope on the axis.
- **Cleaning and setting the slit,** and turning it horizontal to align the collimator's height.
- **Simulating lost resolution** when the collimator is underfilled.
- **Lens aberrations** and the change of focal length with colour.
- **Changes to the Vernier Caliper Tool** or the framework.

## Further Notes

- **Implementation order:**
  1. Mockup 1, with the engine's focus part test-first alongside it. Then the Focus and align Mode without squaring.
  2. The Spectrometer setup Activity. **It can be assigned at this point,** once the parallax check below is done.
  3. Mockup 3, the Condenser Mode and its Activity.
  4. Mockup 4, squaring, and its Part.
- **Needed from the instructor. Neither blocks the start:**
  1. *Measurements,* before the Condenser Activity is assigned: the diameters and focal lengths of the collimator and telescope objectives, the usable slit height, the condenser lenses on hand, the tube's bright width and closest distance, and the flame's cone size and safe distance.
  2. *The parallax check,* before the Focus Part is assigned: pull the Cross hairs slightly too far toward the eyepiece and move the eye right. The image should move right against the Cross hairs.
- **A source for the collimator's length:** one [seller's listing](https://www.worthpoint.com/worthopedia/vtge-american-optical-spencer-prism-1854022707) gives the collimator tube as about 6.5 in closed and 9 in extended. The assumed 180 mm fits, but was not measured.
- **Sources.**
  - R. S. Estey, *The Use of the AO Spencer Spectrometer* (American Optical, 1938): [UCSB copy](https://ilg.physics.ucsb.edu/Courses/345/5L/docs/scopeManual.pdf), pp. 8–14 for focusing and the circle. Pages 16–32 are omitted there.
  - Filling a spectrometer: [HORIBA, entrance optics](https://www.horiba.com/gbr/scientific/technologies/spectrometers-and-monochromators/entrance-optics/), and [Berkeley's laser-induced fluorescence lab](https://experimentationlab.berkeley.edu/node/112). Seen as search extracts only. Open both before giving them to students.
