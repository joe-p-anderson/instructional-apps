# 01: Mockup: Step and barrier Mode

Spec: [spec.md](../spec.md)

**What to build:** A throwaway page the instructor opens to decide how the Step and barrier Mode looks and behaves before it is built. Start from the spec's wireframe "Mockup 1: Step and barrier" and the instructor's [Desmos graph](https://www.desmos.com/calculator/esljqgcevw), which shows the step. Drawing can be rough, but ψ must join smoothly at every edge. It is not part of the Tool and does not ship.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] ψ is animated on the E line over a shaded V(x), for both a step and a barrier, with play and pause.
- [x] E slides smoothly through V₀, including the case E above V₀ that the Desmos graph leaves unfinished.
- [x] Barrier width changes the transmitted wave's amplitude and not its wavelength.
- [x] Show parts adds the incident and reflected waves. T and R are shown as bars, with T also as a number.
- [x] Every variant in the spec's open-points table can be switched on the page: faint transmitted wave, incident and reflected waves, T and R, envelope and V₀.
- [x] The instructor can judge whether sine turning into exponential reads clearly, whether the two wavelengths look the same, and the animation speed on a projector.
- [x] The page is checked at 1280 × 800 and 390 × 812.
- [x] The prototype is committed on its own branch, `prototype/tunnelling-step-and-barrier`, not merged into the Tool.
- [x] The instructor's verdict is recorded under `## Answer` in this file, naming the branch, the commit and the choice for each open point. The spec's section for this Mode and tickets 03, 04 and 07 are updated to match.

## Prototype, first version

Branch `prototype/tunnelling-step-and-barrier`, commit `c9b17a0`, file `tools/tunnelling/prototype-step-and-barrier.html`. Set the start with `?shape=step|barrier&E=&V0=&L=`. `&w=1036` or `&w=420` previews a frame width, and `&note=1` opens the list of things to judge.

| Open point | Variants (* = shown first) |
|---|---|
| Faint transmitted wave | `faint=A` true scale, `B`* × 10 lens, `C` limit L, `D` lens that picks its power of 10 (added) |
| Incident and reflected waves | `parts=A`* over the total, `B` own rows |
| T and R | `bars=A` below, `B`* at the sides |
| Envelope | `env=A` ψ only, `B`* faint outline |
| V₀ | `v0=A`* adjustable, `B` fixed at 5 eV |
| Speed, one cycle at 3 eV | `speed=A` 4 s, `B`* 2.5 s, `C` 1.5 s |

## Gaps found in the spec

1. **T is not height squared at a step with E above V₀,** because the electron is slower there. "Ratios of intensity" needs that caveat.
2. **× 10 isn't enough for all of the proposed L range.** At E = 3 and V₀ = 5 eV the magnified wave is nearly flat beyond about 0.73 nm. `faint=D` was added for this.
3. **`faint=C` can't be one fixed limit:** it depends on E and V₀, so lowering E can move L.
4. **ψ can reach about 5 times the incident height** inside a barrier with E just above V₀, and the envelope then leaves the graph.
5. **The text under the graph gives away Task 1.2** (R = 1, and why). It probably belongs in the same Revealable layer as the bars.

## Answer (2026-12-16)

**Approved by the instructor, including on the projector.** The final mockup is commit `2143c2f` on `prototype/tunnelling-step-and-barrier`, in the same file. The table and gaps above describe the first version, `c9b17a0`. The decisions:

| Open point | Choice |
|---|---|
| Incident and reflected waves | On their own rows below the graph, at the graph's own scale |
| Faint transmitted wave | × 10ⁿ, drawn on the incident wave's row, not in a lens over the graph. |
| Envelope | Dropped |
| T and R | Below the graph, two bars that start from the edge at x = 0: R to the left, T to the right |
| Show parts | No switch: the parts are always on |
| Text under the graph | Removed, except one line of values: E − V, the wavelengths and κ |
| V₀ | Adjustable, in Standalone mode and in the Activity |
| Speed | 2.5 s per cycle at 3 eV, in proportion to E |
| Factor of 2 (T as e^(−2κL), ψ as e^(−κx)) | Not explained on the page |
| ψ taller than the graph (gap 4) | Cut off at the top; the axes stay fixed |

**Added: flux boxes,** always on, for the step and the barrier. Each of the incident, reflected and transmitted waves has a box over it, at a fixed place. Its height is amplitude squared and its length is proportional to the speed, so its area is the probability flux: 1, R and T. It shows why T = F² l/k at a step, with F = 2k/(k + l). The boxes are never magnified, even when the transmitted wave is. They hide with T and R in the prediction Tasks (`tr=B` previews this), along with the words "no travelling wave". No reversed step.
