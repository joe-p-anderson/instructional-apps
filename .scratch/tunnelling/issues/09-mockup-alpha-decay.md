# 09: Mockup: Alpha decay Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Alpha decay Mode looks and behaves before it is built. Start from the spec's wireframe "Mockup 3: Alpha decay". Nuclear data can be approximate. It is not part of the Tool and does not ship.

**Blocked by:** None. Nothing depends on it except tickets 10 and 11, so leave it until ticket 08 is done and the lab can run.

**Status:** ready-for-human

- [x] Picking an isotope draws its Coulomb barrier, the alpha's energy line and the slices.
- [x] T, hits per second, and the predicted and measured half-lives update with the isotope.
- [x] A second Display tab plots half-life against energy, with measured and predicted points.
- [x] Every variant in the spec's open-points table can be switched on the page: nuclear radius, slices, comparison axis and number of isotopes.
- [ ] The instructor can judge whether the slices read as many thin barriers like the one in the first Mode.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/tunnelling-alpha-decay`, not merged into the Tool.
- [ ] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode and tickets 10 and 11 are updated to match.

## Prototype

Built early, at the instructor's request. Branch `prototype/tunnelling-alpha-decay`, commit `b6a9037`, file `tools/tunnelling/prototype-alpha-decay.html`. `&iso=U-238` picks an isotope, `&tab=all` opens the second tab, `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge.

| Open point | Variants (* = shown first) |
|---|---|
| Nuclear radius | `radius=A` fixed at 1.2 fm, `B`* a Control, 1.1–1.3 fm |
| Slices | `slices=A`* 5 to 50, `B` fixed at 20 |
| Comparison axis | `axis=A` energy, `B` 1/√energy, `C`* energy with a switch |
| Number of isotopes | `set=A` five, `B`* fifteen |
| Transmission after each slice (added) | `strip=A` none, `B`* shown |

All Q values and half-lives are from memory. Ticket 10 still needs the NNDC values.

## Gaps found in the spec

1. **"Alpha energy" is really the decay energy Q.** The alpha carries about 98% of it. The wording needs a decision.
2. **Five slices is too few for the 20% claim:** T for Th-232 is 1.9 times too large. Ten is fine.
3. **The r₀ Control moves half-lives by a factor of about 190 to 570** from end to end. At 1.3 fm, Po-210 is about 670 times too short, outside the page's "factor of 10 to 100".
4. **1/√energy is nearly straight only within one element.** Fifteen isotopes make a band.
