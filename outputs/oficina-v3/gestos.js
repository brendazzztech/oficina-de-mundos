// Os botões continuam recebendo cliques e foco até o gesto passar do limiar de arrasto.
function gestosDoMapa(mapa, { mover, conectar, relacoes, focoAtual, investigar, arquivar, soltarAbismo, animarDisco, iluminar, aoPausar, explorando }) {
  let gesto = null;
  let bloqueiaClique = false;
  let campo = null;
  const layout = new ResizeObserver(atualizarLayout);
  const orbitas = OficinaHome.criarOrbitas({
    reduzido: movimentoReduzido,
    ocupado: () => gesto || explorando?.() || campo?.dataset.gesto !== 'mover' || campo?.hasAttribute('data-editar'),
    desenharFios: desenhar, animarDisco, iluminar, aoPausar,
  });
  const idDe = (elemento) => Number(elemento.dataset.mapaId);
  const orbits = () => [...campo.querySelectorAll('[data-mapa-id]')];
  const arte = (elemento) => elemento.querySelector('canvas') || elemento;

  function limites(elemento) {
    return {
      width: Math.max(0, campo.clientWidth - elemento.offsetWidth),
      height: Math.max(0, campo.clientHeight - elemento.offsetHeight),
    };
  }

  function posicionarGrupos() {
    if (campo?.hasAttribute('data-sistema')) return orbitas.medir();
    if (!campo?.classList.contains('mapa-livre')) return;
    const grupos = [...campo.querySelectorAll('.orbita[data-posicao-x]')];
    for (const g of grupos) {
      g.style.left = '';
      g.style.top = '';
    }
    const box = campo.getBoundingClientRect();
    const placements = grupos.map((g) => {
      const natural = g.getBoundingClientRect();
      const { width, height } = limites(g);
      return [g, Number(g.dataset.posicaoX) * width - (natural.left - box.left),
        Number(g.dataset.posicaoY) * height - (natural.top - box.top)];
    });
    for (const [g, x, y] of placements) {
      g.style.left = x + 'px';
      g.style.top = y + 'px';
    }
  }

  function atualizarLayout() {
    if (!gesto?.arrastou) posicionarGrupos();
    desenhar();
  }

  function pontoNoMapa(elemento, left, top) {
    const box = campo.getBoundingClientRect();
    const { width, height } = limites(elemento);
    const x = clamp(left - box.left, 0, width);
    const y = clamp(top - box.top, 0, height);
    return {
      left: box.left + x,
      top: box.top + y,
      x, y,
      position: { x: width ? x / width : 0, y: height ? y / height : 0 },
    };
  }

  function centro(elemento) {
    const box = arte(elemento).getBoundingClientRect();
    return [box.left + box.width / 2, box.top + box.height / 2];
  }

  // Reaproveita os nós SVG durante as órbitas. Só mudam as coordenadas.
  let constelacao;
  function prepararFios() {
    const svg = campo?.querySelector('.fios-do-mapa');
    constelacao = null;
    if (!svg) return;
    const astros = new Map(orbits().map(o => [idDe(o), o]));
    const pares = relacoes().filter(({ from, to }) => astros.has(from) && astros.has(to));
    // Abre espaço para as legendas mesmo quando duas órbitas se cruzam.
    const legendas = pares.length ? [...astros.values()].map(o => o.querySelector('strong')) : [];
    svg.innerHTML = '<defs><mask id="recorte-fios" maskUnits="userSpaceOnUse">' +
      '<rect width="100%" height="100%" fill="white"/>' +
      '<rect class="recorte" fill="black" rx="6"/>'.repeat(legendas.length) +
      '</mask></defs><g mask="url(#recorte-fios)">' + pares.map(() =>
      '<g class="constelacao"><path class="fio-conexao"/><path class="estrela-do-fio"/></g>'
    ).join('') + '</g><path class="fio-previa"/>';
    const recortes = [...svg.querySelectorAll('.recorte')].map((rect, i) => ({
      rect, titulo: legendas[i], legenda: legendas[i].nextElementSibling,
    }));
    const linhas = pares.map(({ from, to }, i) => ({
      from, to, grupo: svg.children[1].children[i], a: astros.get(from), b: astros.get(to),
    }));
    constelacao = { linhas, recortes, previa: svg.lastElementChild };
  }

  function desenhar() {
    if (!constelacao) return;
    const { linhas, recortes, previa } = constelacao;
    const ligando = gesto?.origem && gesto.arrastou && campo.dataset.gesto === 'conectar';
    if (!linhas.length && !ligando && !previa.hasAttribute('d')) return;
    const foco = focoAtual();
    const box = campo.getBoundingClientRect();
    // Com a câmera do explorador, o mapa está ampliado. O SVG usa a medida original.
    const k = box.width / campo.offsetWidth || 1;
    const caixas = recortes.map(({ titulo, legenda }) => [titulo.getBoundingClientRect(), legenda.getBoundingClientRect()]);
    recortes.forEach(({ rect }, i) => {
      const [titulo, legenda] = caixas[i];
      const largura = Math.max(titulo.width, legenda.width);
      rect.setAttribute('x', (titulo.left + (titulo.width - largura)/2 - box.left)/k - 2);
      rect.setAttribute('y', (titulo.top - box.top)/k - 1);
      rect.setAttribute('width', largura/k + 4);
      rect.setAttribute('height', (legenda.bottom - titulo.top)/k + 3);
    });
    const pontos = new Map();
    function ponto(astro) {
      if (!pontos.has(astro)) pontos.set(astro, centro(astro));
      return pontos.get(astro);
    }
    const focoAtivo = linhas.some(l => l.from === foco || l.to === foco);
    for (const { from, to, grupo, a, b } of linhas) {
      const ocultar = a.hasAttribute('data-absorvido') || b.hasAttribute('data-absorvido');
      grupo.style.display = ocultar ? 'none' : '';
      if (ocultar) continue;
      const ligado = foco === from || foco === to;
      grupo.classList.toggle('em-foco', ligado);
      grupo.classList.toggle('distante', focoAtivo && !ligado);
      const [ax, ay] = ponto(a), [bx, by] = ponto(b);
      const x = (ax - box.left)/k, y = (ay - box.top)/k;
      const dx = (bx - ax)/k, dy = (by - ay)/k;
      grupo.firstElementChild.setAttribute('d', 'M' + x + ' ' + y + 'l' + dx + ' ' + dy);
      const estrelas = Math.hypot(dx,dy) > 250 ? [.28,.67] : [.5];
      grupo.lastElementChild.setAttribute('d', estrelas.map(t =>
        'M' + (x+dx*t) + ' ' + (y+dy*t-5) + 'l1 4 4 1 -4 1 -1 4 -1 -4 -4 -1 4 -1Z'
      ).join(''));
    }
    if (ligando) {
      const [x,y] = gesto.ancora, [a,b] = gesto.alvo ? ponto(gesto.alvo) : gesto.ponto;
      previa.setAttribute('d', 'M' + (x-box.left) + ' ' + (y-box.top) + 'l' + (a-x) + ' ' + (b-y));
    } else previa.removeAttribute('d');
  }

  function alvoEm(x, y, origem) {
    return document.elementsFromPoint(x, y)
      .map((elemento) => elemento.closest('[data-mapa-id]'))
      .find((elemento) => elemento && elemento !== origem && campo.contains(elemento));
  }

  function alvoAoMover(origem, soltar) {
    const box = origem.getBoundingClientRect();
    const [x, y] = centro(origem);
    return alvoEm(x + soltar.left - box.left, y + soltar.top - box.top, origem);
  }

  function mostrarAlvo(alvo) {
    if (gesto.alvo === alvo) return;
    gesto.alvo?.classList.remove('alvo-do-gesto');
    alvo?.classList.add('alvo-do-gesto');
    gesto.alvo = alvo;
  }

  function moverLente(x, y) {
    const lente = campo.querySelector('.lente-no-mapa');
    const box = campo.getBoundingClientRect();
    lente.hidden = false;
    lente.style.transform = 'translate(' + clamp(x - box.left, 0, box.width) + 'px, ' +
      clamp(y - box.top, 0, box.height) + 'px) translate(-50%, -50%)';
    const alvo = alvoEm(x, y);
    investigar(alvo ? idDe(alvo) : null);
  }

  function destinoArquivo(x, y) {
    const destino = mapa.querySelector('[data-destino-arquivo]');
    if (!destino) return null;
    const { left, width, top, height } = destino.getBoundingClientRect();
    const raio = clamp(width * .2, 22, 31);
    return Math.hypot(x - left - width / 2, y - top - height * .556) <= raio ? destino : null;
  }

  function copiarArte(elemento) {
    const original = arte(elemento);
    const copia = original.cloneNode(false);
    copia.getContext('2d').drawImage(original, 0, 0);
    return copia;
  }

  function iniciarAbismo() {
    const { abismo } = gesto;
    const candidatos = abismo.hasAttribute('data-destino-arquivo') && campo ? orbits() : [];
    gesto.astros = candidatos.map((astro) => {
      const caixa = arte(astro).getBoundingClientRect();
      return {
        astro, caixa,
        x: caixa.left + caixa.width / 2 + scrollX, y: caixa.top + caixa.height / 2 + scrollY,
        raio: clamp(Math.min(caixa.width, caixa.height) * .18, 19, 32),
      };
    });
    abismo.classList.add('abismo-em-uso');
  }

  function posicionarAbismo(evento) {
    const { abismo, pega } = gesto;
    const limite = abismo.parentElement.getBoundingClientRect();
    const metadeX = abismo.offsetWidth / 2;
    const metadeY = abismo.offsetHeight / 2;
    const x = clamp(evento.clientX + pega[0] - limite.left, metadeX, Math.max(metadeX, limite.width - metadeX));
    const y = clamp(evento.clientY + pega[1] - limite.top, metadeY, Math.max(metadeY, limite.height - metadeY));
    gesto.posicao = { x: limite.width ? x / limite.width : .5, y: limite.height ? y / limite.height : .5 };
    abismo.style.setProperty('--abismo-x', gesto.posicao.x * 100 + '%');
    abismo.style.setProperty('--abismo-y', gesto.posicao.y * 100 + '%');
    return [limite.left + x + scrollX, limite.top + y + scrollY];
  }

  function efeitoDeAbsorcao(astro, caixa, x, y, destinoX, destinoY) {
    if (movimentoReduzido()) return;
    const copia = copiarArte(astro);
    copia.className = 'astro-sugado';
    copia.setAttribute('aria-hidden', 'true');
    copia.style.width = caixa.width + 'px';
    copia.style.left = x - caixa.width / 2 + 'px';
    copia.style.top = y - caixa.height / 2 + 'px';
    document.body.append(copia);
    gesto.efeitos.add(copia);
    const efeitos = gesto.efeitos;
    const dx = destinoX - x, dy = destinoY - y;
    const animacao = copia.animate([
      { transform: 'translate(0, 0) rotate(0) scale(1)', opacity: 1 },
      { transform: 'translate(' + dx * .55 + 'px,' + dy * .55 + 'px) rotate(16deg) scale(.63)', opacity: .88, offset: .43 },
      { transform: 'translate(' + dx + 'px,' + dy + 'px) rotate(65deg) scale(.025)', opacity: 0 },
    ], { duration: 320, easing: 'cubic-bezier(.37,.03,.72,.6)', fill: 'both' });
    function encerrar() { efeitos.delete(copia); copia.remove(); }
    animacao.finished.then(encerrar, encerrar);
  }

  function moverAbismo(evento) {
    if (!gesto.arrastou) {
      if (Math.hypot(evento.clientX - gesto.inicio[0], evento.clientY - gesto.inicio[1]) < 8) return;
      gesto.arrastou = bloqueiaClique = true;
      iniciarAbismo();
    }
    const { abismo, consumidos, anterior, astros } = gesto;
    const [x, y] = posicionarAbismo(evento);
    const dx = x - anterior[0], dy = y - anterior[1];
    const dist2 = dx * dx + dy * dy;
    let atingiu = false;
    for (const alvo of astros) {
      const id = idDe(alvo.astro);
      if (consumidos.has(id)) continue;
      const t = dist2 ? clamp(((alvo.x - anterior[0]) * dx + (alvo.y - anterior[1]) * dy) / dist2, 0, 1) : 0;
      const alvoX = anterior[0] + dx * t, alvoY = anterior[1] + dy * t;
      if (Math.hypot(alvo.x - alvoX, alvo.y - alvoY) > alvo.raio) continue;
      consumidos.set(id, alvo.astro);
      alvo.astro.setAttribute('data-absorvido', '');
      efeitoDeAbsorcao(alvo.astro, alvo.caixa, alvo.x - scrollX, alvo.y - scrollY, alvoX - scrollX, alvoY - scrollY);
      atingiu = true;
    }
    if (atingiu) {
      if (!movimentoReduzido()) {
        gesto.pulso?.cancel();
        gesto.pulso = arte(abismo).animate([
          { scale: '1.13 .91', filter: 'brightness(1.65)' },
          { scale: '1', filter: 'brightness(1)' },
        ], { duration: 255, easing: 'ease-out' });
      }
      desenhar();
    }
    gesto.anterior = [x, y];
  }

  function limpar({ concluirAbismo = false } = {}) {
    if (!gesto) return;
    const { id, captura, origem, alvo, arquivo, abismo, posicaoInicial, consumidos, efeitos, pulso } = gesto;
    gesto = null;
    if (origem) {
      origem.classList.remove('arrastando');
      origem.style.translate = '';
    }
    alvo?.classList.remove('alvo-do-gesto');
    arquivo?.classList.remove('abismo-alvo');
    abismo?.classList.remove('abismo-em-uso');
    for (const astro of consumidos?.values() ?? []) astro.removeAttribute('data-absorvido');
    if (!concluirAbismo && abismo) {
      abismo.style.setProperty('--abismo-x', posicaoInicial[0]);
      abismo.style.setProperty('--abismo-y', posicaoInicial[1]);
      pulso?.cancel();
      for (const efeito of efeitos) efeito.remove();
    }
    campo?.classList.remove('em-arrasto');
    if (captura.hasPointerCapture(id)) captura.releasePointerCapture(id);
    desenhar();
  }

  document.addEventListener('pointerdown', () => { bloqueiaClique = false; }, true);
  document.addEventListener('click', (e) => {
    if (!bloqueiaClique || e.detail === 0) return;
    bloqueiaClique = false;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);
  mapa.addEventListener('pointerdown', (e) => {
    if (gesto || !e.isPrimary || e.button !== 0) return;
    const abismo = e.target.closest('[data-arrastar-abismo]');
    if (abismo) {
      const [x, y] = centro(abismo);
      gesto = { id: e.pointerId, captura: abismo, abismo, inicio: [e.clientX, e.clientY],
        pega: [x - e.clientX, y - e.clientY], anterior: [x + scrollX, y + scrollY],
        posicaoInicial: ['--abismo-x', '--abismo-y'].map((propriedade) => abismo.style.getPropertyValue(propriedade)),
        consumidos: new Map(), efeitos: new Set() };
      abismo.setPointerCapture(e.pointerId);
      return;
    }
    if (!campo?.dataset.gesto || !campo.contains(e.target)) return;
    if (campo.dataset.gesto === 'lente') {
      gesto = { id: e.pointerId, captura: mapa, lente: true };
      mapa.setPointerCapture(e.pointerId);
      moverLente(e.clientX, e.clientY);
      return;
    }
    const origem = e.target.closest('[data-mapa-id]');
    if (!origem || !campo.contains(origem)) return;
    if (e.pointerType === 'touch' && campo.dataset.gesto === 'conectar' && !e.target.closest('canvas')) return;
    const box = origem.getBoundingClientRect();
    const area = campo.getBoundingClientRect();
    gesto = { id: e.pointerId, captura: origem, origem, inicio: [e.clientX, e.clientY], ancora: centro(origem),
      base: [box.left - area.left, box.top - area.top],
      pega: [e.clientX - box.left, e.clientY - box.top], arrastou: false };
    origem.setPointerCapture(e.pointerId);
  });
  mapa.addEventListener('pointermove', (e) => {
    if (!gesto || e.pointerId !== gesto.id) return;
    if (gesto.abismo) {
      moverAbismo(e);
      return;
    }
    if (gesto.lente) {
      moverLente(e.clientX, e.clientY);
      return;
    }
    const { origem, inicio } = gesto;
    const dx = e.clientX - inicio[0];
    const dy = e.clientY - inicio[1];
    if (!gesto.arrastou) {
      if (Math.hypot(dx, dy) < 7) return;
      gesto.arrastou = true;
      bloqueiaClique = true;
      campo.classList.add('em-arrasto');
      origem.classList.add('arrastando');
    }
    const arquivo = destinoArquivo(e.clientX, e.clientY);
    if (gesto.arquivo !== arquivo) {
      gesto.arquivo?.classList.remove('abismo-alvo');
      arquivo?.classList.add('abismo-alvo');
      gesto.arquivo = arquivo;
    }
    if (campo.dataset.gesto === 'mover') {
      const soltar = pontoNoMapa(origem, e.clientX - gesto.pega[0], e.clientY - gesto.pega[1]);
      // O deslocamento parte da posição medida no início, mesmo se o ponteiro sair do mapa.
      origem.style.translate = (soltar.x - gesto.base[0]) + 'px ' + (soltar.y - gesto.base[1]) + 'px';
      mostrarAlvo(alvoAoMover(origem, soltar));
      desenhar();
      return;
    }
    origem.style.translate = dx + 'px ' + dy + 'px';
    mostrarAlvo(alvoEm(e.clientX, e.clientY, origem));
    gesto.ponto = [e.clientX, e.clientY];
    desenhar();
  });
  document.addEventListener('pointerup', (e) => {
    if (!gesto || e.pointerId !== gesto.id) return;
    if (gesto.abismo) {
      if (gesto.arrastou) moverAbismo(e);
      const posicao = gesto.posicao;
      const ids = [...gesto.consumidos.keys()];
      limpar({ concluirAbismo: true });
      if (posicao) soltarAbismo(posicao, ids);
      return;
    }
    if (gesto.lente) {
      moverLente(e.clientX, e.clientY);
      limpar();
      return;
    }
    const { origem, arrastou, pega } = gesto;
    if (arrastou && destinoArquivo(e.clientX, e.clientY)) {
      limpar();
      arquivar(idDe(origem));
      return;
    }
    const movendo = campo.dataset.gesto === 'mover';
    const ponto = arrastou && movendo && pontoNoMapa(origem, e.clientX - pega[0], e.clientY - pega[1]);
    const alvo = !arrastou ? null : ponto ? alvoAoMover(origem, ponto) : alvoEm(e.clientX, e.clientY, origem);
    limpar();
    if (ponto) mover(idDe(origem), ponto.position, alvo ? idDe(alvo) : null);
    else if (alvo) conectar(idDe(origem), idDe(alvo));
  });
  mapa.addEventListener('pointercancel', (e) => { if (gesto?.id === e.pointerId) limpar(); });
  mapa.addEventListener('lostpointercapture', (e) => {
    if (gesto?.id === e.pointerId && e.target === gesto.captura) limpar();
  });
  mapa.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') limpar();
    if (campo?.dataset.gesto !== 'mover') return;
    const origem = e.target.closest('[data-mapa-id]');
    const direcao = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] }[e.key];
    if (!origem || !direcao) return;
    e.preventDefault();
    const passo = e.shiftKey ? 48 : 16;
    const box = origem.getBoundingClientRect();
    const ponto = pontoNoMapa(origem, box.left + direcao[0] * passo, box.top + direcao[1] * passo);
    mover(idDe(origem), ponto.position);
  });

  return {
    desenhar, orbitas,
    focarLente(elemento) { moverLente(...centro(elemento)); },
    atualizar() {
      limpar();
      layout.disconnect();
      campo = mapa.closest('[hidden]') ? null : mapa.querySelector('.mapa-livre, [data-gesto]');
      prepararFios();
      orbitas.atualizar(campo?.hasAttribute('data-sistema') ? campo : null);
      if (campo) {
        layout.observe(campo);
        atualizarLayout();
      }
    },
  };
}
