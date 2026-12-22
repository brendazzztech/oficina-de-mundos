// Texturas procedurais em cache. Ruído interpolado produz as nuvens e o relevo.
const lattice = Float32Array.from({ length: 65536 }, random(16));
function noise(x, y) {
  const X = Math.floor(x),
    Y = Math.floor(y),
    k = X + Y * 256;
  x -= X;
  y -= Y;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  return (
    (lattice[k & 65535] * (1 - x) + lattice[(k + 1) & 65535] * x) * (1 - y) +
    (lattice[(k + 256) & 65535] * (1 - x) + lattice[(k + 257) & 65535] * x) * y
  );
}
function clouds(x, y, n = 6) {
  let a = 0.5,
    s = 0;
  for (let j = 0; j < n; j++) {
    s += noise(x, y) * a;
    a *= 0.54;
    [x, y] = [x * 1.62 - y * 1.24, y * 1.62 + x * 1.24];
  }
  return s;
}
function cosmos(w, h) {
  const c = $('#sky'),
    ctx = c.getContext('2d'),
    d = Math.min(devicePixelRatio, 2);
  c.width = Math.round(w * d);
  c.height = Math.round(h * d);
  ctx.scale(d, d);
  const q = Math.min(1, Math.sqrt(830000 / w / h)),
    back = surface(w, h, q),
    W = back.canvas.width,
    H = back.canvas.height;
  const image = back.createImageData(W, H),
    p = image.data,
    rnd = random(372);
  for (let i = 0; i < W * H; i++) {
    const u = (i % W) / W,
      v = Math.floor(i / W) / H,
      x = u * 4.4,
      y = v * 3.6;
    const swirl = clouds(x * 0.93 + 52, y + 103, 4),
      cloud = clouds(x * 2 + swirl * 2, y * 2 - swirl * 3, 6);
    const band =
      v - 0.87 + 0.85 * u + 0.095 * sin(u * 9) + 0.4 * (swirl - 0.5) + 0.23 * (cloud - 0.55);
    const g = Math.exp(-band * band * 12),
      m = Math.exp(-band * band * 58);
    const light = (cloud + 0.18) ** 3 * (0.4 * g + 0.6 * m) * 1.15,
      dust = clouds(x * 6 + cloud * 4, y * 6 - swirl * 2, 4);
    const warm = clamp((u - 0.16) * 1.8, 0, 1),
      a = light * (0.65 + dust * 0.8),
      k = (rnd() - 0.5) * 4;
    p[i * 4] = 6 + 6 * g + warm * (6 + sin(u * 6) ** 2 * 7) * g + a * (15 + 48 * warm) + k;
    p[i * 4 + 1] = 8 + 4 * g + a * (34 - 10 * warm) + k;
    p[i * 4 + 2] = 19 + 18 * g + a * (72 + 48 * warm) + k;
    p[i * 4 + 3] = 255;
  }
  back.putImageData(image, 0, 0);
  ctx.drawImage(back.canvas, 0, 0, w, h);
  stars(ctx, w, h, 557, 1.55);
  for (let i = 0; i < (w * h) / 218; i++) {
    const u = rnd(),
      y = h * (0.86 - u * 0.82 + 0.09 * sin(u * 9) + (rnd() + rnd() + rnd() - 1.5) * 0.38);
    dot(ctx, u * w, y, rnd() * 0.68 + 0.14, 'rgba(221,223,255,' + (0.1 + rnd() * 0.55) + ')');
  }
  for (let j = 0; j < 22; j++) {
    const x = rnd() * w,
      y = rnd() * h,
      r = 2 + rnd() * 3;
    glow(ctx, x, y, 3 * r, 3 * r, '#9ac7ff85');
    path(
      ctx,
      [
        [x - r, y],
        [x - 0.5, y - 0.5],
        [x, y - r * 1.6],
        [x + 0.5, y - 0.5],
        [x + r, y],
        [x + 0.5, y + 0.5],
        [x, y + r * 1.6],
        [x - 0.5, y + 0.5],
      ],
      '#edfaffee',
    );
    dot(ctx, x, y, 1.05, 'white');
  }
  ctx.fillStyle = grad(
    ctx,
    0,
    h,
    [0, '#05061488'],
    [0.24, '#04041700'],
    [0.7, '#06071700'],
    [1, '#050611a0'],
  );
  ctx.fillRect(0, 0, w, h);
}
const sprites = new Map();
function planetSkin(i) {
  if (sprites.has('p' + i)) return sprites.get('p' + i);
  const size = 428,
    ctx = surface(size, size),
    im = ctx.createImageData(size, size),
    p = im.data;
  const cols = [
      [
        [40, 18, 116],
        [140, 100, 255],
        [255, 211, 248],
      ],
      [
        [10, 34, 93],
        [1, 157, 178],
        [114, 249, 171],
      ],
      [
        [126, 32, 72],
        [255, 104, 40],
        [255, 218, 126],
      ],
      [
        [94, 13, 105],
        [237, 65, 142],
        [255, 177, 185],
      ],
      [
        [12, 41, 115],
        [41, 133, 247],
        [148, 237, 255],
      ],
      [
        [108, 50, 28],
        [255, 163, 29],
        [255, 232, 164],
      ],
    ][i],
    rnd = random(456);
  for (let j = 0; j < size * size; j++) {
    const x = ((j % size) - size * 0.5 + 0.5) / (size * 0.5),
      y = (Math.floor(j / size) - size * 0.5 + 0.5) / (size * 0.5),
      d = x * x + y * y;
    if (d >= 1) continue;
    const z = sqrt(1 - d),
      u = x * 0.94 + y * 0.34,
      v = y * 0.94 - x * 0.34;
    const m = clouds(5 * u + z * 2 + 100 * i, 5 * v + z * 1.9, 6),
      a = clouds(11 * u + 5 * m, 13 * v - m * 4 + i * 14, 6);
    let tone, ice;
    if (i === 0 || i === 3 || i === 5) {
      const b = v * 0.87 + z * 0.29 + 0.044 * m + 0.022 * sin(6 * u + m * 6),
        n = clouds(u * 1.6 + m * 1.4, b * 29 + a, 5);
      tone =
        0.48 +
        0.22 * sin(b * 9 + 0.3) +
        0.1 * sin(b * 22 + 3) +
        0.65 * (n - 0.5) +
        0.08 * sin(122 * b + a * 4);
      ice = Math.max(0, n - 0.69) * 1.9;
    } else {
      tone = clamp((m - 0.385) * 2.7 + (a - 0.6) * 0.67, 0, 1);
      ice = clamp((a + 0.22 * m - 0.76) * 3.6, 0, 0.9);
    }
    const l = clamp(0.08 + 0.84 * z - 0.57 * x - 0.61 * y, 0, 1),
      edge = (1 - z) ** 2;
    for (let k = 0; k < 3; k++) {
      const t = clamp(tone * 2, 0, 2),
        base =
          t < 1
            ? cols[0][k] * (1 - t) + cols[1][k] * t
            : cols[1][k] * (2 - t) + cols[2][k] * (t - 1);
      const shade = base * (1 - ice) + [255, 238, 255][k] * ice;
      p[j * 4 + k] =
        [5, 3, 19][k] +
        (0.065 + 0.97 * l ** 1.47) * shade +
        edge * (0.22 + 0.72 * l) * cols[2][k] +
        (rnd() - 0.5) * 9;
    }
    p[j * 4 + 3] = clamp(((1 - d) * size) / 4, 0, 1) * 255;
  }
  ctx.putImageData(im, 0, 0);
  sprites.set('p' + i, ctx.canvas);
  return ctx.canvas;
}
function ring(c, r, front) {
  c.save();
  c.rotate(-0.355);
  const rnd = random(45);
  for (let j = 0; j < 107; j++) {
    const a = r * (1.18 + j * 0.007);
    if ((j > 68 && j < 75) || (j > 13 && j < 18) || j === 91) continue;
    c.globalAlpha = (0.17 + rnd() * 0.7) * (j < 24 || j > 97 ? 0.48 : 1);
    c.strokeStyle = j % 4 ? '#dfcfff' : '#9775ff';
    c.beginPath();
    c.lineWidth = 0.009 * r;
    c.ellipse(0, 0, a, a * 0.244, 0, front ? 0 : PI, front ? PI : TAU);
    c.stroke();
  }
  c.restore();
}
function sprite(o) {
  const i = o.color;
  if (!project(o)) {
    if (!sprites.has(i)) sprites.set(i, vidro(hues[i]));
    return sprites.get(i);
  }
  const key = 'planet' + i;
  if (sprites.has(key)) return sprites.get(key);
  const ctx = surface(840, 600),
    r = 210;
  ctx.translate(420, 300);
  glow(ctx, 0, 0, r * 1.42, r * 1.42, palette[i] + '69');
  if (i === 0) ring(ctx, r, false);
  ctx.drawImage(planetSkin(i), -r, -r, r * 2, r * 2);
  if (i === 0) ring(ctx, r, true);
  ctx.beginPath();
  ctx.arc(0, 0, r, 2.78, 5.4);
  ctx.strokeStyle = palette[i] + 'bd';
  ctx.lineWidth = 1.8;
  ctx.stroke();
  sprites.set(key, ctx.canvas);
  return ctx.canvas;
}
function paintObject(c, o, r, t = 0, stretch = 0) {
  const image = sprite(o);
  if (project(o)) {
    c.save();
    if (o.status === 'pause') c.filter = 'saturate(.15)';
    c.drawImage(image, -2 * r, (-r * 10) / 7, 4 * r, (r * 20) / 7);
    c.restore();
    if (o.status === 'block') glow(c, 0, -r * 0.5, r * 0.95, r * 0.65, '#fa4332ba');
    if (o.tasks.length) {
      const k = percent(o) / 100;
      if (k) {
        c.beginPath();
        c.arc(0, 0, r * 1.12, -PI * 0.5, -PI * 0.5 + k * TAU);
        c.lineWidth = 1.8;
        c.strokeStyle = palette[o.color];
        c.stroke();
        const x = r * 1.12 * sin(k * TAU),
          y = -r * 1.12 * cos(k * TAU);
        glow(c, x, y, 8, 8, palette[o.color]);
        dot(c, x, y, 2.25, '#fff');
      }
    }
  } else {
    const k = 1 + stretch + 0.018 * sin(t * 1.4 + o.id);
    c.scale(k, 1 / k);
    glow(c, 0, 0, r * 1.62, r * 1.62, palette[o.color] + '59');
    const s = (r * 320) / 144;
    c.drawImage(image, -s / 2, -s / 2, s, s);
  }
}
function thumb(o) {
  const c = surface(78, 56, 1.5);
  c.translate(39, 28);
  paintObject(c, o, project(o) ? 19 : 17);
  return '<img alt="" class="thumb" src="' + c.canvas.toDataURL() + '">';
}
