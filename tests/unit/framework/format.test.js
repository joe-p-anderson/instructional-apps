// framework/v1/format.js: readout text that looks typeset (true minus, U+202F before a unit,
// superscript exponents), and '—' for anything that is not a finite number.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SI_PREFIXES, fixed, prefixed, sci, si, sig, siScale, tick } from '../../../framework/v1/format.js';

const NOT_FINITE = [NaN, Infinity, -Infinity, null, undefined];

test('fixed keeps trailing zeros and writes negatives with a true minus', () => {
  assert.equal(fixed(2.5, 2), '2.50');
  assert.equal(fixed(-3.14159, 3), '−3.142');
  assert.equal(fixed(7, 0), '7');
});

test('fixed never shows −0', () => {
  assert.equal(fixed(-0.001, 2), '0.00');
  assert.equal(fixed(-0, 1), '0.0');
  assert.equal(fixed(-0.4, 0), '0');
});

test('fixed with trim drops trailing zeros and a bare point', () => {
  assert.equal(fixed(2.5, 2, { trim: true }), '2.5');
  assert.equal(fixed(-2, 2, { trim: true }), '−2');
  assert.equal(fixed(-0.001, 2, { trim: true }), '0');
  assert.equal(fixed(120, 0, { trim: true }), '120');
});

test('fixed gives a dash for anything not finite', () => {
  for (const v of NOT_FINITE) assert.equal(fixed(v, 2), '—', String(v));
});

test('sci writes m.mm × 10ⁿ with superscript digits and minus', () => {
  assert.equal(sci(0.0015, 3), '1.50 × 10⁻³');
  assert.equal(sci(-6.02e23, 3), '−6.02 × 10²³');
  assert.equal(sci(12345, 2), '1.2 × 10⁴');
  assert.equal(sci(1.6e-19, 2), '1.6 × 10⁻¹⁹');
});

test('sci rounds before choosing the exponent', () => {
  assert.equal(sci(9.996e-4, 3), '1.00 × 10⁻³');
});

test('sci with trim drops trailing zeros of the mantissa', () => {
  assert.equal(sci(0.0015, 3, { trim: true }), '1.5 × 10⁻³');
  assert.equal(sci(2e8, 3, { trim: true }), '2 × 10⁸');
});

test('sci of zero is 0, and a dash for anything not finite', () => {
  assert.equal(sci(0, 3), '0');
  for (const v of NOT_FINITE) assert.equal(sci(v, 3), '—', String(v));
});

test('sig gives n significant figures, zeros kept, with a true minus', () => {
  assert.equal(sig(938.272, 3), '938');
  assert.equal(sig(0.5, 3), '0.500');
  assert.equal(sig(-1.23456, 4), '−1.235');
  assert.equal(sig(1234, 2), '1200');
});

test('sig switches to scientific notation outside 10⁻³ … 10⁴', () => {
  assert.equal(sig(0.001, 3), '0.00100');
  assert.equal(sig(0.000999, 3), '9.99 × 10⁻⁴');
  assert.equal(sig(9990, 3), '9990');
  assert.equal(sig(10000, 3), '1.00 × 10⁴');
  assert.equal(sig(-2.5e7, 3), '−2.50 × 10⁷');
});

test('sig decides the window on the rounded value', () => {
  assert.equal(sig(9999.6, 3), '1.00 × 10⁴');
});

test('sig takes its own window', () => {
  assert.equal(sig(25000, 3, { max: 1e6 }), '25000');
  assert.equal(sig(0.05, 2, { min: 0.1 }), '5.0 × 10⁻²');
});

test('sig with trim, zero, and anything not finite', () => {
  assert.equal(sig(0.5, 3, { trim: true }), '0.5');
  assert.equal(sig(0, 3), '0');
  for (const v of NOT_FINITE) assert.equal(sig(v, 3), '—', String(v));
});

test('SI_PREFIXES runs E … f, largest first, and is frozen', () => {
  assert.deepEqual(SI_PREFIXES.map(([, p]) => p).join(''), 'EPTGMkmµnpf');
  assert.equal(SI_PREFIXES[0][0], 1e18);
  assert.equal(SI_PREFIXES.at(-1)[0], 1e-15);
  assert.ok(Object.isFrozen(SI_PREFIXES));
});

test('siScale picks the largest prefix that keeps the rounded value at least 1', () => {
  assert.deepEqual(siScale(15.2e6), { scale: 1e6, prefix: 'M' });
  assert.deepEqual(siScale(-4.7e-6), { scale: 1e-6, prefix: 'µ' });
  assert.deepEqual(siScale(1), { scale: 1, prefix: '' });
  assert.deepEqual(siScale(0), { scale: 1, prefix: '' });
});

test('siScale rounds to the digits asked for before choosing', () => {
  assert.deepEqual(siScale(999.96), { scale: 1e3, prefix: 'k' });
  assert.deepEqual(siScale(999.4), { scale: 1, prefix: '' });
  assert.deepEqual(siScale(995, 2), { scale: 1e3, prefix: 'k' });
  assert.deepEqual(siScale(994, 2), { scale: 1, prefix: '' });
  assert.deepEqual(siScale(999.96, 4), { scale: 1e3, prefix: 'k' });
  assert.deepEqual(siScale(999.94, 4), { scale: 1, prefix: '' });
  assert.deepEqual(siScale(999.96, 5), { scale: 1, prefix: '' });
  assert.deepEqual(siScale(0.00099996, 4), { scale: 1e-3, prefix: 'm' });
});

test('siScale stays inside a range', () => {
  assert.deepEqual(siScale(5e15), { scale: 1e12, prefix: 'T' });
  assert.deepEqual(siScale(3e-15), { scale: 1e-12, prefix: 'p' });
  assert.deepEqual(siScale(5e-6, 3, { min: 1e-3 }), { scale: 1e-3, prefix: 'm' });
  assert.deepEqual(siScale(2e9, 3, { max: 1e6 }), { scale: 1e6, prefix: 'M' });
});

test('the default range is T … p; a wider range reaches E … f', () => {
  const wide = { max: 1e18, min: 1e-15 };
  assert.deepEqual(siScale(5e15, 3, wide), { scale: 1e15, prefix: 'P' });
  assert.deepEqual(siScale(3e-15, 3, wide), { scale: 1e-15, prefix: 'f' });
  assert.equal(si(2e18, 'eV', 3, wide), '2.00\u202FEeV');
});

test('prefixed gives the value text, the prefixed unit and the scale, for a table header', () => {
  assert.deepEqual(prefixed(15.2e6, 'Hz'), ['15.2', 'MHz', 1e6]);
  assert.deepEqual(prefixed(1.5e3, 'eV'), ['1.50', 'keV', 1e3]);
  assert.deepEqual(prefixed(-4.7e-6, 's'), ['−4.70', 'µs', 1e-6]);
  assert.deepEqual(prefixed(1.5e3, 'eV', 3, undefined, { trim: true }), ['1.5', 'keV', 1e3]);
  assert.deepEqual(prefixed(0, 'V'), ['0', 'V', 1]);
  assert.deepEqual(prefixed(NaN, 'V'), ['—', 'V', 1]);
});

test('si puts a narrow no-break space (U+202F) between number and unit', () => {
  assert.equal(si(15.2e6, 'Hz'), '15.2 MHz');
  assert.equal(si(0, 'V'), '0 V');
});

test('si rounds first at 2, 3 and 4 figures', () => {
  assert.equal(si(995, 'Hz', 2), '1.0 kHz');
  assert.equal(si(999.96, 'Hz'), '1.00 kHz');
  assert.equal(si(999.96, 'Hz', 4), '1.000 kHz');
  assert.equal(si(999.94, 'Hz', 4), '999.9 Hz');
});

test('si writes negatives with a true minus and keeps to a range', () => {
  assert.equal(si(-2e-6, 's'), '−2.00 µs');
  assert.equal(si(5e-6, 'eV', 3, { min: 1e-3 }), '0.00500 meV');
  assert.equal(si(7e12, 'eV', 3, undefined, { trim: true }), '7 TeV');
});

test('si gives a dash for anything not finite', () => {
  for (const v of NOT_FINITE) {
    assert.equal(si(v, 'Hz'), '—', String(v));
    assert.deepEqual(prefixed(v, 'Hz'), ['—', 'Hz', 1], String(v));
    assert.deepEqual(siScale(v), { scale: 1, prefix: '' }, String(v));
  }
});

test('extreme magnitudes never throw and never leak e-notation', () => {
  assert.equal(si(1e-120, 'F'), '1.00 × 10⁻¹⁰⁸ pF');
  assert.equal(si(1e130, 'Hz'), '1.00 × 10¹¹⁸ THz');
  assert.equal(sig(1e-120, 3, { min: 0 }), '1.00 × 10⁻¹²⁰');
  assert.equal(fixed(1e21, 2), '1.00 × 10²¹');
  assert.equal(fixed(1, 101), fixed(1, 100));
});

test('{ sign: true } puts + on a positive value, never on zero or a dash', () => {
  assert.equal(fixed(0.2, 2, { sign: true }), '+0.20');
  assert.equal(fixed(-0.2, 2, { sign: true }), '−0.20');
  assert.equal(fixed(0, 2, { sign: true }), '0.00');
  assert.equal(fixed(0.001, 2, { sign: true }), '0.00');
  assert.equal(fixed(-0.001, 2, { sign: true }), '0.00');
  assert.equal(fixed(NaN, 2, { sign: true }), '—');
  assert.equal(fixed(1.5, 2, { sign: true, trim: true }), '+1.5');
});

test('{ sign: true } works through sig, sci, prefixed and si', () => {
  assert.equal(sig(0.0123, 2, { sign: true }), '+0.012');
  assert.equal(sig(25000, 3, { sign: true }), '+2.50 × 10⁴');
  assert.equal(sci(0.0015, 2, { sign: true }), '+1.5 × 10⁻³');
  assert.equal(sig(0, 3, { sign: true }), '0');
  assert.deepEqual(prefixed(2.5e3, 'eV', 3, undefined, { sign: true }), ['+2.50', 'keV', 1e3]);
  assert.equal(si(2.5e3, 'eV', 3, undefined, { sign: true }), '+2.50 keV');
  assert.equal(si(-2.5e3, 'eV', 3, undefined, { sign: true }), '−2.50 keV');
  assert.equal(si(0, 'eV', 3, undefined, { sign: true }), '0 eV');
});

test('tick takes its decimals from the tick step', () => {
  assert.equal(tick(2, 1), '2');
  assert.equal(tick(0.5, 0.5), '0.5');
  assert.equal(tick(0.3, 0.1), '0.3');
  assert.equal(tick(0.25, 0.05), '0.25');
  assert.equal(tick(1, 0.2), '1.0');
  assert.equal(tick(-1500, 500), '−1500');
});

test('tick shows a value within a millionth of a step of zero as 0, never −0', () => {
  assert.equal(tick(-1e-9, 0.1), '0.0');
  assert.equal(tick(3e-17, 0.5), '0.0');
});

test('tick falls back to sig(v, 2) for steps outside 10⁻³ … 10⁵', () => {
  assert.equal(tick(2e5, 1e5), '2.0 × 10⁵');
  assert.equal(tick(-4e-4, 2e-4), '−4.0 × 10⁻⁴');
  assert.equal(tick(0, 1e5), '0');
});

test('tick gives a dash for a value or step that is not a finite number', () => {
  for (const v of NOT_FINITE) assert.equal(tick(v, 1), '—', String(v));
  assert.equal(tick(1, 0), '—');
  assert.equal(tick(1, NaN), '—');
});
