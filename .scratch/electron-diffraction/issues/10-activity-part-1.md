# 10: The Activity, Part 1: Davisson–Germer

Spec: [spec.md](../spec.md)

**What to build:** A student opens the Electron Diffraction Activity, works through the Davisson–Germer Tasks, checks λ from D sin φ against λ from h/√(2meV) at three voltages, and downloads a Report. The Tasks follow the spec's draft; the instructor edits the wording later in the Activity editor.

**Blocked by:** 06 (Collector readings)

**Status:** ready-for-human

- [x] The Activity is a JSON file with a page made from the Activity template, listed on the site index and in the README under PHY 2300.
- [x] Part 1's Tasks: explore the lobe below and above 32 V, then find the peak from the needle, record it and compute λ at 54 V and near 44 V and 65 V.
- [x] The λ answers are State expressions on the live voltage and collector angle: `0.215 * sin(rad(phi))` and `1.226 / sqrt(V)`, in nm.
- [x] Conditions check the voltage, and that the collector is within about 3° of the lobe.
- [x] A registered Condition type that reads the Log checks for a Collector reading with a matching voltage and angle. It does not judge the typed current.
- [x] The nickel azimuth, Sweep azimuth and the azimuth column in the readings are hidden in every Task.
- [x] The layer waves start minimized, since they give away the strongest voltage.
- [ ] Prompts include the 1925 accident and the two Thomsons in a sentence or two each, checked against the sources named in the spec.
- [x] Runner tests: correct answers pass at all three voltages using the engine's lobe angles. A collector off the lobe, or no Collector reading, fails with useful feedback.
- [x] The e2e test loads the page and submits the first Task.

## Comments

**Built (2026-12-15, branch `ed-10-activity-part-1`).** `tools/electron-diffraction/activities/electron-diffraction.{json,html}` (id `electron-diffraction`, title "Electron diffraction"; the page is the template), `tools/electron-diffraction/conditions.js` (registered type `ed-collector-reading`, re-exported from `electron-diffraction.js` as `conditionTypes`), runner tests `tests/unit/electron-diffraction/activity.test.js`, e2e `tests/e2e/electron-diffraction-activity.spec.js`, the page in `display-fit.spec.js`'s ACTIVITIES, and listings in `index.html` and `README.md` (PHY 2300 Activities).

**Decisions.**
- Part 1 is one Part (`davisson-germer`) with Tasks `explore`, `lambda-54`, `lambda-44`, `lambda-65`; ticket 11 appends Parts `transmission` and `tem` after it. Setup `{ V: 28, phi: 60, azimuth: 0, sweepFrom: 20, sweepTo: 90 }`: below the threshold, at the preset azimuth.
- `explore` is recorded, not judged (one text Question on the lobe's angle; 0 points). Each λ Task is 2 points, with a Hint after 2 failed Attempts.
- λ Condition (encoded): V within 0.5 V of 54, or within 2 V of 44 or 65 ("near"); φ within 3° of `deg(asin(min(1, 1.226 / sqrt(V) / 0.215)))` with targetLabel "the collector on the lobe, within about 3° of the needle's peak" (the `min(1, …)` keeps the key finite below 32 V, so the Activity editor's live result doesn't say "Can't judge" at the Setup); and `{ type: 'ed-collector-reading' }`: a Collector reading in the Log at the State's V (exactly) and φ (±0.5°). The current is never judged. Its feedback names the student's own V and φ, not a key.
- λ Questions: `0.215 * sin(rad(phi))` and `1.226 / sqrt(V)`, nm, relTol 2 %.
- Azimuth column: new Control `azimuthColumn` (in `layers.js` STANDALONE_ONLY) hides the readings table's azimuth column and leaves it out of Copy CSV (`readingsCsv(readings, { azimuth: false })`, unit-tested). The Log still stores each reading's azimuth (always 0 here). Every Task hides `azimuth`, `azimuthSweep`, `azimuthColumn` explicitly, so reordering Tasks in the editor keeps them hidden.
- Layer waves: not hidden; they start minimized because the Activity doesn't pass `wavesOpen` (e2e checks `aria-expanded="false"`).
- The Thomsons are in the last Part 1 Task (near 65 V), pointing ahead to Part 2. Ticket 11 may move that paragraph into Part 2's first Task.

**History check (prompts).**
- *The 1925 accident:* checked against R. K. Gehrenbeck, *Physics Today* **31**(1), 34 (1978) (full text of the PDF): a cracked trap and a badly oxidized target on 5 February 1925; the oxide reduced by prolonged heating in vacuum and hydrogen; back in operation 6 April; unprecedented results in mid-May 1925; the target had formed about ten crystal facets. The prompt says exactly this. Gehrenbeck says "cracked trap", not the often-told "exploding liquid-air bottle", so the prompt avoids the bottle.
- *The two Thomsons:* Gehrenbeck gives "J.J.'s son, G.P. Thomson", whose and Andrew Reid's first note appeared in *Nature* a month after Davisson and Germer's, and the shared 1937 Nobel Prize. Thomson and Reid, *Nature* **119**, 890 (1927) (abstract and first lines only, via search results): cathode rays through a celluloid film about 3 × 10⁻⁶ cm thick onto a plate 10 cm away; University of Aberdeen. J. J. Thomson's 1897 cathode-ray particles and 1906 prize: nobelprize.org's facts page, via search results only (the site refused a direct fetch).
- *Not checked:* the originals of Davisson and Germer (*Phys. Rev.* **30**, 705; *Nature* **119**, 558) and the full Thomson–Reid letter. So the "checked against sources" box is left unticked for the instructor to confirm.

**Remaining:** the instructor's check of the history prompts against the originals (above). Everything else is done.
