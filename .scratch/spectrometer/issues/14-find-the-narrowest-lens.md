# 14: Find the narrowest lens

Spec: [spec.md](../spec.md)

**What to build:** A student changes the condenser's diameter and finds the narrowest one that fills the collimator lens, then moves the lens and finds it again. By comparing width ÷ distance on the two sides of the slit, they find the rule themselves. The layout follows [ticket 03's Answer](03-mockup-condenser.md).

**Blocked by:** 13 (Put the flame's image on the slit)

**Status:** ready-for-agent

- [ ] The Lens width step has two sliders: lens diameter, 10 to 50 mm, and lens to slit, 120 to 350 mm. The focal length is 75 mm.
- [ ] The flame follows the lens to keep the image sharp, and the page says so.
- [ ] The rulers and both widths can be read on the two sides of the slit, so width ÷ distance can be compared. The page doesn't state the rule.
- [ ] The rays start off in this step, and there is no Check.
- [ ] A cone wider than the collimator accepts is drawn spilling past its lens.
- [ ] Engine tests: the spec's table of narrowest lenses, both by the wedge and to 90% fill.
- [ ] Engine tests: the image stays sharp and covers the slit at every lens position, and at every position the slider reaches both a lens that is too narrow and one that is wide enough.
- [ ] State publishes `lensDiameter`, `lensPosition` and `lensWidth` ("too narrow", "just wide enough" or "wider than needed"). "Just wide enough" allows for the 1 to 2 mm between the wedge and the full trace, so a student who follows either picture is right.
- [ ] A share link and a reload restore the Setup.
- [ ] The e2e test opens the step and changes the diameter.
