// Phasors Tool: the small number helpers every module shares. Pure, no DOM. (The Setup/restore
// number check is tool.js's readsAsNumber.)
//
//   clamp(v, lo, hi)   v limited to [lo, hi]
//   DEG                degrees per radian

export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export const DEG = 180 / Math.PI;
