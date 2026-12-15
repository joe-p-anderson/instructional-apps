# 11: The Activity, Parts 2 and 3: the complete core station

Spec: [spec.md](../spec.md)

**What to build:** A student finishes the whole 25–30 minute station: after Davisson–Germer, they turn spots into rings, find which planes make them, and see a microscope image built from diffracted beams. It works before or after their turn at the tube.

**Blocked by:** 08 (Spots become rings), 09 (The TEM image and its aperture), 10 (The Activity, Part 1)

**Status:** ready-for-human

- [x] Part 2's Tasks: compare inner and outer spots, rotate one Flake then go to 1000, raise the voltage, and tell θ from 2θ in the side view.
- [x] Part 3's Tasks: compare image and diffraction pattern with the central beam only, then admit (10) and (11).
- [x] Part 3 has a Question on which spots in the + (10) image are the atoms, checked with **Show atoms**. (The atoms are dark; the bright dots are the empty hexagon centres.)
- [x] No prompt, Question or feedback assumes the student has used the tube, or gives away its result.
- [x] Part 3's prompt includes Ruska's worry about de Broglie's wavelength, checked against the Nobel lecture.
- [x] Runner tests: a correct run of all three Parts passes, and wrong answers get useful feedback.
- [x] The Report carries all three Parts and the Collector readings.
- [ ] The instructor works through the Activity and records the time taken and any cuts under Comments. If it runs long, drop 44 V or 65 V first.

## Comments

**Built (2026-12-15, branch `ed-11-activity-parts-2-and-3`).** Parts `transmission` and `tem` appended to `tools/electron-diffraction/activities/electron-diffraction.json`; runner tests in `tests/unit/electron-diffraction/activity.test.js`; e2e for both Parts' first Tasks in `tests/e2e/electron-diffraction-activity.spec.js`.

**Decisions.**
- Part 2, Setup `{ V: 3, rotation: 0, flakes: 1, reflection: '10', spot: 0 }`. Tasks: `planes` (judged: reflection is (11); choice: which spot has the closer planes), `rings` (judged: 1000 Flakes; choice: why rings), `voltage` (judged: 1000 Flakes and V above 4.45 kV; choice: what happens, and why), `side` (choice only: θ or 2θ). Turning the Flake through a full turn isn't judged: no State shows it.
- Part 3, Setup: the Central beam only preset (`apertureRadius` 6.4, centred). Tasks: `central` (judged: Central beam only; choice: what the image shows), `admit-10` (judged: + (10) and Show atoms on, so the student checks before Submitting; choice: where the atoms are, the answer is "in the dark places between the bright dots"), `admit-11` (judged: + (11); choice: what the lens must collect to show a set of planes). The aperture Conditions check the centre r (0) and the radius, so they will still hold once ticket 12 adds the manual aperture.
- Every Task is 2 points with a choice Question; a Hint follows the first miss and steers without naming the answer (the test checks that no Hint contains the correct choice's text). Choice keys and Conditions are encoded; Condition feedback uses targetLabels naming the preset or the spot ("need the + (10) preset", "need a spot in the second ring, (11), picked"), never a radius.
- The two Thomsons moved from Part 1's last Task into Part 2's first, as ticket 10 suggested (Part 1's λ near 65 V prompt now just asks whether the two values agree).
- Before or after the tube: Parts 2 and 3 open at their first Task regardless of Part 1 (tested). A test checks that no Part 2 or 3 prompt, Question, choice or Hint mentions the tube, the bench, ring diameters, or any length in pm, mm or cm.
- Hiding Standalone-only features: `layers.js` now has `STANDALONE_ONLY.transmission = []` and `STANDALONE_ONLY.tem = []`. The runner throws on unknown Control ids, so ids that don't exist yet can't go in hide lists. Instead, the test requires every Task of each Part to hide every id in `STANDALONE_ONLY[part.mode]`. When tickets 12 and 13 add TEM's ids to `STANDALONE_ONLY.tem`, the test fails until each TEM Task's `hide` lists them by name.
- The Report: a runner test passes all three Parts and checks that the Report has all three Parts and Part 1's Log (fields and three Collector readings). Transmission and TEM have no Log.

**Ruska's worry (checked).** The prompt says: in 1931 Ruska and Max Knoll in Berlin were building the first electron microscope; when Ruska first heard of de Broglie's waves that summer he was "very disappointed" that the resolution would again be limited by a wavelength, and was heartened at once when de Broglie's equation showed the waves must be about five orders of magnitude shorter than light's; he shared the 1986 Nobel Prize. Checked against the full text of his Nobel lecture (8 December 1986), as reprinted in *Bioscience Reports* **7**(8), 607 (1987) (PDF from iubemcenter.indiana.edu; nobelprize.org refused the direct fetch). The lecture's words: "When I first heard of it in summer 1931, I was very much disappointed that even for electron microscopy the resolution should be limited again by a wavelength … I was immediately heartened, though, when with the aid of the de Broglie equation I became satisfied that these waves must be around five orders of magnitude shorter in length than light waves." Knoll is his co-author (Knoll and Ruska, *Z. Phys.* **78**, 318 (1932)). The spec's history note says "summer"; the lecture gives 1931, not 1932.

**Remaining:** the instructor works through the whole Activity and records the time taken and any cuts here (if it runs long, drop 44 V or 65 V first).
