# 02: Mockup: Divided circle Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Divided circle Mode looks and behaves before it is built. Start from the spec's sections "Mockup 2: Divided circle", "Divided circle Mode" and "Engine: divided circle". It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** wontfix

- [x] The circle is marked in half degrees and the vernier 0′ to 30′ in 1′ steps, 30 divisions covering 29, with a few extra lines past each end. Exactly one vernier line matches.
- [x] A small picture from above shows the telescope, the circle and the two verniers.
- [x] The three exercises work: Reading, Average of two opposite verniers, and Angle, including pairs that pass 360°.
- [x] Students type degrees and minutes, then Check. ±1′ is correct. A slip of 30′, one vernier given for an average, and a missed 360° each get their own message.
- [x] A miss or Show answer gives the breakdown with the half-degree mark and the matching lines highlighted. Next gives a new problem.
- [ ] The instructor can judge whether the scales can be read to 1′ on a laptop and on a phone.
- [x] Every variant in the spec's open-points table can be switched on the page.
- [x] Exaggerations, simplifications and assumed dimensions are marked on the page.
- [x] Every Control works from the keyboard.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/spectrometer-circle`, not merged into the Tool.
- [ ] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match before its build tickets start.

## Prototype

Branch `prototype/spectrometer-circle`, commit `2c01a82`, file `tools/spectrometer/prototype-circle.html`. `&exercise=reading|average|angle`, `&seed=` and `&draw=` link a problem, `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge, with buttons for the special cases.

| Open point | Variants (* = shown first) |
|---|---|
| Magnifier | `magnifier=a` close-ups only, `b`* whole circle with close-ups |
| Off-centre error | `offcentre=a` life-size, 1′, `b`* 3′ to 5′, marked |
| Scale curvature | `curve=a`* curved, `b` straight |
| Sliding magnifying glass (added) | `glass=1`* on, `0` off. Without it, neighbouring lines miss by only about 0.3 px on a phone |
| Tolerance on an angle (added) | `tolerance=1`* ±1′, `2` ±2′ |

When several messages could apply, a method mistake (one vernier used, 360° missed) is named before a 30′ slip. A 30′ slip is 29′ to 31′ off.

## Gaps found in the spec

1. **"One matching line" isn't always true.** At a remainder of 0 both end lines match, and with 3 extra lines past each end, remainders 1–3 and 27–29 also match an extra line: 7 readings in 30. The extra lines are drawn shorter and unnumbered.
2. **±1′ on an angle conflicts with user story 22.** Two readings each 1′ off, in opposite directions, give a difference 2′ off, which is marked wrong. `tolerance` is there to decide this.
3. **State has no count of correct angles that passed 360°,** but the Activity asks for at least one.
4. **A life-size off-centre error must round to 1′,** and then one vernier alone passes as an average.
5. **Assumed, not checked against the manual's Fig. 11 or the instrument:** the numbers run clockwise, degrees are numbered every 5° (every 1° under the magnifier), and the telescope carries the verniers. The page states the last as fact.
6. **The off-centre picture may give away** the Activity's Question on why averaging works.

## Comments

**2026-12-26:** `wontfix`. The instructor decided that the divided circle will not be included as a Mode. See the scope change at the top of the spec.
