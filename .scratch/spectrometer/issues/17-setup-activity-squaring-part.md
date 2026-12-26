# 17: The setup Activity: Squaring Part

Spec: [spec.md](../spec.md)

**What to build:** Between focusing and reading the circle, a student spends about 8 minutes finding that one matched face proves nothing, then squares the telescope and prism. The setup Activity then takes about 30 minutes.

**Blocked by:** 08 (The setup Activity: Focus Part), 16 (Square the telescope and prism)

**Status:** ready-for-agent

- [ ] The Squaring Part comes after Focus, and before Divided circle if ticket 11 is done.
- [ ] It has the spec's two Tasks: match face 1, predict face 2 and turn to it; then square the telescope.
- [ ] Its Setup starts with the telescope already focused, and names no seed.
- [ ] The first Task's draws make face 2 visibly off once face 1 is matched.
- [ ] The side view is hidden or shown as ticket 04's verdict says.
- [ ] The squaring Task's Condition checks `square`, and its Question asks why one matched face did not prove it.
- [ ] Runner tests: finished States pass for several seeds; one matched face with a tilted telescope fails with useful feedback; no feedback prints a tilt.
- [ ] A Run saved before this Part was added is handled without losing the student's other Parts. If the framework can't do that, note it under Comments and add the Part between terms.
- [ ] The time given for the Activity on its page and in the listings is updated.
- [ ] The e2e test reaches the Part.
