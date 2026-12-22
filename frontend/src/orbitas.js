const volta = Math.PI * 2;
const limitar = (n, max) => Math.max(0, Math.min(n, max));

// Parametrização por comprimento de arco para manter os planetas separados
// nas extremidades da elipse, inclusive em telas estreitas.
function percurso(rx, ry, inclinacao) {
  const passos = 180;
  const distancias = [0];
  for (let i = 1; i <= passos; i++) {
    const a = (i - .5) * volta / passos;
    const dx = -rx * Math.sin(a);
    const dy = ry * Math.cos(a) + inclinacao * dx;
    distancias.push(distancias[i - 1] + Math.hypot(dx, dy));
  }
  return fase => {
    const d = (fase - Math.floor(fase)) * distancias[passos];
    let lo = 0, hi = passos;
    while (hi - lo > 1) {
      const meio = (lo + hi) >> 1;
      if (distancias[meio] > d) hi = meio;
      else lo = meio;
    }
    const parte = (d - distancias[lo]) / (distancias[hi] - distancias[lo]);
    return volta * (lo + parte) / passos;
  };
}

export function criarOrbitas({ reduzido, ocupado, desenharFios }) {
  let campo, astros = [], tempo, quadro, anterior, apontando, pausa = false;
  const relogios = new Map();
  let trajetorias = [];

  function posicionar() {
    for (const { botao, ponto, maxX, maxY } of trajetorias) {
      const { x, y, profundidade } = ponto(tempo.fase);
      botao.style.transform = 'translate3d(' + limitar(x, maxX) + 'px,' + limitar(y, maxY) + 'px,0)';
      botao.style.setProperty('--escala-astro', (1 + profundidade * .115).toFixed(3));
    }
    desenharFios();
  }

  function medir() {
    if (!campo || !astros.length || !campo.clientWidth) return;
    const w = campo.clientWidth, h = campo.clientHeight;
    const maxX = w - astros[0].offsetWidth, maxY = h - astros[0].offsetHeight;
    const cx = w / 2, cy = maxY / 2 + astros[0].querySelector('canvas').offsetHeight / 2;
    campo.style.setProperty('--centro-y', cy + 'px');
    const rx = Math.max(1, maxX / 2 - 4);
    const ry = Math.max(1, maxY / 2 - 6);
    const inclinacao = -.18 * ry / rx;
    const raioY = ry * Math.sqrt(1 - .18 ** 2);
    const angulo = percurso(rx, raioY, inclinacao);
    const interno = w < 500 ? .87 : .73;
    const curvas = new Set();
    trajetorias = astros.map((botao, i) => {
      const { posicaoX, posicaoY, mapaId } = botao.dataset;
      const manual = posicaoX !== undefined;
      let xx = rx, xy = inclinacao * rx, yx = 0, yy = raioY;
      const referencia = tempo.soltos.get(mapaId) ?? 0;
      if (manual) {
        // A primeira coluna é o ponto solto. A outra define a tangente,
        // limitando a elipse à área disponível mesmo nos cantos.
        xx = (Number(posicaoX) - .5) * maxX;
        xy = (Number(posicaoY) - .5) * maxY;
        const fator = Math.hypot(xx / rx, xy / raioY);
        yx = -Math.sign(xy) * Math.min(Math.abs(xy * rx / raioY),
          Math.sqrt(Math.max(0, (maxX / 2) ** 2 - xx ** 2)));
        yy = Math.sign(xx) * Math.min(Math.abs(xx * raioY / rx),
          Math.sqrt(Math.max(0, (maxY / 2) ** 2 - xy ** 2)));
        if (fator < .01) yy = raioY * .12;
      } else if (i % 2 && astros.length <= 6) {
        xx *= interno;
        xy *= interno;
        yy *= interno;
      }
      curvas.add([xx, xy, yx, yy, cx, cy].join(' '));
      return {
        botao, maxX, maxY,
        ponto(fase) {
          const a = manual ? (fase - referencia) * volta
            : angulo(.595 + i / astros.length + fase);
          const x = xx * Math.cos(a) + yx * Math.sin(a);
          const y = xy * Math.cos(a) + yy * Math.sin(a);
          return { x: maxX / 2 + x, y: maxY / 2 + y, profundidade: y / ry };
        },
      };
    });
    const trilhas = campo.querySelector('.trilhas');
    trilhas.innerHTML = [...curvas].map(matriz =>
      '<circle r="1" vector-effect="non-scaling-stroke" transform="matrix(' + matriz + ')"/>').join('');
    posicionar();
  }

  function animar(agora) {
    if (!campo || document.hidden || reduzido() || pausa) return;
    quadro = requestAnimationFrame(animar);
    if (agora - anterior < 30) return;
    const dt = Math.min(70, agora - anterior);
    anterior = agora;
    if (ocupado() || apontando || campo.matches(':has(.orbita:focus-visible)') ||
        document.querySelector('dialog[open]')) return;
    tempo.fase += dt / Math.max(44000, astros.length * 7600);
    posicionar();
  }

  function sincronizar() {
    cancelAnimationFrame(quadro);
    if (!campo) return;
    const controle = campo.parentElement.querySelector('[data-cmd=pausarOrbitas]');
    controle.hidden = reduzido();
    controle.title = pausa ? 'Retomar órbitas' : 'Pausar órbitas';
    controle.setAttribute('aria-label', controle.title);
    controle.setAttribute('aria-pressed', String(pausa));
    anterior = performance.now();
    if (!pausa && !reduzido() && !document.hidden) quadro = requestAnimationFrame(animar);
  }

  function atualizar(novo) {
    cancelAnimationFrame(quadro);
    campo = novo;
    trajetorias = [];
    apontando = null;
    astros = campo ? [...campo.querySelectorAll('.orbita')] : [];
    if (!campo) return;
    const chave = campo.dataset.sistema;
    if (!relogios.has(chave)) relogios.set(chave, { fase: 0, soltos: new Map() });
    tempo = relogios.get(chave);
    const compacto = astros.length > 5;
    campo.classList.toggle('compacto', compacto);
    campo.style.setProperty('--altura-sistema', Math.max(392, astros.length * (compacto ? 78 : 89)) + 'px');
    campo.onpointermove = e => {
      if (e.pointerType === 'mouse') apontando = e.target.closest('.orbita');
    };
    campo.onpointerleave = () => { apontando = null; };
    sincronizar();
  }

  document.addEventListener('visibilitychange', sincronizar);
  window.addEventListener('oficina-movimento', sincronizar);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', sincronizar);
  return {
    atualizar, medir,
    alternar() { pausa = !pausa; sincronizar(); },
    soltar(id) { if (campo) tempo.soltos.set(String(id), tempo.fase); },
    limpar() { atualizar(null); relogios.clear(); pausa = false; },
  };
}
