# 07: Live view

Spec: .scratch/muon-decay/spec.md

**What to build:** Before taking an Exposure, the student watches the scope live: traces from muons crossing the scintillator, nearly all single through-going pulses (Fig. 4a), with an occasional decay double pulse (Fig. 4b). A "Mask on" toggle previews the masked Fig. 4(c) view the Exposure records. The schematic animates with each trace.

**Blocked by:** 06 (both change how the schematic animates)

**Status:** done

- [ ] Pace, persistence and the mask preview follow the mockup verdict (01). The spec's Live view section is updated if the verdict changed anything.
- [ ] Trace rates and decay times come from the engine for the current Site and iron, so a decay double pulse shows up about as often as the Exposure rate implies.
- [ ] The live view stops while an Exposure runs and doesn't add to any counter or Exposure.
- [ ] The schematic flashes and pulses with each live trace, as in 06.
- [ ] The live view pauses when its tab is hidden, and doesn't run the CPU hot when idle.
- [ ] Node test: the engine's live trace stream, with an injected random source, has the stated through-going rate and decay fraction.
- [ ] No new e2e. Run the existing suite.

## Comments

- 2026-11-30: resolved on integration branch `muons`, merged at e19a0ae; code-review fixes merged at 439a856 (side layout, no Exposure persistence, per instructor).
