# 13: Activity Part 3: Tests

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The third Part, about 20 minutes, completes the Activity.

- Test our g against 9.80 m/s² at a chosen Cut, and state the disagreement in σ.
- Repeat ×1000 to find that a 2σ Cut rejects about 5% of honest experiments.
- Compare with group B, whose pendulum is 1.5 cm too long. The student doesn't know that and is never told by the Activity; the instructor explains it in class.
- A closing free-text Question asks what "2.7σ" means.

**Blocked by:** 10, 12

**Status:** resolved

- [x] The two-sample Setup gives group B a 1.5 cm offset, 5 timings per group and σ known. The offset Control and the σ-source selector are hidden throughout.
- [x] No Task text, Hint, feedback or Report label reveals the offset to the student.
- [x] The agree-or-disagree answer is judged against the student's own result by a State expression. About 1 student in 200 will find that the groups agree, and that answer must pass for them.
- [x] The rejection-fraction answer has a tolerance that fits 1000 repeats.
- [x] A Question links the combined σ of the two groups to the quadrature of Part 1.
- [x] The whole Activity can be completed in about 50 minutes; Task count and text are trimmed to fit.
- [x] Runner-core unit test with stubTool: the Setup offset makes the two-sample test reject at 2σ for about 99% of seeds; the key follows the result for a seed that rejects and for one that doesn't; correct answers pass and wrong ones fail.
- [x] Playwright tests: Part 3 can be worked from start to finish, the page never mentions the offset, and the Report holds all three Parts.

## Comments

- Built on branch `gs-13-activity-part-3`. Part 3 has four Tasks (one-sample, repeat, two-sample, what-sigma-means), about 20 minutes; Parts 1 and 2 keep their 4 and 5 Tasks (about 15 minutes each), so the Activity is 13 Tasks for 50 minutes and nothing in them needed cutting. The decisions are numeric Questions ("1 to reject H₀, 0 not to") keyed on the State value `reject`, because a choice Question's key is a fixed choice and can't follow the student's result. The rejected fraction is keyed on α of the Cut ± 0.02 (3 binomial standard errors at 1000 repeats).

- 2026-12-15 (gs-review-fixes): code review. The Repeat fraction is keyed on the published `rejectionFraction` with tol 0.002 (reading it to 2 figures), not on the Cut's α ± 0.02. The notes no longer name the offset, its size or the expected rejection rates. `repeatUnderH0` lost its unused `offset` parameter (an offset passed in is still ignored, and its test stays).
