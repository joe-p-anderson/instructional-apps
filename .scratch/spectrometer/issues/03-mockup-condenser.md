# 03: Mockup: Condenser Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Condenser Mode looks and behaves before it is built. Start from the spec's wireframe "Mockup 3: Condenser" and its sections "Condenser Mode" and "Engine: condenser". It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The rail shows source, lens, slit and collimator lens with rays, and the source and lens slide within their limits.
- [x] Both checks are always visible: the light on the slit, and the collimator lens seen through the open slit with its lit part.
- [x] Tube or flame, and no lens or any lens in the kit.
- [x] Fill and cover come from back-tracing, and are compared with the spec's no-lens values and kit table. Any disagreement is recorded below.
- [x] Moving the lens toward the slit widens the cone and shrinks the image.
- [x] Nothing on the page suggests that a lens makes the source brighter.
- [x] The instructor can judge whether choosing a lens from the kit is a real decision. Judged unclear, and replaced by a lens diameter slider.
- [x] Every variant in the spec's open-points table can be switched on the page.
- [x] Exaggerations, simplifications and assumed dimensions are marked on the page.
- [x] Every Control works from the keyboard.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/spectrometer-condenser`, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match before its build tickets start.

## Answer (2026-12-26)

**Approved by the instructor.** The final mockup is commit `05650ef` on `prototype/spectrometer-condenser`, file `tools/spectrometer/prototype-condenser.html`. The spec's "Condenser Mode" describes it. The decisions:

| Open point | Choice |
|---|---|
| Structure | Four steps, all open, each with its goal: Tube, Flame, Condenser, Lens width |
| Choosing a lens | No kit. Step 4 has a lens diameter slider (10 to 50 mm, f = 75 mm), and the flame follows to keep the image sharp. Choosing a focal length is not taught |
| Fill and cover | Pictures only, no percentages |
| Check | In words, in steps 1 to 3. None in step 4 |
| Wedges | The collimator's and the condenser's, each with a toggle under Look. Both start on |
| Rays | A toggle, with both foci marked F in steps 3 and 4. Off at the start in step 4 |
| Collimator's side | A ruler, and its lens labelled "25 mm collimator lens" |
| Flame flicker | Gentle, the default. Not discussed separately |

Still to check at the bench: whether the flame's image is bright and steady enough to focus by eye, whether the fill is easy to see through the slit, and every size.

## Review 1 (2026-12-25)

The instructor reviewed commit `c870889`: too many controls, and goals too vague to act on. Also missing was the step of landing a real image of the flame on the slit. The instructor hasn't tried a condenser at the bench yet, and has several lenses to try, some large.

## Review 2 (2026-12-25)

The instructor reviewed commit `e3e00a5`: everything seems good except step 4, whose goal is still unclear. A real image is easy to make, but which arrangement is wanted is hard to tell, and each takes several moves. The idea is numerical aperture, which is unclear to students who aren't comfortable with ray diagrams. The instructor agreed to the changes below, including that step 4 no longer teaches choosing a focal length.

## Review 3 (2026-12-26)

The instructor reviewed commit `40186c9`: likes the wedge, doesn't like the lens picker and answer checking. Asked for a lens diameter slider, a ruler and a stated size on the collimator's side (the 1/7 is the collimator lens's own width ÷ distance), and a condenser wedge to compare with the collimator's.

## Prototype, fourth version (current)

Branch `prototype/spectrometer-condenser`, commit `05650ef`. Links as for the third version, except that step 4 takes `&width=` (10 to 50 mm) in place of `&lens=`.

- **Step 4, Lens width.** Two sliders: lens diameter and lens to slit. The flame follows, and f = 75 mm. Goal: find the narrowest lens that fills the collimator lens, then move the lens and find it again. The student is asked to compare its width ÷ distance with the collimator lens's (25 ÷ 180 = 1/7.2). No Check in this step.
- **The collimator's side** has a ruler from the slit to 180 mm, and its lens is labelled "25 mm collimator lens".
- **Check in steps 1 to 3** now speaks of width and distance, so it is true with any wedge.

**The wedges, decided by the instructor (2026-12-26):** a toggle for each under Look. Both start on.

- **Collimator's wedge** (yellow, dashed): the light it can accept. Gaps show in red on the condenser.
- **Condenser's wedge** (purple; "Tube's" or "Flame's" in steps 1 and 2): the light it sends through the slit. With this one alone, gaps show in red on the collimator lens. Light past that lens is wasted.
- `&accepts=0` and `&sends=0` hide them.

**Wedge against the full trace.** The wedge runs through the slit's middle. Near the slit, a lens that just touches it leaves the top and bottom of the collimator lens slightly dim, and it takes 1 to 2 mm more width to reach 90%: 19 against 17 mm at 120 mm, 27 against 25 at 180, 32 against 31 at 220. From 260 to 350 mm they agree within 1 mm.

## Prototype, third version (superseded)

Branch `prototype/spectrometer-condenser`, commit `40186c9`. Steps 1 to 3 keep their goals. Links as below, except that `&at=` is for steps 1 and 2 only, `&lens=` is `75-12.5|75-25|75-50`, and `&rays=1` turns the rays on in step 4.

- **The wedge, in every step.** The collimator's cone run back through the slit: the light it can accept. Whatever comes first in it (tube, flame or condenser) must reach both edges. Red shows the gaps.
- **Step 2 is now seen from above,** so the gaps match the narrow strip seen through the slit.
- **Step 4, Lens width.** Three lenses, all f = 75 mm. The student slides the lens, and the flame follows to keep the image sharp. For each lens they answer "Nowhere", "Only near" or "Anywhere", then press Check. Rays start off.

| Lens | Fills the collimator lens (lens 120 to 350 mm from the slit, in 1 mm steps) | Answer |
|---|---|---|
| 75 / 12.5 | Never; best 70% | Nowhere |
| 75 / 25 | 120-171 mm | Only near |
| 75 / 50 | 120-350 mm | Anywhere |

The image covers the slit from 120 mm out, so that is where the lens starts. By the wedge alone, 25 mm would work to 180 mm; the ends of the slit make it 171 mm.

Still to judge: whether the wedge makes sense without the rays, whether step 4's question is clear, and whether it helps that the flame moves by itself.

## Prototype, second version (superseded)

Branch `prototype/spectrometer-condenser`, commit `e3e00a5`, file `tools/spectrometer/prototype-condenser.html`. Links: `&step=1|2|3|4`, `&at=` and `&lensat=` (mm from the slit), `&lens=` (step 4), `&rays=0`, `&flicker=A|B`, `&w=1036` or `&w=420`, and `&note=1` for the list of things to judge, with nine cases to jump to.

| Step | Moves | Goal |
|---|---|---|
| 1. Tube | tube | Fill the collimator lens |
| 2. Flame | flame | Fill as much as it can, and find that it isn't enough |
| 3. Condenser | lens (50/25), with the flame fixed at 225 mm | A sharp image on the slit, tall enough to cover it; then check the fill |
| 4. Choose a lens | lens choice, lens, flame | The same, with any lens in the kit |

**The sharp image is the method and the filled collimator lens is the test.** A blurred image can also fill the lens, and Check says so.

**Definitions chosen.** Sharp: each point of the flame spreads over no more than 1.5 mm on the jaws. Covers: the image is at least 6 mm tall. Filled: all three of the spec's measures at least 90%.

| Lens | Passes step 4? | Flame to slit when it does |
|---|---|---|
| 25 / 12.5 | No: too narrow to fill when the image is tall enough | |
| 50 / 25 | Yes | 194-243 mm |
| 75 / 25 | Yes | 291-331 mm |
| 100 / 25 | Yes | 394-431 mm |
| 100 / 50 | Yes | 394-450 mm |
| 150 / 50 | No: needs 600 mm for a sharp image | |

Step 3 is sharp at 75 mm (image 5 mm, too short) and 150 mm (20 mm, passes from 147 to 152 mm).

Still to judge: the goals, how sharp is sharp, whether the rays help, whether step 4 is a decision or a hunt, and flicker. To check at the bench: whether the image is bright and steady enough to focus by eye, whether the fill is easy to see, and the real sizes.

**The ray diagram.** The instructor found it confusing that the lens foci weren't shown. F now marks both. Three rays leave the flame's tip (parallel to the axis, through the centre, through the near focus), and four from its middle show the cone that fills the collimator lens.

## First version (superseded)

Branch `prototype/spectrometer-condenser`, commit `c870889`, file `tools/spectrometer/prototype-condenser.html`. `&source=tube|flame`, `&at=`, `&lens=none|25-12.5|50-25|75-25|100-25|100-50|150-50` and `&lensat=` (mm from the slit) link a setup, `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge.

| Open point | Variants (* = shown first) |
|---|---|
| Fill and cover | `fill=A` pictures only, `B`* with percentages |
| Flame flicker | `flicker=A` still, `B`* gentle |
| Rays | `rays=A` all, from the source, `B`* those reaching the collimator, the rest faint |
| Collimator lens seen from (added) | `seen=A` the slit's middle, `B`* its middle and its top end |

**Definitions chosen.** Fill, width: the lit fraction of the collimator lens's diameter, seen from the slit's middle. Fill, height: the same vertically, averaged over the 6 mm in use. Slit cover: that average divided by its value at the best-lit point. The lens stays at least 10 mm from the source and the slit, and its holder blocks light passing outside it.

## Against the spec's numbers

Source in 1 mm steps, lens in 0.5 mm steps. Every "works" and "can't work" agrees.

| Case | Spec | Mockup |
|---|---|---|
| Tube at 10 / 20 / 50 mm, width | 100 / 54 / 21% | 100 / 54.0 / 21.6% |
| Flame at 150 mm, width | about 25% | 24.0% |
| 25/12.5 | best 75% | best 77.0% |
| 50/25 | 150–250 mm | 150–258 mm |
| 75/25 | 255–330 mm | 253–332 mm |
| 100/25 | 360–425 mm | 356–432 mm, best 93.4% |
| 100/50 | 355–450 mm | 355–450 mm |
| 150/50 | can't work | can't work, best 32% |

## Gaps found in the spec

1. **Slit cover needs a definition.** As dimmest over brightest instead, 100/25 fails (best 83%) and 50/25 works only to about 228 mm.
2. **A sharp image on the slit isn't always a working setup.** With 50/25 and the flame at 250 mm, the sharp positions are 181 mm (88%) and 69 mm (63%); only 159–171 mm works.
3. **"Moving the lens toward the slit widens the cone but shrinks the image"** compares two focused positions. In between, the image is out of focus.
4. **Width and height behave differently,** so the rail has an Above / Side Control.
5. **Working setups are a small share of all placements:** 100/50 12%, 50/25 7%, 75/25 6%, 100/25 2%. It could feel like a hunt.
6. **The slit picture gets lighter when a lens fills more of the collimator.** That is the likeliest place for a student to read "the lens made it brighter".
