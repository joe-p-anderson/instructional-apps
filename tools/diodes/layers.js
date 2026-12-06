// The Diodes Tool's hideable layers: per Mode, the ids of the Controls an Activity's Task
// hide/show lists act on (each Mode's header says what each one hides).
// Node-safe, so Activity tests can check their hide/show lists against it.
//   opPoint   the operating point: its dot on the I–V plot and its V_d, I_d and V_R read-outs
//             (a Revealable layer; State keeps publishing V_d, I_d, V_R).
//   loadLine  the load line visibility: the load line, its intercept handles and the V_in and R
//             Controls, for "diode alone" Tasks (the operating point goes with it).
//   fullCurve the transfer plot's complete curve (a Revealable layer, off by default): hide it so
//             students build the curve from their own dots before they may draw it.
//   values    (Rectifier) the value labels: each diode's I or V_d and v_out, on the schematic and
//             in the Values read-outs (a Revealable layer; State keeps publishing them).
//   waveform  (Rectifier) the true v_out(θ) on the v_out strip, with the all-off intervals shaded
//             (a Revealable layer, off by default; its model is the diode model switch).
export const LAYERS = Object.freeze({
  loadline: Object.freeze(['opPoint', 'loadLine', 'fullCurve']),
  rectifier: Object.freeze(['values', 'waveform']),
});
