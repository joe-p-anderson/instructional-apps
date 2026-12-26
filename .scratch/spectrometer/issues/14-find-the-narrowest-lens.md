# 14: Find the narrowest lens

Spec: [spec.md](../spec.md)

**What to build:** A student changes the condenser's diameter and finds the narrowest one that fills the collimator lens, then moves the lens and finds it again. By comparing width ÷ distance on the two sides of the slit, they find the rule themselves. The layout follows [ticket 03's Answer](03-mockup-condenser.md).

**Blocked by:** 13 (Put the flame's image on the slit)

**Status:** ready-for-agent

- [x] The Lens width step has two sliders: lens diameter, 10 to 50 mm, and lens to slit, 120 to 350 mm. The focal length is 75 mm.
- [x] The flame follows the lens to keep the image sharp, and the page says so.
- [x] The rulers and both widths can be read on the two sides of the slit, so width ÷ distance can be compared. The page doesn't state the rule.
- [x] The rays start off in this step, and there is no Check.
- [x] A cone wider than the collimator accepts is drawn spilling past its lens.
- [x] Engine tests: the spec's table of narrowest lenses, both by the wedge and to 90% fill.
- [x] Engine tests: the image stays sharp and covers the slit at every lens position, and at every position the slider reaches both a lens that is too narrow and one that is wide enough.
- [x] State publishes `lensDiameter`, `lensPosition` and `lensWidth` ("too narrow", "just wide enough" or "wider than needed"). "Just wide enough" allows for the 1 to 2 mm between the wedge and the full trace, so a student who follows either picture is right.
- [x] A share link and a reload restore the Setup.
- [x] The e2e test opens the step and changes the diameter.

## Comments

**2026-12-26, built.** For ticket 15:

- **State:** `step` is `lensWidth` here. `lensDiameter`, `lensPosition` and `lensWidth` are published whichever step is shown, and start at 15 mm, 220 mm and "too narrow". The Condenser step keeps its own `lens`.
- **Use `lensWidth` for the Task's Condition, not `collimatorLens`.** A lens that reaches the wedge's edges near the slit is "just wide enough" though the full trace makes it a little short of 90%, so `collimatorLens` can still be "not filled".
- **Two distances:** one State holds one distance, so the Task must be split in two, each with a range on `lensPosition` beside `lensWidth`. The two ranges must not overlap. A range's bounds appear in a missed Condition's feedback, so the prompt should ask for the same distances.
- **Fixing the step:** Tasks can lock Controls but not set them, and the whole Part has one Setup. Each Task needs a Condition on `step`, and a Task that locks `step` leaves the student where they are.
- **Check** is hidden by this step itself. The Control `check` still exists, so a Task can hide it for every step.
- **The rays are now kept for each step.** `serialize()` holds `rays: { tube, flame, condenser, lensWidth }`; the old single boolean is ignored.

**"Just wide enough"** runs from the narrower to the wider of the wedge's whole-millimetre lens and the 90% one: 17 to 19 mm at 120 mm, 25 to 27 at 180, 31 to 32 at 220, only 42 at 300. Far out the wedge is the stricter by 1 mm (48 to 49 at 350).

**Added to the mockup's words:** the collimator lens counts as filled even while its top and bottom edges look a little dim. The dimness goes only at 27 mm with the lens at 120 mm, 37 at 180, and beyond 50 mm from about 260 mm out, so a student waiting for an even picture would pass the narrowest lens.
