# 14: EBSD Mode

Spec: [spec.md](../spec.md)

**What to build:** In Standalone mode, a student clicks grains in an orientation map of nickel, sees each grain's Kikuchi bands, and raises the voltage to narrow them. The layout follows ticket 04's verdict.

**Blocked by:** 04 (Mockup: EBSD Mode), 05 (The nickel lobe)

**Status:** wontfix

- [ ] The orientation map is coloured by grain orientation, and grains can be picked by mouse or keyboard.
- [ ] Each grain shows its {111}, {200}, {220} and {311} bands on a flat screen.
- [ ] The voltage runs 10–30 kV, and the bands narrow as it rises.
- [ ] One line says the electrons first scatter inside the crystal. The page goes no further into why bands form.
- [ ] Engine tests: band widths match 2θ and shrink with voltage ({111} is about 2.4° at 20 kV), and a known orientation puts a known zone axis at the screen's centre.
- [ ] State publishes the voltage, the grain and the band switches, and a share link restores them.
- [ ] EBSD is the last Mode tab, and the e2e test loads it.

## Answer

**Dropped (2026-12-15),** with the EBSD Mode itself. See ticket 04.
