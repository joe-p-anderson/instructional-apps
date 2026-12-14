# 13: Tool grid stacks the Controls above the Display on narrow frames

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADRs 0001–0003).

**What to build:** On a narrow frame, a Tool's Controls column moves above its Display, so the Display keeps a usable width. Today the shared Tool grid (`.fw-tool` in `framework/v1/theme.css`, `grid-template-columns: 250px minmax(0, 1fr)`) never stacks. Every Panel layout uses that grid, so at about 420 px wide the Controls keep their 250 px and the Display is squeezed to what's left.

**Blocked by:** None

**Status:** needs-triage

Raised during the Rutherford Counting mockup review (`.scratch/rutherford/issues/01-counting-mockup.md`, Answer). That review moved Rutherford's narrow-screen story here, since the fix belongs to every Tool, not one:

> As a student on a narrow screen, I want the chamber, the Controls and the log still usable, so that I can work on a laptop.

Prior art: the Counting mockup's Layouts B and C (`prototype/rutherford-counting-mockup`) stack the Controls above the Display under 700 px with a container query on the frame, as a Tool-level override.

To settle in triage:

- [ ] **Trigger:** a fixed breakpoint (e.g. 700 px), or the Tool's `minDisplayWidth` (Display narrower than it with the column beside it). The second matches how the `side` layout already picks its Task drawer form in `createFrame`.
- [ ] **How it interacts with the `side` Task drawer and the `banner` layout,** which already rearrange the Tool region.
- [ ] **Stacked Controls:** full height and the page scrolls, or capped height with their own scroll so the Display stays in view.
- [ ] **Which Tools need checking** once it lands (display-fit spec).
