const volta = Math.PI * 2;
const segundosUniverso = 65;
const limitar = (n, max) => Math.max(0, Math.min(n, max));

// Distribui os astros pela distância percorrida, inclusive nas curvas em telas estreitas.
function percurso(ponto) {
  const passos = 180;
  const distancias = [0];
  let [x, y] = ponto(0);
  for (let i = 1; i <= passos; i++) {
    const [px, py] = ponto(i * volta / passos);
    distancias.push(distancias[i - 1] + Math.hypot(px - x, py - y));
    x = px;
    y = py;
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

// Um percurso por todo o céu. As distâncias incluem a área das legendas.
function caminhosDoUniverso(campo, astros, tempo) {
  const { clientWidth: largura, clientHeight: altura } = campo;
  const { offsetWidth: w, offsetHeight: h } = astros[0];
  const rx = Math.max(1, largura - w) / (2 * w);
  const ry = Math.max(1, altura - h) / (2 * h);
  const inclinacao = Math.min(.30, .1 + Math.max(0, rx - 1.3) * .55);
  const curva = n => n * (1.4 - .4 * n * n);
  const angulo = percurso(a => [rx * curva(Math.cos(a)), ry * curva(Math.sin(a - inclinacao))]);
  // Reserva o trecho mais próximo do disco salvo antes de distribuir as galáxias.
  // Uma única escolha por sessão evita saltos no redimensionamento e na volta.
  if (tempo.partida === undefined) {
    tempo.partida = .725;
    const indice = astros.findIndex(b => b.hasAttribute('data-abismo-home'));
    const disco = astros[indice];
    if (disco?.dataset.posicaoX !== undefined) {
      const dx = (disco.dataset.posicaoX - .5) * largura;
      const dy = (disco.dataset.posicaoY - .5) * altura;
      let menor = Infinity;
      for (let i = 0; i < 120; i++) {
        const a = angulo(i / 120);
        const distancia = Math.hypot(dx - rx * w * curva(Math.cos(a)), dy - ry * h * curva(Math.sin(a - inclinacao)));
        if (distancia >= menor) continue;
        menor = distancia;
        tempo.partida = i / 120 - indice / astros.length;
      }
    }
  }
  return astros.map((botao, i) => {
    const abismo = botao.hasAttribute('data-abismo-home');
    const maxX = largura - botao.offsetWidth, maxY = altura - botao.offsetHeight;
    const partida = tempo.partida + i / astros.length;
    const { posicaoX, posicaoY, mapaId } = botao.dataset;
    const referencia = tempo.soltos.get(abismo ? 'abismo' : mapaId) ?? 0;
    // O Buraco Negro guarda o centro do disco. As galáxias guardam o canto do botão.
    const meioX = botao.offsetWidth / 2, meioY = botao.offsetHeight / 2;
    const origemX = abismo ? posicaoX * largura - meioX : posicaoX * maxX;
    const origemY = abismo ? posicaoY * altura - meioY : posicaoY * maxY;
    return {
      botao, maxX, maxY, abismo, meioX, meioY, referencia,
      ponto(fase) {
        const pulso = fase * volta + i * 2.4;
        const a = angulo(partida + fase + .004 * Math.sin(pulso));
        const raio = abismo ? .955 + .04 * Math.cos(pulso * 2) : .96 + .03 * Math.cos(pulso);
        const x = maxX / 2 * (1 + raio * curva(Math.cos(a)));
        const y = maxY / 2 * (1 + raio * curva(Math.sin(a - inclinacao)));
        const profundidade = Math.sin(pulso + .7);
        if (posicaoX === undefined) return { x, y, profundidade };
        // Ao soltar, sai suavemente do ponto salvo e retoma o percurso completo.
        const t = limitar((fase - referencia) * 4, 1);
        const f = t * t * (3 - 2 * t);
        return { x: origemX + (x - origemX) * f, y: origemY + (y - origemY) * f, profundidade };
      },
    };
  });
}

// Dentro da galáxia, o disco se move no espaço interno das órbitas.
// Só um gesto explícito de arrasto pode acionar o arquivamento.
function caminhoDoDisco(botao, tempo, w, h, cx, cy) {
  const meioX = botao.offsetWidth / 2, meioY = botao.offsetHeight / 2;
  const maxX = w - meioX * 2, maxY = h - meioY * 2;
  const { posicaoX, posicaoY } = botao.dataset;
  const x = limitar((posicaoX === undefined ? cx : posicaoX * w) - meioX, maxX);
  const y = limitar((posicaoY === undefined ? cy : posicaoY * h) - meioY, maxY);
  const referencia = tempo.soltos.get('abismo') ?? 0;
  return {
    botao, abismo: true, meioX, meioY, maxX, maxY,
    ponto(fase) {
      const a = (fase - referencia) * volta;
      if (posicaoX === undefined) {
        return {
          x: x + w * .19 * Math.cos(a),
          y: y + h * .18 * Math.sin(a),
        };
      }
      return {
        x: x + Math.min(x, maxX - x, w * .105) * Math.sin(a),
        y: y - Math.min(y, maxY - y, h * .064) * Math.sin(a * 2),
      };
    },
  };
}

export function criarOrbitas({ reduzido, ocupado, desenharFios, animarDisco, iluminar, aoPausar }) {
  let campo, astros = [], tempo, quadro, anterior, apontando, universo;
  const relogios = new Map();
  let trajetorias = [];

  function posicionar(atualizarLuz = true) {
    const disco = universo && trajetorias.find(t => t.abismo);
    const centro = disco && disco.ponto(tempo.fase);
    for (const { botao, ponto, maxX, maxY, abismo, meioX, meioY, referencia } of trajetorias) {
      let { x, y, profundidade } = ponto(tempo.fase);
      if (abismo) {
        botao.style.setProperty('--abismo-x', (limitar(x, maxX) + meioX) + 'px');
        botao.style.setProperty('--abismo-y', (limitar(y, maxY) + meioY) + 'px');
        continue;
      }
      // Desvio limitado e reversível. Preserva o ponto de soltura e as legendas.
      if (centro && !reduzido()) {
        const dx = centro.x + disco.meioX - x - meioX;
        const dy = centro.y + disco.meioY - y - meioY;
        const d = Math.hypot(dx, dy);
        const alcance = 2.6 * Math.max(meioX, meioY);
        const peso = limitar((tempo.fase - referencia)*32, 1) * limitar((d - 1.75*meioX)/80, 1);
        const f = peso * 32 / (d || 1) / (1 + (d/alcance)**3);
        x += (dx - .45*dy)*f;
        y += (dy + .45*dx)*f;
      }
      // A estrela está no centro das órbitas. O eixo vertical do WebGL é invertido.
      if (!universo && atualizarLuz) {
        iluminar(botao.querySelector('canvas'), tempo.segundos,
          maxX / 2 - limitar(x, maxX), limitar(y, maxY) - maxY / 2, profundidade);
      }
      botao.style.transform = 'translate3d(' + limitar(x, maxX) + 'px,' + limitar(y, maxY) + 'px,0)';
      // Perspectiva de uma câmera inclinada: quem passa à frente cresce e encobre
      // a estrela, quem passa atrás encolhe e some por trás dela.
      const k = limitar(profundidade + 1, 2) - 1;
      const perspectiva = universo ? 1 + k * .15 : 1 / (1 - k * .27);
      botao.style.setProperty('--escala-astro', perspectiva.toFixed(3));
      botao.style.setProperty('--plano', Math.round(50 + k * 40));
    }
    desenharFios();
  }

  function medir() {
    if (!campo || !astros.length || !campo.clientWidth) return;
    if (universo) {
      trajetorias = caminhosDoUniverso(campo, astros, tempo);
      return posicionar();
    }
    const w = campo.clientWidth, h = campo.clientHeight;
    const maxX = w - astros[0].offsetWidth, maxY = h - astros[0].offsetHeight;
    const cx = w / 2, cy = maxY / 2 + astros[0].querySelector('canvas').offsetHeight / 2;
    campo.style.setProperty('--centro-y', cy + 'px');
    const rx = Math.max(1, maxX / 2 - 4);
    const ry = Math.max(1, maxY / 2 - 6);
    const inclinacao = -.18 * ry / rx;
    const raioY = ry * Math.sqrt(1 - .18 ** 2);
    const angulo = percurso(a => [rx * Math.cos(a), raioY * Math.sin(a) + inclinacao * rx * Math.cos(a)]);
    const interno = Math.max(w < 500 ? .87 : .73, Math.min(.92, 137 / ry));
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
    const disco = campo.querySelector('[data-destino-arquivo]');
    trajetorias.push(caminhoDoDisco(disco, tempo, w, h, cx, cy));
    const trilhas = campo.querySelector('.trilhas');
    trilhas.innerHTML = [...curvas].map(matriz =>
      '<circle r="1" vector-effect="non-scaling-stroke" transform="matrix(' + matriz + ')"/>').join('');
    posicionar();
  }

  function animar(agora) {
    if (!campo || document.hidden || reduzido() || tempo.pausa) return;
    quadro = requestAnimationFrame(animar);
    if (agora - anterior < 30) return;
    const dt = Math.min(70, agora - anterior);
    anterior = agora;
    if (ocupado() || apontando || campo.matches(':has(.orbita:focus-visible, .atalho-abismo:focus-visible)') ||
        document.querySelector('dialog[open]')) return;
    tempo.fase += dt / (universo ? segundosUniverso * 1000 : Math.max(44000, astros.length * 7600));
    tempo.segundos += dt / 1000;
    const atualizarLuz = tempo.segundos - tempo.ultimoGiro >= Math.max(.065, astros.length * .012);
    if (atualizarLuz) {
      tempo.ultimoGiro = tempo.segundos;
      animarDisco(campo.querySelector('[data-modelo=abismo]'), tempo.segundos);
    }
    posicionar(atualizarLuz);
  }

  function sincronizar() {
    cancelAnimationFrame(quadro);
    if (!campo) return;
    const controle = campo.parentElement.querySelector('[data-cmd=pausarOrbitas]');
    const { pausa } = tempo;
    controle.hidden = reduzido();
    controle.title = (pausa ? 'Retomar ' : 'Pausar ') + (universo ? 'galáxias' : 'órbitas');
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
    astros = campo ? [...campo.querySelectorAll('.orbita, [data-abismo-home]')] : [];
    if (!campo) return;
    const chave = campo.dataset.sistema;
    universo = chave === 'universo';
    if (!relogios.has(chave)) relogios.set(chave, { fase: 0, segundos: 0, ultimoGiro: 0, pausa: false, soltos: new Map() });
    tempo = relogios.get(chave);
    if (universo) {
      campo.style.setProperty('--extras', Math.max(0, astros.length - 5));
    } else {
      const compacto = astros.length > 5;
      campo.classList.toggle('compacto', compacto);
      campo.style.setProperty('--altura-sistema', astros.length * (compacto ? 78 : 89) + 'px');
    }
    campo.onpointermove = e => {
      if (e.pointerType === 'mouse') apontando = e.target.closest('.orbita, .atalho-abismo');
    };
    campo.onpointerleave = () => { apontando = null; };
    sincronizar();
  }

  document.addEventListener('visibilitychange', sincronizar);
  window.addEventListener('oficina-movimento', sincronizar);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', sincronizar);
  return {
    atualizar, medir,
    segundos(scope) { return relogios.get(String(scope ?? 'universo'))?.segundos ?? 0; },
    alternar() { tempo.pausa = !tempo.pausa; sincronizar(); if (tempo.pausa) aoPausar?.(); },
    soltar(id) { if (campo) tempo.soltos.set(String(id), tempo.fase); },
    limpar() { atualizar(null); relogios.clear(); },
  };
}
