# 02: UI mockup of the Linac Mode

Spec: .scratch/accelerators/spec.md (vocabulary from GLOSSARY.md; respects ADRs 0002–0003).

**What to build:** A throwaway, clickable mockup of the Linac Mode, built before any of that Mode's engine or Tool code. Its physics is rough (placeholder curves and motion), and it uses the v1 theme so it looks like the site. The instructor uses it to settle the layout and the interaction. It may offer two or three variants via `?variant=` and ← →.

**Questions it should settle:** how the drift-tube diagram shows a long machine (zoom, a compressed scale, or a scrolling window that follows the particle); where the K and φ vs gap plots and the tube table sit; how the Build step and the separate running V and f sliders read (design versus running); and how gap polarity and the particle's arrival at a wrong-polarity gap are shown.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] The mockup shows the shared particle picker, the Relativity toggle (off by default), the v > c badge and, where relevant, the time Controls (Play / Pause / Reset, speed, Run to end) in the `side` layout
- [ ] Every Display listed for the Linac Mode in the spec appears, with stand-in data that moves when the Controls change
- [ ] The Displays don't scroll at 1366×768, and drawn text is at least 13 px
- [ ] The mockup is marked as a prototype and is not linked from any listing
- [ ] The instructor has reviewed and approved it; the verdict is recorded under `## Answer` here, and any changes are written back into the spec
- [ ] After approval, the prototype moves to the throwaway branch `prototype/accelerators-linac` and is deleted from `accelerators`
