# 26: The page header breaks on narrow frames

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md).

**What to build:** On a narrow frame the shared header (`createFrame` and `createTabs` in `framework/v1/tool-host.js`, `.fw-header` in `theme.css`) should stay on one tidy row, or fold in a planned way. Today at about 683 px wide, in an Activity:

- the collapsed Part tabs ("Part 1: Sum 0/5", "2 0/7", "3 0/6") pile up vertically in the header;
- the student's name ("Test Student") overlaps them;
- the title and course are squeezed to "Phasors and Impedance PHY…".

**Blocked by:** None

**Status:** needs-triage

Found while prototyping ticket 16 (branch `prototype/narrow-tool-grid`). To see it, open `tools/phasors/activities/phasors-impedance.html` at 683 × 768 and enter a name. Ticket 16 left the header out of scope.

To settle in triage:

- [ ] Target widths. Match ticket 16 (down to about 600 px, phones working but not polished)?
- [ ] What gives way first: the course, the student's name, Download Report's label, or the Part tabs (e.g. into a menu or a single "Part 1 of 3" switcher)?
- [ ] Standalone mode's Mode tabs at the same widths.
