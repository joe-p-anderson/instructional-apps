# 05: The energy diagram, feedback and Tip readings

Spec: [spec.md](../spec.md)

**What to build:** A student sees two metals' filled levels with a barrier between them, changes the bias and the metal, holds a current by hand and then with a feedback loop, and records Tip readings from an unknown metal. They copy the readings into a spreadsheet, where the slope of ln I gives the barrier height. Their unknown and readings are still there after a reload. The layout follows [ticket 02's verdict](02-mockup-stm.md).

**Blocked by:** 02 (Mockup: STM Mode), 03 (A wave meets a step)

**Status:** ready-for-agent

- [ ] The STM Mode follows Step and barrier in the Tool. Its microscope, the larger picture, and energy diagram are linked and always visible together. ψ is shaded over the atoms, with the overlap in the current's colour and a note that it is strengthened.
- [ ] The diagram shows filled levels, φ on both sides, the bias window and the two metals' wave tails with their overlap. At V = 0 it says there is no net current, and why.
- [ ] Samples are Ca, Mg, W and Pt by name, and an unknown. The Tool picks the unknown's metal at random when its Setup doesn't name one. `sample` is a neutral code and a Setup key.
- [ ] The atoms, bonds and step are one picture for every metal and the unknown, marked "not to scale".
- [ ] The unknown's barrier and gap are generic and marked φ = ?, and the barrier's top is dashed. Nothing on the page shows its slope, barrier height or metal.
- [ ] Bias runs from −1 to +1 V, and its sign sets the direction of the current.
- [ ] With feedback off, tip height is a Control. With feedback on, the loop moves the tip to the target current and the page says when it has settled.
- [ ] Feedback at V = 0 crashes the tip. Retract recovers it, and the Tip readings and the unknown are kept.
- [ ] The page calls it tip height, not gap, and says that an STM doesn't know the gap itself. It says once that 0.1 nm = 1 Å.
- [ ] Record adds a Tip reading once the tip has settled, and says when it is waiting. Rows can be deleted and copied as CSV, with an engine-level test of the CSV. The page doesn't graph them.
- [ ] A reload and a share link keep the unknown. The Tip readings are the Mode's Log (ADR 0006): a reload restores them, and a share link leaves them out.
- [ ] The stated simplifications are on the page.
- [ ] The four work functions are checked against Michaelson (1977), and the source is noted under Comments. Pt and W were not confirmed when the spec was written. If a value changes, update the spec's table and check that neighbours are still far enough apart.
- [ ] Engine tests: the spec's list for the STM, apart from the scan.
- [ ] State publishes what the spec's Tool contract lists.
- [ ] **Tip height**, **Bias**, **Target current** and **Tip reading** are added to the glossary.
- [ ] The e2e test covers feedback settling, record, delete, a crash and Retract, and a reload that keeps the readings and the unknown.
