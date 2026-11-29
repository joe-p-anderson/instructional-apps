# 06: Junction at equilibrium: the stack

**What to build:** Junction Mode shows a symmetric p–n junction, already joined, at zero bias.

- **The stack:** a vertical stack sharing one x-axis, with depletion-edge guides through all of it:
  1. band diagram;
  2. real-space row (reused from ticket 04): ions plus a per-x carrier wash, no carrier marks; feed it the junction profile through `sample(x)` so the depletion region shows ions with no wash behind them;
  3. ρ(x);
  4. E(x).
- **What it shows:**
  - E_F is a flat water table and the bands bend.
  - Fullness varies with position: an electron puddle on the n side, missing liquid (holes) on the p side, and a middle that is dry above and full below, with no ripples in either band.
  - The real-space row shows ions with no partner in the depletion region.
  - Two opposing flow arrows across the junction (climbers n → p, rollers p → n) are equal in width.
  - A one-line note says the bent band edge already is the potential, in electron-energy units. No V(x) plot is drawn.
- **Shared Controls:** the Water/Textbook toggle and pause work here, with the same ids as in Bulk Mode.
- **Doping:** fixed and symmetric.
- **Region model:** the engine's junction is built from a composable description of regions (doping type and extent) and contacts, so that a later n–p–n BJT Mode is an extension, not a rewrite.

See [spec](../spec.md): Junction Mode, The band engine (Junction profile, Flows, BJT readiness).

**Blocked by:** 04 (Bulk doping and the real-space row).

**Status:** resolved

- [x] The engine's junction profile at V = 0 returns E_c(x), E_v(x), the depletion edges and width, the electron and hole densities, ρ(x), E(x), and the climber and roller flows. Unit tests check:
  - E_F is flat;
  - the barrier height equals V_bi;
  - ∫ρ dx = 0;
  - E(x) is zero outside the depletion edges and peaks at the junction;
  - the bend is consistent with E(x);
  - the climber and roller flows are equal.
- [x] The junction is defined from a list of regions and contacts, not a hard-coded two-sided shape.
- [x] The Display stacks the band diagram, the real-space row, ρ(x) and E(x) on one x-axis, with depletion-edge guides. The stack never scrolls and passes display-fit. Declare `minDisplayWidth` if it needs one.
- [x] In the depletion region the conduction band shows no liquid and the valence band shows no missing layer, so there are no ripples. The real-space row shows unpartnered ions there.
- [x] Two opposing flow arrows of equal width are drawn at equilibrium.
- [x] The Water/Textbook toggle keeps the geometry identical in Junction Mode. An e2e test asserts this.
- [x] The State publishes the depletion width and edges, the barrier height, and the climber, roller and net flows.

## Comments

Done on branch `semiconductors` (53f3789, then 17ff136 and f5b3ed4 from the checkpoint-1 iteration). Changes from the wording above: the film is drawn smoothly per x from n(x), p(x) on Bulk's log scale (no hard cut at the depletion edges); ρ and E come from a self-consistent 1D Poisson–Boltzmann solve (Newton + tridiagonal, 401 points), depletion edge = majority density at half the net doping; interior contacts set a region's majority quasi-Fermi level, keeping the region model open for a BJT. The Tool's maxDisplayWidth is 900.
