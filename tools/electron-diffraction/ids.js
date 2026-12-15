// Electron Diffraction Tool: unique DOM ids (for aria-controls and radio-group names).
//
//   uniqueId(prefix) -> `${prefix}-${n}`, n counting up across the page
//
// The one counter the Tool keeps outside a mount, as the framework does for its own DOM ids
// (ui-kit.js displayTabs, menuButton). It only keeps two mounts' ids apart: no State, nothing a
// Mode reads back, and nothing that changes what a mount does.

let last = 0;

export const uniqueId = (prefix) => `${prefix}-${++last}`;
