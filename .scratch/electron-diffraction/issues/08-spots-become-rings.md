# 08: Spots become rings

Spec: [spec.md](../spec.md)

**What to build:** A student adds Flakes at random rotations until the spots become Debye rings, and uses a side view linked to the selected planes to see why the beam turns by 2θ.

**Blocked by:** 07 (One Flake's spots)

**Status:** ready-for-agent

- [ ] The number of Flakes steps through 1, 3, 10, 100 and 1000, and the pattern stays responsive at 1000.
- [ ] The Flake view shows the other Flakes as a mosaic behind the selected Flake.
- [ ] Picking a spot highlights its whole ring when there is more than one Flake.
- [ ] Rotation turns only the selected Flake, and blue circles mark its spots.
- [ ] Brightness is rescaled for each number of Flakes, and the page says so.
- [ ] Flake rotations come from a fixed seed, so a share link gives the same pattern.
- [ ] The side view is a strip below the Flake view and detector. It follows the selected reflection and labels θ, 2θ, L and R, with no values and a note that its angles are exaggerated.
- [ ] Engine tests: with many Flakes, every spot of a reflection lies at the ring's radius.
