// Gaussian Statistics Tool: the SVG pieces its Displays share. Each Display draws an SVG in CSS
// pixels: its viewBox follows its box (svgBox), so text drawn at the theme's 13 px font size
// shows at 13 px, and it redraws on resize. Colours are attributes, not CSS, so a snapshot
// (svgSnapshot) renders as shown.
//
//   s(tag, attrs, ...children)    an SVG element (attrs as in h(); null/false skipped)
//   svgBox(host, draw)            an <svg> filling host, calling draw(svg, { w, h }) whenever its
//                                 size changes (and from redraw()); -> { svg, redraw(), snapshot(),
//                                 disconnect() }; snapshot() is svgSnapshot on the theme's paper
//   svgSnapshot(svg, background)  Promise<PNG data URL> of the SVG as it is now, at 2× its size
//   drawTheme(el)                 the plot tokens (plotTheme) plus the paper colour, both at el
//   svgText(theme, defaults)      -> text(x, y, content, extra): a <text> in the theme's plot font
//                                 and text colour, centred on (x, y); defaults and extra override
//                                 its attributes ('text-anchor': null leaves it at the start)

import { plotTheme } from '../../framework/v1/plot-theme.js';
import { themeVars } from '../../framework/v1/ui-kit.js';

const NS = 'http://www.w3.org/2000/svg';

export function s(tag, attrs = {}, ...children) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) if (c != null) el.append(c);
  return el;
}

export function svgBox(host, draw) {
  const svg = s('svg', { xmlns: NS, width: '100%', height: '100%' });
  svg.style.display = 'block';
  host.append(svg);
  let last = '';
  const redraw = (force = true) => {
    const w = Math.floor(host.clientWidth);
    const h = Math.floor(host.clientHeight);
    if (!w || !h) return;
    const key = `${w}x${h}`;
    if (!force && key === last) return;
    last = key;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.replaceChildren();
    draw(svg, { w, h });
  };
  const observer = new ResizeObserver(() => redraw(false));
  observer.observe(host);
  const snapshot = () => svgSnapshot(svg, themeVars(host, { paper: '--fw-paper' }).paper || '#fff');
  return { svg, redraw: () => redraw(true), snapshot, disconnect: () => observer.disconnect() };
}

export async function svgSnapshot(svg, background) {
  const [, , w, h] = (svg.getAttribute('viewBox') || '0 0 600 400').split(' ').map(Number);
  const scale = 2;
  const copy = svg.cloneNode(true);
  copy.setAttribute('width', w);
  copy.setAttribute('height', h);
  copy.removeAttribute('style');
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await img.decode();
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

export function drawTheme(el) {
  return { ...plotTheme(el), ...themeVars(el, { paper: '--fw-paper' }) };
}

export function svgText(theme, defaults = {}) {
  const base = { 'font-family': theme.font.family, 'font-size': theme.font.size, fill: theme.text,
    'text-anchor': 'middle', 'dominant-baseline': 'central', ...defaults };
  return (x, y, content, extra = {}) => s('text', { x, y, ...base, ...extra }, content);
}
