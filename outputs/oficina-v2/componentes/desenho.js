// Utilitários do palco. Todas as posições do mundo usam pixels CSS.
const TAU = Math.PI * 2,
  { sin, cos, abs, hypot, PI, sqrt } = Math;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const random = (seed) => () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const icons = {
  mute: 'M11 4 5.8 9H3v6h2.8L11 20z M16 9l6 6m0-6-6 6',
  volume: 'M11 4 5.8 9H3v6h2.8L11 20z M15.5 8q4 4 0 8M19 4.5q7 7.5 0 15',
  reset: 'M3.5 10a8.6 8.6 0 1 1 1.7 7.4M3.5 4v6h6',
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5',
  jelly:
    'M16 15a6.5 6.5 0 1 1-6.5-6.5A6.5 6.5 0 0 1 16 15ZM21.5 6A3.5 3.5 0 1 1 18 2.5 3.5 3.5 0 0 1 21.5 6ZM7 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  lens: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM7 11a5.5 5.5 0 0 1 4-4',
  hole: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0ZM17.8 12a5.8 5.8 0 1 1-11.6 0 5.8 5.8 0 0 1 11.6 0ZM13.8 12a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0Z',
  expand: 'M14 4h6v6M20 4l-7 7M4 14v6h6M4 20l7-7',
  collapse: 'M20 10h-6V4m0 6 7-7M10 20v-6H4m6 0-7 7',
  plus: 'M12 4v16M4 12h16',
  join: 'M3 12h18M8 3l4 4 4-4M8 21l4-4 4 4',
  split: 'M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4',
  focus: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6M7 10h6M10 7v6',
  close: 'M6 6l12 12m0-12L6 18',
};
function icon(key) {
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[key] +
    '"/></svg>'
  );
}
function surface(w, h, d = 1) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * d);
  canvas.height = Math.round(h * d);
  const c = canvas.getContext('2d');
  c.scale(d, d);
  return c;
}
function stops(g, colors) {
  colors.forEach((v, i) =>
    Array.isArray(v) ? g.addColorStop(...v) : g.addColorStop(i / (colors.length - 1), v),
  );
  return g;
}
const grad = (c, y, h, ...colors) => stops(c.createLinearGradient(0, y, 0, y + h), colors);
function oval(c, x, y, w, h, color, angle = 0) {
  c.beginPath();
  c.ellipse(x, y, w, h, angle, 0, TAU);
  c.fillStyle = color;
  c.fill();
}
const dot = (c, x, y, r, color) => oval(c, x, y, r, r, color);
function glow(c, x, y, w, h, color, angle = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.scale(w, h);
  dot(c, 0, 0, 1, stops(c.createRadialGradient(0, 0, 0, 0, 0, 1), [color, 'transparent']));
  c.restore();
}
function path(c, points, fill, stroke, width = 1) {
  c.beginPath();
  for (const [x, y] of points) c.lineTo(x, y);
  if (fill) {
    c.closePath();
    c.fillStyle = fill;
    c.fill();
  }
  if (stroke) {
    c.strokeStyle = stroke;
    c.lineWidth = width;
    c.stroke();
  }
}
function stars(c, w, h, seed = 7, density = 1) {
  const rnd = random(seed);
  for (let i = 0; i < (w * h * density) / 550; i++) {
    let x = rnd() * w,
      y = rnd() * h,
      r = 0.17 + rnd() ** 5 * 1.05;
    c.globalAlpha = 0.19 + rnd() * 0.73;
    dot(c, x, y, r, i % 4 ? '#f0f4ff' : '#b2bcff');
    if (r > 1.11 && i % 3 === 0) {
      glow(c, x, y, 7, 7, '#babaff63');
      path(
        c,
        [
          [x - 3, y],
          [x + 3, y],
          [x, y],
          [x, y - 4],
          [x, y + 4],
        ],
        null,
        'white',
        0.65,
      );
    }
  }
  c.globalAlpha = 1;
}
function texture(c, amount = 10) {
  const { width, height } = c.canvas,
    im = c.getImageData(0, 0, width, height),
    p = im.data,
    r = random(7);
  for (let i = 0; i < p.length; i += 4) {
    const k = (r() - 0.5) * amount;
    p[i] += k;
    p[i + 1] += k;
    p[i + 2] += k;
  }
  c.putImageData(im, 0, 0);
}
function sky(s, base, tint, seed) {
  const { w, h, d } = s,
    c = surface(w, h, d);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  glow(c, w * 0.5, h * 0.6, w * 0.66, h * 0.79, tint);
  stars(c, w, h, seed);
  texture(c, 6);
  return c;
}
// A textura é calculada no espaço local da bolha. A deformação e a
// velocidade do centro variam independentemente durante a fusão.
function vidro(hue) {
  const c = surface(320, 320),
    im = c.createImageData(320, 320),
    p = im.data;
  const light = (x, y, a, b) => Math.exp(-((x / a) ** 2 + (y / b) ** 2));
  const tint = (h, j) => 0.5 + 0.5 * cos(((h - j * 120) * PI) / 180);
  for (let i = 0; i < 320 * 320; i++) {
    const x = ((i % 320) - 159.5) / 144,
      y = (Math.floor(i / 320) - 159.5) / 144,
      r = hypot(x, y);
    if (r > 1) continue;
    const a = Math.atan2(y, x),
      z = sqrt(1 - r * r),
      u = (x + y) * 0.707,
      v = (x - y) * 0.707;
    const caustic =
      light(x - 0.19, y - 0.76, 0.59, 0.21) * 0.7 + light(u + 0.76, v, 0.19, 0.79) * 0.62;
    const reflection =
      light(u + 0.72, v - 0.07, 0.094, 0.296) * 1.23 +
      light(u + 0.58, v + 0.39, 0.06, 0.069) +
      light(u - 0.84, v + 0.1, 0.035, 0.31) * 0.73 +
      light(u + 0.4, v + 0.04, 0.32, 0.57) * 0.22;
    const band =
      light(r - 0.925 + 0.022 * sin(4 * a), 0, 0.049, 1) * (0.5 + 0.5 * sin(3 * a + 0.3));
    const rim = light(r - 0.989, 0, 0.016, 1) * (0.72 + 0.25 * cos(4 * a));
    for (let j = 0; j < 3; j++) {
      const base = tint(hue + 20 * sin(a) * r, j),
        irid = tint(hue + 74 * cos(2 * a + 0.7) * r + 28 * z, j);
      p[i * 4 + j] =
        13 +
        j * 6 +
        base * (118 + 42 * r + 74 * caustic) +
        irid * (26 + caustic * 94 + band * 133) +
        225 * reflection +
        rim * (115 + 58 * irid) +
        caustic * 30;
    }
    p[i * 4 + 3] = clamp(178 + 95 * r * r + reflection * 120, 0, 255) * clamp((1 - r) * 145, 0, 1);
  }
  c.putImageData(im, 0, 0);
  return c.canvas;
}
// Disco de acreção. O fluxo de luz é pré-calculado e recebe partículas móveis.
function abismo(s, r) {
  // Teto de amostragem para a textura estática. Os planetas continuam
  // usando a resolução da tela mesmo em modo ampliado.
  const { w, h } = s,
    d = Math.min(s.d, Math.sqrt(590000 / (w * h))),
    c = surface(w, h, d),
    rng = random(47);
  const im = c.getImageData(0, 0, c.canvas.width, c.canvas.height),
    p = im.data;
  const gauss = (t) => Math.exp(-t * t);
  const heat = Array.from({ length: 256 }, () => rng());
  function fire(t) {
    const n = Math.floor(t),
      a = t - n;
    return heat[n & 255] * (1 - a) + heat[(n + 1) & 255] * a;
  }
  for (let i = 0; i < p.length; i += 4) {
    const u = (((i / 4) % im.width) - w * d * 0.5) / (d * r),
      v = (Math.floor(i / 4 / im.width) - h * d * 0.556) / (d * r);
    const x = u * 0.989 - v * 0.148,
      y = u * 0.148 + v * 0.989,
      l = hypot(x, y),
      a = Math.atan2(y, x);
    const t = y - 0.052 * sin(1.7 * x),
      q = hypot(x, t * 6.8);
    const ring = l - 1,
      edge = Math.max(0, ring),
      lum = 0.74 - 0.25 * cos(a + 0.54);
    // A faixa de fundo se arqueia atrás do centro escuro.
    const bend = hypot(x * 0.81, y * 1.04) - 1.055;
    const band = 0.26 + fire(bend * 104) * 0.52 + fire(bend * 47 + 0.15 * sin(a * 9)) * 0.24;
    let f =
      gauss(edge * 0.72) * 0.19 +
      gauss(edge * 3.8) * 0.67 +
      gauss(ring * 23) * 1.98 +
      gauss(ring * 85) * 2.4;
    if (y < 0) f += gauss(bend * 4.3) * band * 1.85;
    if (y > 0) f += gauss((l - 0.94) * 8.8) * 0.44;
    f *= lum * (0.93 + 0.07 * sin(a * 27 + ring * 11));
    const streak = fire(q * 15 + sin(x * 4) * 0.33) * 0.6 + fire(q * 46) * 0.44;
    const disk =
      gauss(t * 3.8) * 0.41 + gauss(t * 13) * 1.31 + gauss(t * 65) * 1.74 + gauss(t * 1.7) * 0.2;
    const flank = gauss((abs(x) - 1.23) * 0.5) + 0.29 * gauss(x * 0.24);
    f += disk * flank * (0.46 + streak) * (0.99 - 0.15 * x);
    f += gauss((q - 2.4) * 1.35) * streak * 0.56;
    const mask = clamp((l - 0.941) * 25, 0, 1);
    f = Math.max(0, f * mask) * (1 + (rng() - 0.5) * 0.16);
    const k = mask * clamp((l - 1) * 2, 0, 1);
    p[i + 3] = 255 * clamp(1 - (l - 1.1) * 0.26, 0, 1) * Math.min(1, 1 - k + f * 8);
    p[i] = p[i] * k + 5 + 326 * (1 - Math.exp(-1.66 * f));
    p[i + 1] = p[i + 1] * k + 3 + 274 * (1 - Math.exp(-0.61 * f ** 1.36));
    p[i + 2] = p[i + 2] * k + 9 + 251 * (1 - Math.exp(-0.29 * f ** 1.79));
  }
  c.putImageData(im, 0, 0);
  for (let j = 0; j < 520; j++) {
    const a = rng() * TAU,
      u = 1.05 + rng() ** 1.8 * 5.6,
      x = cos(a) * u * r,
      y = sin(a) * u * r * (0.08 + rng() ** 2 * 0.46);
    if (hypot(x, y) < r * 1.025) continue;
    c.globalAlpha = rng() * 0.85;
    dot(
      c,
      w * 0.5 + x + y * 0.15,
      h * 0.556 + y - x * 0.15,
      rng() ** 3 * 1 + 0.16,
      j % 2 ? '#ffa15a' : '#ffe1be',
    );
  }
  c.globalAlpha = 1;
  return c;
}
Object.assign(icons, {
  orbit: 'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M5 12c-7 7-4 9 6 4s15-12 7-10',
  list: 'M9 6h12M9 12h12M9 18h12M3 6h1M3 12h1M3 18h1',
  find: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6',
  history: 'M3 11a9 9 0 1 1 2.5 7.3M3 4.5V11h6M12 7v5l3 2',
  pointer: 'M4 3l16 10-7 1-4 6z',
  hand: 'M7 13V5a1.65 1.65 0 1 1 3.3 0v6-7.5a1.65 1.65 0 1 1 3.3 0V11 5a1.65 1.65 0 1 1 3.3 0v6-3a1.65 1.65 0 1 1 3.3 0v6.5c0 9-10 10-14 4L2.6 13a1.8 1.8 0 0 1 2.8-2z',
  link: 'M10 13.5a4.9 4.9 0 0 0 7.2 0l3-3A4.9 4.9 0 0 0 13 3.7l-1.6 1.6M14 10.5a4.9 4.9 0 0 0-7.2 0l-3 3A4.9 4.9 0 0 0 11 20.3l1.6-1.6',
  sparkle: 'M10 4q1.4 8 8 9-7 1-8 9-1.3-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',
  undo: 'M9 5 3 11l6 6M3 11h10q8 0 8 8',
  redo: 'M15 5l6 6-6 6m6-6H11q-8 0-8 8',
  fit: 'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5M14 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
  minus: 'M4 12h16',
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  back: 'M14 5l-7 7 7 7',
  help: 'M21.7 12a9.7 9.7 0 1 1-19.4 0 9.7 9.7 0 0 1 19.4 0M9 9a3 3 0 1 1 4.5 2.6q-1.5.8-1.5 2.3m0 3.3v.1',
  check: 'M4 12l5 5L20 6',
  up: 'M6 15l6-6 6 6',
  edit: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  box: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
  export: 'M12 3v12M6 9l6 6 6-6M4 15v5h16v-5',
  menu: 'M5 12h.1M12 12h.1M19 12h.1',
  eye: 'M2 12Q12 -3 22 12 12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  moon: 'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',
  drag: 'M12 3v18M3 12h18M9 6l3-3 3 3M6 9l-3 3 3 3M18 9l3 3-3 3M9 18l3 3 3-3',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
});
const $ = (q) => document.querySelector(q);
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
function btn(cmd, sym, label, text = '', cls = '', attrs = '') {
  return `<button type="button" data-cmd="${cmd}" aria-label="${esc(label)}" title="${esc(label)}" class="${cls}" ${attrs}>${sym ? icon(sym) : ''}${text ? '<span>' + esc(text) + '</span>' : ''}</button>`;
}
