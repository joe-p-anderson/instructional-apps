# 17: The setup Activity: Squaring Part

Spec: [spec.md](../spec.md)

**What to build:** After focusing, a student spends about 8 minutes finding that one matched face proves nothing, then squares the telescope and prism. The setup Activity then takes about 20 minutes.

**Blocked by:** 08 (The setup Activity: Focus Part), 16 (Square the telescope and prism)

**Status:** resolved

- [x] The Squaring Part comes after Focus.
- [x] It has the spec's two Tasks: match face 1, predict face 2 and turn to it; then square the telescope.
- [x] Its Setup starts with the telescope already focused, and names no seed.
- [x] The first Task's draws make face 2 visibly off once face 1 is matched.
- [x] The side view is hidden or shown as ticket 04's verdict says.
- [x] The squaring Task's Condition checks `square`, and its Question asks why one matched face did not prove it.
- [x] Runner tests: finished States pass for several seeds; one matched face with a tilted telescope fails with useful feedback; no feedback prints a tilt.
- [x] A Run saved before this Part was added is handled without losing the student's other Parts. If the framework can't do that, note it under Comments and add the Part between terms.
- [x] The time given for the Activity on its page and in the listings is updated.
- [x] The e2e test reaches the Part.

## Comments

**2026-12-26, built.** Part 2 of `tools/spectrometer/activities/spectrometer-setup.json`: two Tasks, 4 points, so the Activity has six Tasks and 11 points.

- **A Run saved before this Part existed needs nothing special.** The runner restores the Parts it finds in the save and leaves a new Part at its Setup, so the student keeps the Focus Part and gets a fresh Squaring Part, whose start is then saved. Tested through the runner and on the page. One limit: a student who had already finished the old Activity doesn't get the "Activity complete" dialog a second time. The header's Download button still changes when the new Part is done.
- **Starts are drawn more strictly.** In nearly half the old draws, matching face 1 with some mix of both screws also brought face 2 close to the cross hairs. Those are now drawn again (`starts.js`), so face 2 is about 12′ or more off for any split between the screws. The prompt also asks for one screw only. Seeds keep their focus starts, but some have new tilts.
- **The prediction is a text Question,** recorded and not judged, with 1 point for writing one. The framework can't make a student write it before turning, so the prompt asks, and a blank one passes without the point.
- **How the first Task knows that face 1 was matched:** no State remembers an earlier face, so its Condition checks that the tilts of the telescope and face 1 cancel, using an expression for the target. The feedback names the face and prints no tilt.
- **Check is hidden in the first Task,** because at a matched face it says that one face proves nothing. It is open in the second.
- **Side view:** the tilts start hidden, with the toggle there in both Tasks (ticket 04).
- **The Hint of the squaring Task waits for two misses,** because it suggests sharing each correction between the screws. It doesn't say "half". So a first wrong choice gets only "Not quite".
- **New start** is locked in the first Task and open in the second, where it draws new tilts.
- **The telescope's hinge was confirmed from photos of the instrument** (2026-12-30, ticket 16). Nothing in this Part says which way a screw moves the reflection.
