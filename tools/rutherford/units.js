// Rutherford Scattering Tool: angle units and the readers that check untrusted Setup values (pure,
// no DOM; safe to import from Node). Shared by both Modes and the engines.
//
//   rad(degrees) -> radians;  deg(radians) -> degrees
//   toNumber(v) -> number | NaN        Number(v), but NaN for null, '' and booleans (which Number
//                                      would read as 0 or 1)
//   numberIn(v, lo, hi) -> n | null    v as a number if it is finite and in lo…hi
//   oneOf(table) -> (v) -> v | null    a reader for the ids of table: v if it is one of its own keys

export const rad = (degrees) => (degrees * Math.PI) / 180;
export const deg = (radians) => (radians * 180) / Math.PI;

export const toNumber = (v) => (v === null || v === '' || typeof v === 'boolean' ? NaN : Number(v));
export const numberIn = (v, lo, hi) => { const n = toNumber(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };
export const oneOf = (table) => (v) => (typeof v === 'string' && Object.hasOwn(table, v) ? v : null);
