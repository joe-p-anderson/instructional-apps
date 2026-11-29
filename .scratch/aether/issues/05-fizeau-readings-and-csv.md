# 05: Fizeau readings and Copy CSV

Spec: .scratch/aether/spec.md (vocabulary from GLOSSARY.md plus **Model**; builds on framework v1, Spec 0001; respects ADRs 0002 and 0005).

**What to build:** The student takes Fizeau readings the way Fizeau did:

1. set a water speed and turn the drum to put the crosshair on a bright fringe;
2. press Reverse flow, which locks that first reading as a dashed crosshair and a drum mark;
3. follow the fringe as it slides, and turn the drum onto it again;
4. press Record, which stores the shift on reversal as a point on the ΔN_rev-vs-v plot and a row in a small readings table.

Readings scatter as real readings do. Copy CSV puts the readings on the clipboard for fitting on paper.

**Blocked by:** 04

**Status:** resolved

- [x] The engine gives a noisy reading: the nature value (the Lorentz/Einstein row) plus Gaussian noise with the Setup σ. The random source can be injected. Fresh noise is drawn on each flow reversal, never seeded per Run.
- [x] Reverse flow does four things in order: it locks the current micrometer reading as the first placement, flips the flow, draws fresh noise, and animates the fringes to their new position.
- [x] The first placement stays drawn as a dashed crosshair and a drum mark.
- [x] Record is enabled only once the fringes have settled on the opposite flow direction. It stores (reading on flow +) − (reading on flow −) at the current v and clears the first placement. Changing the speed also clears it.
- [x] Recorded points appear on the plot, with a small readings table under it.
- [x] Copy CSV follows the least-squares Tool's clipboard pattern, including its textarea fallback. The text has a short header with L, λ and n, then the columns v (m/s) and ΔN_rev (fringes).
- [x] Readings are not State. State publishes only the reading count, so Report snapshots don't carry the data.
- [x] Noise σ is a Setup value with a roughly historical default.
- [x] Node tests:
  - noisy readings with an injected source are reproducible;
  - their scatter matches σ over many draws;
  - the Fizeau CSV text has the stated header and columns.
- [x] No new e2e file. The Standalone e2e in 09 covers one reading and Copy CSV.

## Comments

Done on branch `aether` (merge 5e2f98e); code-review fixes in merge `aether-review`.
