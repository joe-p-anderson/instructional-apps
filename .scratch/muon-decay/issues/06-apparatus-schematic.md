# 06: Fig. 2 apparatus schematic in the Oscilloscope Mode

Spec: .scratch/muon-decay/spec.md

**What to build:** Beside the scope face, the Oscilloscope Mode shows the apparatus as in the paper's Fig. 2. The pile has the current number of iron layers, over the scintillator and photomultiplier. The signal splits at A: one branch through the amplifier and discriminator triggers the Tektronix 581 sweep, and the other goes down the delay cable to the vertical input. The camera faces the scope, and the counting photomultiplier behind the mask's slit feeds the register. During an Exposure, each muon flashes the scintillator, pulses run down the chain, and the register counts with the Exposure's counter.

**Blocked by:** 03

**Status:** done

- [ ] The schematic is drawn and placed as the mockup verdict (01) decided, in the app's flat style, in both light and dark themes.
- [ ] The pile on the schematic follows the Mode's iron stepper.
- [ ] During an Exposure animation, each event flashes the scintillator and sends a pulse along both branches. The register shows the same number as the Exposure counter.
- [ ] When nothing is running, the schematic is still and the register shows the last Exposure's total.
- [ ] The Display still never scrolls, and drawn text is at least 13 px.
- [ ] No new e2e. Run the existing suite.

## Comments

- 2026-11-30: resolved on integration branch `muons`, merged at fd7ae72; code-review fixes merged at 439a856 (side layout, no Exposure persistence, per instructor).
