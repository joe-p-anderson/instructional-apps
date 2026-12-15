// Electron Diffraction Tool: text on a canvas, for the Transmission Mode's drawings
// (./detector.js, ./flake.js, ./side.js).
//
//   text(ctx, s, x, y, { size, color, font, align, bold, box, halo })
//     s with *italic* runs; size in px (13 by default, the least Display text); align 'left',
//     'center' or 'right' of x; y is the middle of the line; box fills a rectangle behind the
//     text; halo strokes each run in that colour first.

export function text(ctx, s, x, y, { size = 13, color, font, align = 'left', bold = false, box, halo } = {}) {
  const runs = s.split('*').map((t, i) => [t, `${i % 2 ? 'italic ' : ''}${bold ? 'bold ' : ''}${size}px ${font}`]);
  let w = 0;
  for (const [t, f] of runs) { ctx.font = f; w += ctx.measureText(t).width; }
  let at = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (box) { ctx.fillStyle = box; ctx.fillRect(at - 5, y - size * 0.8, w + 10, size * 1.6); }
  ctx.fillStyle = color;
  for (const [t, f] of runs) {
    ctx.font = f;
    if (halo) { ctx.strokeStyle = halo; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeText(t, at, y); }
    ctx.fillText(t, at, y);
    at += ctx.measureText(t).width;
  }
}
