# 08: The Activity, Part 2: STM

Spec: [spec.md](../spec.md)

**What to build:** A student explores two metals and a bias, acts as the feedback loop, measures an unknown metal's decay length through the loop and identifies it, then scans an atomic step with feedback on and off, all in about 21 minutes, which is a soft target: students can finish on their own laptops after lab. Their Report covers both Parts. **The lab can run once this ticket is done.**

**Blocked by:** 06 (Scan over an atomic step), 07 (The Activity, Part 1)

**Status:** ready-for-agent

- [ ] Part 2 has the spec's four Tasks, all in one Part, so the measurement and the scan share one metal.
- [ ] A registered Condition type that reads the Log checks for at least six Tip readings of the unknown at 0.1 V over at least 0.15 nm. It gives useful feedback when there are too few, the range is too small, or they are of another sample or bias.
- [ ] The keys are State expressions on `barrierHeight` and `stepHeight`, with the spec's tolerances, so they follow the student's metal. The decay length's key is worked out from `barrierHeight`.
- [ ] The metal is identified with a numeric Question on its work function from the table.
- [ ] No Condition or Question feedback on the page prints the barrier height, step height or metal before the student has passed.
- [ ] The explore Task opens at a bias of 0.5 V. The measuring Task still needs 0.1 V.
- [ ] The scan Task has a multiple-choice Question on why the current dips at the step with feedback on.
- [ ] The Setup doesn't say which metal the unknown is, so each Run gets one at random.
- [ ] Runner tests: correct answers pass for all four metals, and a neighbouring metal's work function fails.
- [ ] Runner tests: saving and restoring a Run keeps its metal and its Tip readings.
- [ ] The e2e test reaches Part 2 and records a Tip reading.
- [ ] Not blocking: someone who hasn't seen the page is timed on Part 2, and the copied CSV is pasted into a spreadsheet to check that it lands in separate columns.
