# 13: Activity Part 3: Tests

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The third Part, about 20 minutes, completes the Activity.

- Test our g against 9.80 m/s² at a chosen Cut, and state the disagreement in σ.
- Repeat ×1000 to find that a 2σ Cut rejects about 5% of honest experiments.
- Compare with group B, whose pendulum is 1.5 cm too long. The student doesn't know that and is never told by the Activity; the instructor explains it in class.
- A closing free-text Question asks what "2.7σ" means.

**Blocked by:** 10, 12

**Status:** ready-for-agent

- [ ] The two-sample Setup gives group B a 1.5 cm offset, 5 timings per group and σ known. The offset Control and the σ-source selector are hidden throughout.
- [ ] No Task text, Hint, feedback or Report label reveals the offset to the student.
- [ ] The agree-or-disagree answer is judged against the student's own result by a State expression. About 1 student in 200 will find that the groups agree, and that answer must pass for them.
- [ ] The rejection-fraction answer has a tolerance that fits 1000 repeats.
- [ ] A Question links the combined σ of the two groups to the quadrature of Part 1.
- [ ] The whole Activity can be completed in about 50 minutes; Task count and text are trimmed to fit.
- [ ] Runner-core unit test with stubTool: the Setup offset makes the two-sample test reject at 2σ for about 99% of seeds; the key follows the result for a seed that rejects and for one that doesn't; correct answers pass and wrong ones fail.
- [ ] Playwright tests: Part 3 can be worked from start to finish, the page never mentions the offset, and the Report holds all three Parts.

## Comments
