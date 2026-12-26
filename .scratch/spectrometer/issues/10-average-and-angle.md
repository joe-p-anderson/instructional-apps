# 10: Average two verniers, and subtract angles

Spec: [spec.md](../spec.md)

**What to build:** A student reads two opposite verniers on a circle that is slightly off centre and averages them. They then subtract two Circle readings to get the telescope's angle, including pairs that pass 360°. The usual mistakes each get their own message. The layout follows [ticket 02's verdict](02-mockup-divided-circle.md), which overrides anything below that it changes.

**Blocked by:** 09 (Read the circle to 1′)

**Status:** wontfix

- [ ] The Average exercise shows both verniers, one reading high and the other equally low. The size of the off-centre error follows ticket 02's verdict, and the page says if it is exaggerated.
- [ ] Giving one vernier's value for an average says that the other one was not used. Averages accept half minutes.
- [ ] The Angle exercise shows the telescope at two positions. The student types both Circle readings and the difference, and the difference decides.
- [ ] An angle that should have passed 360° says so.
- [ ] When several messages could apply, the mistake in method is named before a 30′ slip.
- [ ] The tolerance on an angle, ±1′ or ±2′, follows ticket 02's verdict. The spec's ±1′ marks a student wrong when two acceptable readings are off in opposite directions.
- [ ] The breakdown, Show answer, Next and the Log work for both exercises.
- [ ] State publishes `offCentre`, the counts of correct averages and angles, and a count of correct angles that passed 360°. The spec lacks that last count, which the Activity needs: add it to the spec's Tool contract.
- [ ] Problems are drawn so that at least one angle problem in every two passes 360°.
- [ ] Engine tests: the two verniers average to the true angle; one vernier alone fails for every off-centre error used in the Activity; 352° 10′ to 14° 25′ is 22° 15′.
- [ ] The e2e test answers one Average problem and one Angle problem.

## Comments

**2026-12-26:** `wontfix`. The instructor decided that the divided circle will not be included as a Mode. See the scope change at the top of the spec.
