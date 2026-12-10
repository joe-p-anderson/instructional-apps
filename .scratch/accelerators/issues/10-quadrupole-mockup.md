# 10: UI mockup of the Quadrupole Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Quadrupole Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** whether the x–y cross-section sits beside or above the z side view; whether the Gaussian cloud is stepped (quad 1, quad 2) or animated through; how the single / pair lattice and the spacing d are chosen; and how the overall focal point and the 1/f = d/f² comparison are marked.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [ ] Every Display listed for the Quadrupole Mode in the spec appears, with stand-in data that moves when the Controls change
- [ ] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [ ] The mockup is marked as a prototype and is not linked from any listing
- [ ] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [ ] After approval, the prototype moves to the throwaway branch `prototype/accelerators-quadrupole` and is deleted from `accelerators`
