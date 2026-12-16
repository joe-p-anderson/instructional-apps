# 11: Compare isotopes

Spec: [spec.md](../spec.md)

**What to build:** A student sees every isotope's half-life against its alpha energy, measured beside predicted, and finds that a factor of about two in energy changes the half-life by about 24 orders of magnitude. Standalone mode only. The layout follows [ticket 09's verdict](09-mockup-alpha-decay.md).

**Blocked by:** 10 (One isotope's half-life)

**Status:** ready-for-agent

- [ ] A Display tab plots log half-life against alpha energy, with measured and predicted points told apart by more than colour.
- [ ] The isotope picked in the Mode is marked on the plot.
- [ ] The isotope list and the 1/√energy axis follow ticket 09's verdict. Data for any added isotopes comes from NNDC.
- [ ] If ticket 09 keeps the nuclear radius as a Control, changing it moves every predicted point and no measured one.
- [ ] Engine tests: the plotted predictions equal the ones shown for each isotope on its own, at the same radius and number of slices.
- [ ] The plot is readable at 1280 × 800 and 390 × 812.
- [ ] The e2e test opens the tab.
