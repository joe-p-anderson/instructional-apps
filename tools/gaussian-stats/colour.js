// Gaussian Statistics Tool: colour helpers. No DOM.
//   translucent(color, alpha)   a theme colour (#rgb, #rrggbb or rgb()) at the given opacity

export function translucent(color, alpha) {
  const c = String(color).trim();
  let rgb = c.match(/^rgba?\(([^)]+)\)$/)?.[1].split(',').slice(0, 3).map(Number);
  const hex = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((d) => d + d).join('') : hex;
    rgb = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  }
  return rgb ? `rgba(${rgb.join(',')},${alpha})` : c;
}
