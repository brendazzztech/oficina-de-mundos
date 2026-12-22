// A câmera move o espaço de trabalho. O arquivo permanece ao alcance mesmo ao navegar.
const space = $('#space'),
  world = $('#world'),
  ctx = world.getContext('2d'),
  vault = $('#vault'),
  lens = $('#lens');
let W = 0,
  H = 0,
  small = false,
  D,
  scale = 1,
  dx = 0,
  dy = 0,
  tool = 'select',
  isolate = 0,
  source = 0;
let nodes = [],
  capture = null,
  target = 0,
  overVault = false,
  fall = null,
  hover = 0,
  view = 'map',
  clock = 0,
  focusLens = 0;
let lx = 0,
  ly = 0,
  lr = 82;
const pointers = new Map();
const coords = (o) => (small && o.mobile ? o.mobile : [o.x, o.y]);
function position(o) {
  const [x, y] = coords(o);
  return [W * (0.5 + (x - 0.5) * scale) + dx, H * (0.5 + (y - 0.5) * scale) + dy];
}
function normalized(x, y) {
  return [((x - dx) / W - 0.5) / scale + 0.5, ((y - dy) / H - 0.5) / scale + 0.5];
}
function radius(o) {
  const q = small
    ? clamp(Math.min(W / 392, H / 756), 0.74, 1.16)
    : clamp(Math.min(W / 1350, H / 810), 0.61, 1.4);
  return (
    (project(o)
      ? o.color === 0
        ? small
          ? 39
          : 86
        : small
          ? 30
          : 61
      : (small ? 18 : 33) * [1, 0.86, 1.04, 1.09, 0.92, 0.9][o.color]) *
    q *
    scale
  );
}
function placement(x = W * 0.5, y = H * 0.46, others = active()) {
  // Busca espaço livre perto do ponto inicial sem deslocar as outras ideias.
  let best = -Infinity,
    point;
  for (let i = 0; i < 500; i++) {
    const u = i ? W * (0.115 + 0.77 * ((i * 0.61803398875) % 1)) : x,
      v = i ? H * (0.18 + 0.61 * ((i * 0.41421356237) % 1)) : y;
    const d = Math.min(
      155,
      ...others.map((o) => {
        const [a, b] = position(o);
        return hypot(a - u, b - v) - radius(o);
      }),
    );
    const score =
      Math.min(d, small ? 76 : 140) -
      0.115 * hypot(u - x, v - y) -
      Math.max(0, 145 - hypot(u - holeX(), v - holeY()));
    if (score > best) {
      best = score;
      point = normalized(u, v);
    }
  }
  return point;
}
const holeX = () => W * (small ? 0.835 : 0.874),
  holeY = () => H * (small ? 0.795 : 0.781);
function configure() {
  if (!space.clientWidth) return;
  W = space.clientWidth;
  H = space.clientHeight;
  small = W < 750 && H > W * 0.88;
  D = Math.min(2, devicePixelRatio, Math.sqrt(3450000 / W / H));
  world.width = W * D;
  world.height = H * D;
  ctx.setTransform(D, 0, 0, D, 0, 0);
  cosmos(W, H);
  lx = W * 0.5;
  ly = H * 0.44;
  lr = small ? 68 : 91;
  vault.style.left = holeX() + 'px';
  vault.style.top = holeY() + 'px';
  dx = dy = 0;
  scale = 1;
  refreshMap();
  syncZoom();
}
function refreshMap() {
  if (!W) return;
  const all = active().filter((o) => !isolate || o.id === isolate || linked(isolate, o.id));
  const area = $('#objects');
  area.replaceChildren();
  nodes = all.map((o) => {
    const b = document.createElement('button');
    b.className = 'object ' + (project(o) ? 'planet' : '');
    b.dataset.id = o.id;
    b.style.setProperty('--tone', palette[o.color]);
    b.setAttribute('aria-label', typeName(o) + ' · ' + o.title);
    b.innerHTML =
      '<span>' +
      esc(o.title) +
      '</span>' +
      (project(o)
        ? '<small>' +
          (o.status !== 'auto' || !o.tasks.length
            ? phase(o)
            : countDone(o) + ' de ' + o.tasks.length + ' tarefas') +
          '</small>'
        : '');
    b.onpointerenter = () => (hover = o.id);
    b.onpointerleave = () => (hover = 0);
    b.onkeydown = (e) => {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        choose(o);
        return;
      }
      if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
      const [x, y] = position(o),
        k = e.shiftKey ? 38 : 12;
      relocate(
        o,
        x + k * ((e.key === 'ArrowRight') - (e.key === 'ArrowLeft')),
        y + k * ((e.key === 'ArrowDown') - (e.key === 'ArrowUp')),
      );
      document.querySelector('[data-id="' + o.id + '"]')?.focus({ preventScroll: true });
    };
    b.onfocus = () => {
      const [x, y] = position(o);
      if (x < 0 || y < 0 || x > W || y > H) centerOn(o);
    };
    area.append(b);
    const [x, y] = position(o);
    return { o, b, x, y, r: radius(o), vx: 0, vy: 0 };
  });
  vault.querySelector('span').innerText =
    'Arquivo' +
    (db.items.length > active().length ? ' · ' + (db.items.length - active().length) : '');
  $('#empty').hidden = !!nodes.length;
  render(0);
}
function orbit(c, n) {
  const a = n.r * (n.o.color === 0 ? 2.52 : 2.17),
    b = a * 0.69,
    k = n.o.color === 1 ? 0.34 : -0.32;
  c.save();
  c.translate(n.x, n.y);
  c.rotate(k);
  c.strokeStyle = palette[n.o.color] + '46';
  c.lineWidth = 0.9;
  c.beginPath();
  c.ellipse(0, 0, a, b, 0, 0, TAU);
  c.stroke();
  c.setLineDash([1.6, 6]);
  c.strokeStyle = palette[n.o.color] + '54';
  c.beginPath();
  c.ellipse(0, 0, a * 1.27, b * 1.27, 0, 0, TAU);
  c.stroke();
  c.setLineDash([]);
  for (let j = 0; j < 2; j++) {
    const t = clock * 0.055 + n.o.id * 3 + j * 4.35,
      x = a * cos(t),
      y = b * sin(t);
    const r = n.r * (j ? 0.065 : 0.106);
    glow(c, x, y, r * 2, r * 2, palette[n.o.color] + '55');
    dot(
      c,
      x,
      y,
      r,
      stops(c.createLinearGradient(x - r, y - r, x + r * 0.42, y + r), [
        'white',
        palette[n.o.color],
        '#101020',
      ]),
    );
  }
  c.restore();
}
function line(a, b, hot = false) {
  const c = ctx,
    x = (a.x + b.x) * 0.5 + (a.y - b.y) * 0.108,
    y = (a.y + b.y) * 0.5 + (b.x - a.x) * 0.108;
  c.save();
  c.beginPath();
  c.moveTo(a.x, a.y);
  c.quadraticCurveTo(x, y, b.x, b.y);
  c.strokeStyle = hot ? '#eee0ff' : '#b8acff9e';
  c.lineWidth = hot ? 1.75 : 1.1;
  if (!hot) c.setLineDash([3, 5]);
  c.stroke();
  const t = (0.57 + a.o.id * 0.32 + b.o.id * 0.147 + clock * 0.042) % 1,
    v = 1 - t;
  const X = v * v * a.x + 2 * v * t * x + t * t * b.x,
    Y = v * v * a.y + 2 * v * t * y + t * t * b.y;
  glow(c, X, Y, 8, 8, '#c4acfcca');
  dot(c, X, Y, 1.6, '#f7e7ff');
  c.restore();
}
function render(dt) {
  if (!W || view !== 'map') return;
  if (!reduce.matches) clock += dt;
  const c = ctx;
  c.clearRect(0, 0, W, H);
  const dragging = capture?.moved && capture.kind === 'object' ? capture : null;
  for (const n of nodes) {
    const { o, b } = n;
    n.r = radius(o);
    if (dragging?.id === o.id) {
      const { x, y } = dragging;
      // Integração da mola com passos curtos, independente da taxa da tela.
      for (let j = 0; j < 4; j++) {
        const d = dt / 4;
        n.vx += ((x - n.x) * 1060 - 48 * n.vx) * d;
        n.vy += ((y - n.y) * 1060 - 48 * n.vy) * d;
        n.x += n.vx * d;
        n.y += n.vy * d;
      }
      if (reduce.matches) {
        n.x = x;
        n.y = y;
      }
    } else {
      [n.x, n.y] = position(o);
      n.y += sin(clock * 0.77 + o.id) * 2;
    }
    if (fall?.id === o.id) {
      const a = fall.angle + fall.f ** 2 * 4,
        t = fall.dist * (1 - fall.f);
      n.x = holeX() + t * cos(a);
      n.y = holeY() + t * sin(a);
      n.r *= 1 - fall.f;
    }
    const r = Math.max(n.r, 22),
      px = Math.round(n.x),
      py = Math.round(n.y);
    b.style.transform = 'translate3d(' + px + 'px,' + py + 'px,0) translate(-50%,-50%)';
    b.style.width = b.style.height = 2 * r + 'px';
    b.style.setProperty('--r', n.r + 'px');
    b.classList.toggle('flash', source === o.id || target === o.id || hover === o.id);
    b.style.visibility = fall?.id === o.id ? 'hidden' : 'visible';
    if (project(o) && !fall?.id) orbit(c, n);
  }
  const lookup = new Map(nodes.map((n) => [n.o.id, n]));
  for (const [a, b] of db.links)
    if (lookup.has(a) && lookup.has(b))
      line(lookup.get(a), lookup.get(b), [a, b].includes(source || hover));
  if (dragging && target && lookup.has(target))
    line(lookup.get(dragging.id), lookup.get(target), true);
  for (const n of nodes) {
    if (n.x < -3 * n.r || n.x > W + 3 * n.r || n.y < -3 * n.r || n.y > H + 3 * n.r) continue;
    c.save();
    c.translate(n.x, n.y);
    if (n.b.classList.contains('flash')) {
      glow(c, 0, 0, n.r * 1.8, n.r * 1.8, palette[n.o.color] + '88');
      c.beginPath();
      c.arc(0, 0, n.r + 7, 0, TAU);
      c.strokeStyle = '#fff9';
      c.stroke();
    }
    paintObject(
      c,
      n.o,
      n.r,
      clock,
      dragging?.id === n.o.id ? Math.min(0.18, hypot(n.vx, n.vy) * 0.00022) : 0,
    );
    c.restore();
  }
  if (fall) {
    fall.f = Math.min(1, fall.f + dt * (reduce.matches ? 9 : 1.95));
    if (fall.f >= 1) {
      const o = item(fall.id);
      fall = null;
      if (o) archive(o);
      return;
    }
  }
  if (tool === 'lens') refract();
}
// A lente lê apenas os pixels próximos ao ponto de inspeção.
let glassBuffer, glassImage, glassOut, distortion;
function refract() {
  const r = lr,
    d = r * 2;
  if (!glassBuffer || glassBuffer.canvas.width !== d) {
    glassBuffer = surface(d, d);
    glassOut = lens.querySelector('canvas').getContext('2d');
    glassOut.canvas.width = glassOut.canvas.height = d;
    glassImage = glassOut.createImageData(d, d);
    distortion = new Int32Array(d * d);
    for (let j = 0; j < d * d; j++) {
      const x = (j % d) - r,
        y = Math.floor(j / d) - r,
        f = hypot(x, y) / r;
      const u = 0.59 + 0.13 * f * f + 0.27 * f ** 8 - 0.21 * Math.exp(-(((f - 0.94) / 0.037) ** 2));
      distortion[j] = 4 * ((r + Math.round(y * u)) * d + r + Math.round(x * u));
    }
  }
  lens.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + lx + 'px;top:' + ly + 'px';
  const c = glassBuffer;
  c.fillStyle = '#090919';
  c.fillRect(0, 0, d, d);
  for (const layer of [$('#sky'), world]) c.drawImage(layer, r - lx, r - ly, W, H);
  const p = c.getImageData(0, 0, d, d).data;
  for (let j = 0; j < d * d; j++)
    for (let k = 0; k < 4; k++) glassImage.data[4 * j + k] = p[distortion[j] + k];
  glassOut.putImageData(glassImage, 0, 0);
  const current = nodes
    .filter((n) => hypot(n.x - lx, n.y - ly) < r * 0.77 + n.r)
    .sort((a, b) => hypot(a.x - lx, a.y - ly) - hypot(b.x - lx, b.y - ly))[0]?.o;
  if (current?.id !== focusLens) {
    focusLens = current?.id;
    const card = lens.querySelector('button');
    card.hidden = !current;
    if (current)
      card.innerHTML =
        '<b>' +
        esc(current.title) +
        '</b><small>' +
        esc(phase(current)) +
        ' · ' +
        neighbors(current.id).length +
        ' conexões</small>' +
        esc((current.note || 'Ver detalhes').slice(0, 90)) +
        icon('right');
  }
  lens.classList.toggle('above', ly > H * 0.51);
  lens.querySelector('button').style.left = clamp(lx, 124, W - 124) - lx + r + 'px';
}
function syncZoom() {
  $('#zoom .value span').textContent = Math.round(scale * 100) + '%';
}
function zoom(value, x = W * 0.5, y = H * 0.5) {
  const next = clamp(value, 0.25, 3.5),
    k = next / scale;
  dx = x - W / 2 - (x - W / 2 - dx) * k;
  dy = y - H / 2 - (y - H / 2 - dy) * k;
  scale = next;
  syncZoom();
}
function fit() {
  dx = dy = 0;
  scale = 1;
  const pts = nodes.map((n) => coords(n.o));
  if (pts.some(([x, y]) => x < 0.07 || x > 0.93 || y < 0.08 || y > 0.92)) {
    const xs = pts.map((p) => p[0]),
      ys = pts.map((p) => p[1]);
    const a = Math.min(...xs),
      b = Math.max(...xs),
      c = Math.min(...ys),
      d = Math.max(...ys);
    scale = Math.min(1, 0.74 / (b - a), 0.66 / (d - c));
    dx = (1 - b - a) * 0.5 * W * scale;
    dy = (1 - c - d) * 0.5 * H * scale;
  }
  syncZoom();
}
function centerOn(o) {
  dx = dy = 0;
  scale = 1;
  const [x, y] = position(o);
  dx = W * 0.5 - x;
  dy = H * 0.46 - y;
  syncZoom();
}
function relocate(o, x, y) {
  const xy = normalized(x, y);
  if (small) o.mobile = xy;
  else [o.x, o.y] = xy;
  save('Moveu ' + o.title, o.id);
}
function choose(o) {
  if (tool === 'link') {
    if (!source) {
      source = o.id;
      hint();
      return;
    }
    if (source !== o.id) toggleLink(item(source), o);
    mode('select');
    return;
  }
  if (tool === 'lens') {
    [lx, ly] = position(o);
    return;
  }
  detail(o);
}
function local(e) {
  const box = space.getBoundingClientRect();
  return [e.clientX - box.left, e.clientY - box.top];
}
function pinch() {
  const [[a, b], [u, v]] = Array.from(pointers.values());
  return { d: Math.max(1, hypot(u - a, v - b)), x: (u + a) / 2, y: (v + b) / 2 };
}
function clearGesture() {
  capture = null;
  overVault = false;
  target = 0;
  vault.classList.remove('pull');
  space.classList.remove('moving');
  hint();
}
space.onpointerdown = (e) => {
  if (
    e.button !== 0 ||
    fall ||
    e.target.closest('button:not(.object),#workspace,#empty,#hint,#zoom,#tools,#lower,#undo')
  )
    return;
  const [x, y] = local(e);
  pointers.set(e.pointerId, [x, y]);
  space.setPointerCapture(e.pointerId);
  if (pointers.size > 1) {
    clearGesture();
    capture = { kind: 'pinch', ...pinch() };
    return;
  }
  const id = +e.target.closest('[data-id]')?.dataset.id,
    n = nodes.find((n) => n.o.id === id);
  const kind = tool === 'lens' ? 'lens' : n && tool !== 'pan' ? 'object' : 'pan';
  capture = {
    kind,
    id,
    x,
    y,
    a: x,
    b: y,
    startX: dx,
    startY: dy,
    ox: (n?.x || 0) - x,
    oy: (n?.y || 0) - y,
  };
  if (kind === 'lens' && !lens.contains(e.target)) {
    lx = x;
    ly = y;
  }
};
space.onpointermove = (e) => {
  if (!capture || !pointers.has(e.pointerId)) return;
  const [x, y] = local(e);
  pointers.set(e.pointerId, [x, y]);
  const g = capture;
  if (g.kind === 'pinch') {
    const v = pinch();
    zoom((scale * v.d) / g.d, g.x, g.y);
    dx += v.x - g.x;
    dy += v.y - g.y;
    Object.assign(g, v);
    return;
  }
  if (hypot(x - g.a, y - g.b) > 4) g.moved = true;
  if (!g.moved) return;
  space.classList.add('moving');
  if (g.kind === 'pan') {
    dx = g.startX + x - g.a;
    dy = g.startY + y - g.b;
    return;
  }
  if (g.kind === 'lens') {
    lx = clamp(lx + x - g.x, lr * 0.6, W - lr * 0.6);
    ly = clamp(ly + y - g.y, lr * 0.6, H - lr * 0.6);
    g.x = x;
    g.y = y;
    return;
  }
  g.x = x + g.ox;
  g.y = y + g.oy;
  const o = item(g.id),
    old = target,
    prev = overVault;
  overVault = hypot(g.x - holeX(), g.y - holeY()) < (small ? 42 : 68) + radius(o) * 0.33;
  const nearby = nodes
    .filter((n) => n.o !== o && hypot(n.x - g.x, n.y - g.y) < (n.r + radius(o)) * 0.98)
    .sort((a, b) => hypot(a.x - g.x, a.y - g.y) - hypot(b.x - g.x, b.y - g.y));
  target = overVault ? 0 : nearby[0]?.o.id || 0;
  if (prev !== overVault || target !== old) {
    vault.classList.toggle('pull', overVault);
    hint();
  }
};
space.onpointerup = space.onpointercancel = (e) => {
  pointers.delete(e.pointerId);
  const g = capture,
    other = item(target),
    drop = overVault;
  clearGesture();
  if (!g || g.kind !== 'object' || e.type === 'pointercancel') return;
  const o = item(g.id);
  if (!g.moved) {
    choose(o);
    return;
  }
  if (drop) {
    const x = g.x - holeX(),
      y = g.y - holeY();
    fall = { id: o.id, dist: Math.max(hypot(x, y), 48), angle: Math.atan2(y, x), f: 0 };
    return;
  }
  if (other) {
    if (!project(o) && !project(other) && tool !== 'link') mergePanel(o, other);
    else if (!linked(o.id, other.id)) toggleLink(o, other);
    else notify('Estes objetos já estão conectados.');
    return;
  }
  relocate(o, g.x, g.y);
};
space.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    zoom(scale * Math.exp(-e.deltaY * 0.0018), ...local(e));
  },
  { passive: false },
);

// O clique de compatibilidade do touch pode chegar depois de um painel
// substituir o conteúdo sob o dedo. Uma nova pressão sempre abre outro gesto.
let consumedTouch = false;
document.addEventListener(
  'pointerdown',
  () => {
    consumedTouch = false;
  },
  true,
);
document.addEventListener(
  'pointerup',
  (e) => {
    if (e.pointerType === 'touch' && capture) consumedTouch = true;
  },
  true,
);
document.addEventListener(
  'click',
  (e) => {
    if (consumedTouch && e.detail > 0) {
      consumedTouch = false;
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true,
);

// Ajuste opcional. Conexões atraem os pares e uma distância mínima
// resguarda espaço para os nomes. Uma transação desfaz todo o ajuste.
function organize() {
  isolate = 0;
  setView('map');
  fit();
  scale = 1;
  dx = dy = 0;
  const all = active();
  if (!all.length) {
    notify('Crie uma ideia para começar.');
    return;
  }
  const points = all.map((o) => {
    const [x, y] = position(o);
    return { o, x: clamp(x, 0, W), y: clamp(y, 0, H), size: radius(o) + (small ? 23 : 38) };
  });
  const byId = new Map(points.map((p) => [p.o.id, p]));
  const edges = visibleLinks().map((pair) => pair.map((id) => byId.get(id)));
  function adjust(a, b, target, force, pushOnly = false) {
    const x = b.x - a.x,
      y = b.y - a.y,
      d = hypot(x, y);
    if (pushOnly && d > target) return;
    const k = ((d - target) * force) / Math.max(0.001, d);
    const u = d ? k * x : 2,
      v = d ? k * y : 2;
    a.x += u;
    a.y += v;
    b.x -= u;
    b.y -= v;
  }
  for (let j = 0; j < 95; j++) {
    for (const p of points) {
      p.x += (W * 0.5 - p.x) * 0.007;
      p.y += (H * 0.46 - p.y) * 0.009;
    }
    for (const [a, b] of edges) adjust(a, b, a.size + b.size + (small ? 50 : 115), 0.047);
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let k = i + 1; k < points.length; k++) {
        const b = points[k];
        adjust(a, b, a.size + b.size + 10, 0.43, true);
      }
      adjust(a, { x: holeX(), y: holeY() }, a.size + (small ? 54 : 80), 0.75, true);
      a.y = Math.max(80 + a.size * 0.42, a.y);
    }
  }
  for (const p of points) {
    const value = normalized(p.x, p.y);
    if (small) p.o.mobile = value;
    else [p.o.x, p.o.y] = value;
  }
  save('Organizou o mapa por conexões', ...all.map((o) => o.id));
  fit();
  notify('Objetos reorganizados', 'undo', 'Desfazer');
}
