# 11: σ known, s from the sample, or t

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** In Standalone mode the student chooses where the test gets its σ. With a few timings, a z test that uses the sample's own s rejects honest experiments far too often, and Student's t brings the rate back to α. Repeat ×1000 shows both. The Activity hides this selector and uses σ known.

**Blocked by:** 10

**Status:** ready-for-agent

- [ ] A selector offers *σ known* (the default), *s from the sample* (a z test using s) and *t*.
- [ ] For one sample, t has n − 1 degrees of freedom. For two samples it uses the **pooled** s with n_A + n_B − 2, and each group's error bar uses the pooled s, so the two still combine in quadrature. Do not copy the mockup's engine here: it kept each group's own s, which rejects too often when the groups differ in size (8.9% at n = 3 and 10, simulated, against α = 4.55%).
- [ ] With t, the Cut keeps the same α, so the threshold in t lies further out than 2, 3 or 5. The Display shows that threshold and draws Student's t curve with its degrees of freedom. The p comes from t.
- [ ] With s or t, the readouts write s for σ and say the discrepancy is in estimated σ.
- [ ] Changing the selector clears the repeats.
- [ ] State adds the σ source and the degrees of freedom.
- [ ] Node tests: Student's t CDF matches tabled values; at n = 3 in the one-sample test, s rejects clearly more than α (about 18% at 2σ), and t comes back within bounds; pooled t stays within bounds for n = 3 and 10.
- [ ] Playwright tests: the selector changes the curve and the decision line, and it can be hidden by a Task.

## Comments
