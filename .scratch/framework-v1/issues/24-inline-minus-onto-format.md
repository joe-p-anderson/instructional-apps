# 24: Remaining Tools onto shared number formatting

Spec: docs/specs/0001-framework-v1.md (vocabulary from GLOSSARY.md; respects ADR 0003).

**What to build:** replace the inline `'−'` replacements and ad hoc number text in Æther, Fourier, Least-squares, Muons, Rutherford and Semiconductors with `framework/v1/format.js` (ticket 20).

**Blocked by:** 20

**Status:** needs-triage

Split out of ticket 20 during its triage (2026-12-13).

Known sites today, from `grep "'−'"` (check again once 20 lands):

- Accelerators: `modes/synchrotron-draw.js` keeps its own `si` (prefixes f … E, which its loss axis needs; left by ticket 20)
- Æther: `modes/mm.js`, `plot.js`
- Fourier: `coefficient-table.js` (its own `minus`)
- Least-squares: `fit.js`, `least-squares.js`
- Muons: `controls.js` (the `−` there is a button label, not a number; leave it)
- Rutherford: `trajectory-view.js` (`format.js` itself stays: instrument readouts)
- Semiconductors: `battery.js`, `draw.js`, `modes/bulk.js`, `modes/junction.js`

To settle in triage:

- [ ] Whether each site is a number readout (move it) or a symbol or label (leave it).
- [ ] Whether readouts that pass through Plotly tick labels should change at all, since Plotly formats its own ticks.
- [ ] Display only, as in ticket 20: no CSV or Report values.
