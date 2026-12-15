# 04: Joint plane

Spec: [spec.md](../spec.md). The look and behaviour were settled in [01](01-mockup.md); its prototype is a reference, not code to ship.

**What to build:** The third Picture. The student sees sampled (x, y) points and drags the band x + y = z across them. The share of points inside the band is the height of the sum histogram's bar at z. This links counting cells on the Dice grid to continuous shapes. The Activity does not use it.

**Blocked by:** 03

**Status:** ready-for-agent

- [ ] The scatter uses the Mode's own sample set, so the points and the histogram always describe the same draws.
- [ ] The band's width equals the histogram's bin width. The bar at z is highlighted, and the points in the band are marked and counted.
- [ ] The band is moved by the same z Control and handle as Flip and slide, by mouse and by arrow keys.
- [ ] The plane and the sum histogram sit side by side. The exact convolution is always drawn whole here.
- [ ] With no samples, the Display says to draw some.
- [ ] The scatter stays responsive and readable with tens of thousands of samples.
- [ ] Node test: the number of points in the band equals the histogram's count in that bin, for several z.
- [ ] Playwright tests: switching to the Joint plane, drawing samples and dragging the band change the count.

## Comments
