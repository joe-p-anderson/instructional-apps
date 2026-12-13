# 13: Move tabbed Display cells into the framework

**What to build:** a framework v1 component for a tabbed Display cell: a small row of tabs at the top of one Display, each tab swapping what the cell shows. This is a common pattern, but each Tool builds its own today:

- Accelerators: `cellTabs` in `tools/accelerators/controls.js`, styled by `.acc-cell-tabs` in `tools/accelerators/accelerators.css`. It is used by Linac, Cyclotron and Synchrotron.
- Æther: `.ae-tab` in `tools/aether/readings.js`.

`framework/v1/theme.css` styles `.fw-tab` only for the header's Mode and Part tabs. The Accelerators tabs reuse that class and shrink it (13 px, padding 5px 9px 3px), which is the look to standardise on.

- Add the builder (role="tablist" and role="tab" buttons with aria-selected; `get` / `set` / `onChange`) to `framework/v1/ui-kit.js`, and its style to `theme.css`. Document both in `framework/v1/README.md`.
- Move the Accelerators and Æther tabs onto it, keeping their Control and State behaviour.
- The display-fit and Standalone specs count only the header's Mode tabs, so tabs inside a Display don't affect them.

**Blocked by:** None (can start immediately)

**Status:** needs-triage

- [ ] One framework builder and one theme rule for tabs inside a Display.
- [ ] The Accelerators and Æther tabs use it, and their own tab CSS is deleted.
- [ ] The tabs are keyboard-operable with a visible focus outline, as the header tabs are.
- [ ] The existing e2e specs pass unchanged, apart from selector updates.
