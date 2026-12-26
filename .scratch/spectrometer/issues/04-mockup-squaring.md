# 04: Mockup: Squaring

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how squaring looks and behaves before it is added to the Focus and align Mode. Start from the spec's sections "Mockup 4: Squaring", "Squaring" and "Engine: squaring", and reuse the eyepiece view approved in ticket 01. It is not part of the Tool and does not ship.

**Blocked by:** 01

**Status:** resolved

- [x] Controls for the telescope tilt, the table screw of the face in front, and the face (1, 2 or 3).
- [x] The eyepiece view shows the Reflection above or below the Cross hairs, and a side view exaggerates the tilts and says so.
- [x] One matched face can hide a tilted telescope. Correcting in one place only never works. Half at each converges in two or three trips.
- [x] The page says that small tilts barely change a measured angle.
- [x] Every variant in the spec's open-points table can be switched on the page.
- [x] Exaggerations, simplifications and assumed dimensions are marked on the page.
- [x] Every Control works from the keyboard.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/spectrometer-squaring`, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode is updated to match before its build tickets start.

## Answer (2026-12-26)

**Approved by the instructor.** The final mockup is commit `998ed65` on `prototype/spectrometer-squaring`, file `tools/spectrometer/prototype-squaring.html`. The spec's "Squaring" describes it. The decisions:

| Open point | Choice |
|---|---|
| Side view | Hidden at first, with a toggle. At the bench the tilts can't be seen either |
| Record of faces | None |
| How close is square | Within 2′ |
| Table screws | Three, one under the middle of each face. All three are shown in the view from above, with the one in use highlighted, and the page says that turning one also tilts the other two faces |
| Names | Telescope screw P and table screw O, the manual's letters |
| Telescope | Hinged at the front, with P toward the eyepiece, so raising P lowers the Reflection |
| Wrong strategies | Free adjustment, the default. Not discussed separately |
| Starting tilts | 10′ to 20′ each for the telescope and the table, the default. Not discussed separately |

**From the manual (p. 11):** the prism table has three leveling screws, and the 60° prism is centred with its corners midway between them, which puts one screw under each face. At each face, half the gap is corrected with P and the rest with that face's screw O. Fig. 1 labels only one O.

**At 2′,** correcting half at each squares almost every start in two trips: 2,945 of 3,000, with 19 in one and 36 in three.

Still to check at the bench: that the telescope's hinge is at the front and P toward the eyepiece. This is read from the photo in Fig. 1, not stated in the manual's text.

## Prototype, first version

Commit `7d143a8`. Where this section and the ones below differ from the Answer, the Answer holds. The switch `rec=` is gone, `tol=` now starts at 2, and gap 8 is settled: the letters are O and P.

Branch `prototype/spectrometer-squaring` (from the approved Focus and align mockup, `ff44010`), commit `7d143a8`, file `tools/spectrometer/prototype-squaring.html`. Links: `&seed=`, `&start=`, `&face=1|2|3`, `&t=`, `&p1=` and `&p2=` (tilts in arcminutes; face 3 follows), `&tilts=1` for the side view, `&bar=0`, `&w=1036` or `&w=420`, and `&note=1` for the list of things to judge, with seven cases to jump to and the hidden tilts in the bar at the top. A link doesn't keep the record of arrivals.

Checked at 1280 x 800, 390 x 812 and in the 1036 px frame.

| Open point | Variants (* = shown first) |
|---|---|
| Side view | `side=A` always visible, `B`* hidden at first, with a toggle |
| Record of faces | `rec=A` none, `B` last arrival at each face, `C`* every arrival (added) |
| Wrong strategies | `task=A`* free, `B` a first try with the table screws alone |
| How close is square (added) | `tol=1`*, `2`, `4` arcminutes |

- **Goal shown:** make the Reflection land on the Cross hairs at all three faces, so that turning the table no longer moves it up or down. The page doesn't mention sharing the correction.
- **Place in the Mode:** step 3 of 4, before the collimator. The other steps are drawn but locked.
- **Controls:** face 1, 2 or 3; the telescope screw; the table screw of the face in front. The screws can be dragged on the drawing (160 px a turn), and clicking the view from above turns the table.
- **Turns are counted from when the student came to the face,** so the slider doesn't give away the true zero, but half a correction can be read off.
- **With the side view hidden, the instrument is still drawn,** with its true tilts, which are too small to judge. The toggle draws them 12 times too large and adds the light.
- **Check** never gives a size or direction. After four arrivals it says if only one kind of screw has been turned.

Drawn on assumptions, to check at the bench:

- The telescope is hinged near the eye, with its screw under the front. Raising either screw raises the Reflection.
- Each table screw sits under the middle of a face.
- One turn of either screw is 20′.
- The telescope starts 10′ to 20′ off, and the table leans by 10′ to 20′.

## Against the spec's numbers

| Case | Spec | Mockup |
|---|---|---|
| Half at each from 4′, after trips 1 / 2 / 3 | 0.63 / 0.04 / 0.002′ | 0.625 / 0.045 / 0.002′ |
| All at the table | stays at 4′ | 4.0000′ after 4 trips |
| Angle error, 10′ and 1° opposite ways | about 0.02′ and 0.6′ | 0.017′ and 0.60′ |

Over 3000 starts, exact halves are square within 1′ in 2 trips (34%) or 3 (66%). Shares anywhere from 30% to 70% take 1 to 4 trips. All at the table or all at the telescope never gets there in 8 trips, even at 4′.

## Gaps found in the spec

1. **Starts of 10′ to 30′ can lose the Reflection.** All at the table settles to a gap of 4 times the telescope's tilt at every face. The view reaches about 103′, so from the spec's range about 40% of table-only tries, and 4% of untouched starts, leave the view. The mockup uses 10′ to 20′ and redraws any start that would.
2. **"Last gap seen" must mean the gap on arrival.** After a face is matched, the last gap seen there is zero, which hides the failure. The last arrival alone also doesn't show whether the gaps are shrinking, so variant C keeps them all.
3. **The telescope's tolerance is never the deciding one.** The three gaps add to 6 times its tilt, so gaps within 1′ already put it within 0.5′.
4. **1′ is about 2 px here at 1280 x 800, and 1 px on a phone,** against lines 4 px wide. It can be seen, but it is a fine adjustment: the matching range is 5 slider steps.
5. **A hidden side view leaves the Controls with nothing to point at.** Only the tilts and the light are hidden, as with the rays in the focus steps.
6. **"The table screw for the face in front" keeps sinking or rising if used alone.** The build needs a tilt for each face rather than three screw heights, or the screws run out.
7. **All at the telescope works if the table is already level,** as in the spec's reference case. Starts must tilt both.
8. **The spec gives no letters for these screws,** so the page uses words.

## Rough

- On a phone, the Check message pushes the bottom of the eyepiece view off the screen, and the record is below it.
- The face's lean to the side isn't drawn. The page says so.
