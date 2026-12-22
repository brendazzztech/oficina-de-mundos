(() => {
  icons.settings = 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM9 3h6l.7 2.4 2 .9 2.3-.7 3 5.2-1.7 1.8v2.1l1.7 1.8-3 4.9-2.4-.6-1.9.9L15 24H9l-.7-2.3-1.9-.9-2.4.6-3-4.9 1.7-1.8v-2.1L1 10.8l3-5.2 2.3.7 2-.9z';
  let universe = novoUniverso();
  let posicoesAbismo = {};
  let view = 'mapa', scope = null, dirty = false;
  let revisaoServidor = 0, alteracao = 0, operacaoServidor = false;
  let modoMover = false, modoConectar = false, origemConexao = null, focoConexao = null;
  let modoLente = false, inspecionado = null;
  let detalheAtual = null, retornoDetalhe = null, pesquisa = '', filtroGalaxia = '', arteAbismo;
  let retornoUniverso = null;
  let onSubmit = null, toastTimer, desfazer, fecharAnimacao;
  let perfil = null, filaLocal = Promise.resolve(), pendenciasLocais = 0, erroLocal = false;
  let submetendo = false, titularImportacao = null;
  const app = $('#oficina');
  const panel = $('#painel');
  const maps = $('#mapa-conteudo');
  let mapa3D, ultimoGiro = 0;
  const ceu = ceuDaHome($('#mapa'), $('#sky'), ponteiro => {
    const tempo = gestos.orbitas.segundos(null);
    if (!mapa3D || tempo - ultimoGiro < .08) return;
    ultimoGiro = tempo;
    for (const arte of maps.querySelectorAll('[data-modelo=espiral]')) {
      const caixa = arte.getBoundingClientRect();
      if (caixa.top < innerHeight && caixa.bottom > 0) mapa3D.girar(arte, ponteiro.x * .26, tempo);
    }
  });
  const homeReact = OficinaHome.criarHome(maps);
  const resultList = $('#lista');
  const detalhe = $('#detalhe');
  const fileInput = $('#arquivo');
  const areaEstudio = $('#estudio');
  const estudio = criarEstudio(areaEstudio, {
    salvar: salvarLocal, aviso: notice, painel: openPanel, fechar: closePanel,
    conectado: () => Boolean(perfil?.servidor && servidorDisponivel),
    conectar: servidorDisponivel ? () => {
      if (perfil.servidor) abrirIntegracoes({ estudio: true });
      else vincularServidor(() => abrirIntegracoes({ estudio: true }));
    } : null,
  });
  const button = (cmd, iconName, label, cls = '') => btn(cmd, iconName, label, label, cls);
  const saveButton = (label) => '<button type="submit" class="primario">' + label + '</button>';
  const normalize = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('pt-BR');
  const visibleGroup = (g) => ativos(universe).filter((o) => g.members.includes(o.id));
  const inScope = () => scope === null ? ativos(universe) : scope === 0 ? avulsos(universe) : visibleGroup(grupo(universe, scope));
  const canvas = (kind, color, id = 0, thumbnail = false) =>
    '<canvas width="' + (thumbnail ? 90 : 420) + '" height="' + (thumbnail ? 60 : 282) +
    '" aria-hidden="true" data-motivo="' + kind + '" data-cor="' + color + '" data-astro="' + id + '"></canvas>';
  const count = (n) => n + (n === 1 ? ' objeto' : ' objetos');
  const gestos = gestosDoMapa(maps, {
    mover: moverNoMapa, conectar: criarConexao, vizinhos: vizinhosNoMapa, investigar,
    arquivar: (id) => mudarArquivo(objeto(universe, id), true),
    soltarAbismo, animarDisco: (arte, tempo) => { if (arte) mapa3D?.girar(arte, 0, tempo); },
  });

  // Fora da home, o planeta só gira quando há interação direta.
  function girarPlaneta(evento) {
    if (movimentoReduzido() || !mapa3D) return;
    const alvo = evento.target.closest('.orbita, .cabecalho-astro canvas');
    const arte = alvo?.matches('canvas') ? alvo : alvo?.querySelector('[data-modelo=esfera]');
    if (!arte) return;
    const caixa = arte.getBoundingClientRect();
    const giro = (clamp((evento.clientX - caixa.left) / caixa.width, 0, 1) - .5) * 2.4;
    mapa3D.girar(arte, giro);
  }
  maps.addEventListener('pointermove', girarPlaneta, { passive: true });
  detalhe.addEventListener('pointermove', girarPlaneta, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) mapa3D?.concluir(); });

  function renderArt(container) {
    for (const element of container.querySelectorAll('canvas[data-motivo]')) {
      const c = element.getContext('2d');
      c.resetTransform();
      c.clearRect(0, 0, element.width, element.height);
      if (element.dataset.motivo === 'abismo') {
        if (mapa3D?.pintar(element, '#ff842e', 0, gestos.orbitas.segundos(scope))) continue;
        delete element.dataset.modelo;
        c.drawImage(arteDoAbismo(), 0, 0, element.width, element.height);
        continue;
      }
      const color = Number(element.dataset.cor);
      const astro = objeto(universe, Number(element.dataset.astro));
      if (mapa3D && element.closest('.orbita, .cabecalho-astro')) {
        const progresso = astro?.tasks.length ? astro.tasks.filter(t => t.done).length / astro.tasks.length : 0;
        if (mapa3D.pintar(element, palette[color], progresso, gestos.orbitas.segundos(scope))) continue;
        delete element.dataset.modelo;
      }
      c.scale(element.width / 420, element.height / 282);
      c.translate(210, 141);
      if (element.dataset.motivo === 'galaxia') {
        const randomPoint = random(84 + color);
        const tone = palette[color];
        c.rotate(-0.32 + color * 0.15);
        glow(c, 0, 0, 188, 108, tone + '43');
        for (let i = 0; i < 430; i++) {
          const arm = i % 3;
          const r = randomPoint() ** 1.7 * 185;
          const a = arm * TAU / 3 + r * 0.026 + randomPoint() * 0.85;
          c.globalAlpha = 0.22 + randomPoint() * 0.62;
          dot(c, r * cos(a), r * sin(a) * 0.56, 0.45 + randomPoint() * 1.75, i % 4 ? tone : '#fff2e3');
        }
        c.globalAlpha = 1;
        glow(c, 0, 0, 69, 27, tone + 'a9');
        glow(c, 0, 0, 33, 15, '#fff2e3dc');
      } else {
        paintObject(c, astro || { id: 0, kind: element.dataset.motivo, color, tasks: [] }, 83);
      }
    }
  }

  function arteDoAbismo() {
    arteAbismo ??= abismo({ w: 420, h: 282, d: 1 }, 44).canvas;
    return arteAbismo;
  }

  function botaoBuracoNegro() {
    const ponto = posicoesAbismo[scope];
    const posicao = ponto && [ponto.x, ponto.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
      ? ' style="--abismo-x:' + ponto.x * 100 + '%;--abismo-y:' + ponto.y * 100 + '%"' + posicaoAttrs(ponto) : '';
    return '<button type="button" class="atalho-abismo" data-cmd="archived" data-arrastar-abismo' +
      ' data-destino-arquivo' + posicao +
      ' aria-label="Buraco Negro, abrir arquivo" title="' +
      'Buraco Negro · Arraste sobre os astros para arquivar' +
      '">' + canvas('abismo', 0) + '</button>';
  }

  function notice(message, reverter = null) {
    if (panel.open && !reverter) {
      $('#status-painel').textContent = message;
      return;
    }
    const status = $('#aviso');
    clearTimeout(toastTimer);
    desfazer = reverter;
    status.replaceChildren(message);
    if (reverter) status.insertAdjacentHTML('beforeend', button('undo', 'undo', 'Desfazer'));
    status.hidden = false;
    status.classList.remove('aviso-chegou');
    if (!movimentoReduzido()) {
      void status.offsetWidth;
      status.classList.add('aviso-chegou');
    }
    toastTimer = setTimeout(() => {
      status.hidden = true;
      desfazer = null;
    }, reverter ? 10000 : 4000);
  }
  function erroDeGravacao(erro) {
    erroLocal = Boolean(erro);
    const aviso = $('#falha-salvar');
    aviso.hidden = !erro;
    aviso.textContent = erro ? erro.message + ' Use Arquivos para salvar uma cópia.' : '';
  }
  function salvarLocal() {
    if (!perfil) return;
    const titular = perfil.id;
    const dados = structuredClone({ universo: universe, dirty, revisaoServidor, estudio: estudio.dados(), posicoesAbismo });
    pendenciasLocais++;
    filaLocal = filaLocal.then(async () => {
      try {
        if (perfil?.id !== titular) return;
        const salvo = await perfisLocais.gravar(perfil, dados);
        if (perfil?.id !== titular) return;
        perfil = salvo;
        erroDeGravacao(null);
      } catch (erro) {
        if (perfil?.id === titular) erroDeGravacao(erro);
      } finally {
        pendenciasLocais--;
      }
    });
  }
  const entrada = entradaDePerfil((dados) => {
    perfil = dados;
    universe = dados.universo;
    posicoesAbismo = dados.posicoesAbismo ?? {};
    estudio.carregar(dados.estudio);
    dirty = dados.dirty;
    revisaoServidor = dados.revisaoServidor;
    try {
      mapa3D = OficinaHome.criarMapa3D({ sorte: random(742), reduzido: movimentoReduzido });
    } catch (erro) {
      console.warn('Usando os astros 2D.', erro);
    }
    app.hidden = false;
    show('mapa', null, true);
    ceu.chegada();
  });

  function sair() {
    const nome = perfil.nome;
    perfil = null;
    titularImportacao = null;
    gestos.orbitas.limpar();
    mapa3D?.dispose();
    mapa3D = null;
    ultimoGiro = 0;
    app.hidden = true;
    ceu.mostrar(false);
    homeReact.desmontar();
    closePanel();
    estudio.carregar();
    for (const area of [maps, resultList, detalhe, areaEstudio, panel, $('#aviso')]) area.replaceChildren();
    $('#aviso').hidden = true;
    $('#mapa').classList.remove('chegada');
    clearTimeout(toastTimer);
    desfazer = null;
    universe = novoUniverso();
    posicoesAbismo = {};
    detalheAtual = retornoDetalhe = retornoUniverso = null;
    pesquisa = filtroGalaxia = '';
    revisaoServidor = alteracao = 0;
    dirty = false;
    erroDeGravacao(null);
    void entrada.mostrar(nome);
  }
  function configuracoes() {
    openPanel('Configurações', '<div class="pilha"><p>Perfil local de <strong>' + esc(perfil.nome) +
      '</strong></p><div class="acoes">' + button('profileEdit', 'edit', 'Trocar nome ou PIN') +
      button('logout', '', 'Sair do perfil') + '</div>' +
      (demoEstatica ? '<p><a class="aviso-demo" href="../privacidade.html" target="_blank" rel="noopener">Privacidade, exclusão de dados e contato</a></p>' : '') +
      (servidorDisponivel && !perfil.servidor ? '<div>' + button('linkServer', 'link', 'Vincular ao servidor') + '</div>' : '') + '</div>');
  }
  function editarPerfil() {
    openPanel('Trocar nome ou PIN', '<form class="pilha"><label>Nome do perfil<input name="nome" maxlength="60" required value="' +
      esc(perfil.nome) + '"></label><label>PIN atual<input name="atual" type="password" autocomplete="off" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required></label>' +
      '<label>Novo PIN (opcional)<input name="pin" type="password" autocomplete="off" inputmode="numeric" pattern="[0-9]{4}" maxlength="4"></label>' +
      saveButton('Salvar perfil') + '</form>', async (form) => {
      const titular = perfil.id;
      await filaLocal;
      const atual = perfil;
      if (atual?.id !== titular) return;
      if (!await perfisLocais.confere(atual, form.get('atual'))) throw new Error('PIN incorreto');
      const nome = form.get('nome').trim();
      if (!perfisLocais.nomeValido(nome)) throw new Error('Digite um nome de até 60 caracteres.');
      const novoPin = form.get('pin');
      const dados = novoPin ? await perfisLocais.credencial(novoPin) : {};
      const salvo = await perfisLocais.gravar(atual, { ...dados, nome, chave: perfisLocais.chaveNome(nome) });
      if (perfil?.id !== titular) return;
      perfil = salvo;
      perfisLocais.invalidar(titular);
      closePanel();
      render();
      notice('Perfil atualizado');
    }, 'input');
  }
  function vincularServidor(aposVincular = configuracoes) {
    if (perfil.servidor || !servidorDisponivel) return;
    openPanel('Vincular ao servidor', '<form class="pilha"><p>Vincule este perfil ao universo da sua conta no servidor. Só um perfil local pode usar os arquivos da conta e as integrações MCP neste navegador.</p>' +
      saveButton('Vincular este perfil') + '</form>', async () => {
      const titular = perfil.id;
      await solicitarServidor();
      await filaLocal;
      if (perfil?.id !== titular) return;
      const salvo = await perfisLocais.gravar(perfil, { servidor: 'conta' });
      if (perfil?.id !== titular) return;
      perfil = salvo;
      render();
      aposVincular();
      notice('Perfil vinculado ao servidor');
    });
  }
  async function sairDoPerfil() {
    estudio.flush();
    await filaLocal;
    if (!perfil) return;
    if (!erroLocal) { sair(); return; }
    openPanel('Sair do perfil?', '<form class="pilha"><p>As últimas alterações não foram gravadas. Exporte uma cópia antes de sair.</p><div class="acoes">' +
      button('download', 'export', 'Exportar cópia') + saveButton('Sair do perfil') + '</div></form>', sair);
  }
  perfisLocais.aoInvalidar((id) => {
    if (perfil?.id !== id) return;
    sair();
    $('#erro-entrada').textContent = 'O perfil foi alterado em outra aba. Entre novamente.';
  });
  let retornoAbismo = null;
  function show(viewName, region = null, focusHeading = false, origemArquivo = null) {
    retornoAbismo = origemArquivo;
    const mudou = viewName !== view || region !== scope;
    if (mudou && viewName === 'mapa') {
      retornoUniverso = view === 'mapa' && scope === null && region > 0 ? { scrollY } : null;
    }
    if (view === 'estudio') estudio.flush();
    view = viewName;
    scope = region;
    modoMover = false;
    modoConectar = false;
    modoLente = false;
    inspecionado = null;
    origemConexao = focoConexao = null;
    render();
    if (mudou) {
      window.scrollTo(0, 0);
      if (!desfazer) {
        clearTimeout(toastTimer);
        $('#aviso').hidden = true;
      }
    }
    if (focusHeading) $(view === 'mapa' ? '#titulo' : view === 'estudio' ? '#estudio-titulo' : '#lista-titulo')
      ?.focus({ preventScroll: true });
  }
  function update() {
    alteracao++;
    dirty = true;
    salvarLocal();
    render();
  }

  function marcadorNoMapa(id) {
    return maps.querySelector('[data-mapa-id="' + id + '"]');
  }

  function voltarComCamera(prepararMapa) {
    // Dissolve a tela anterior sobre o primeiro quadro do recuo, sem expor o mapa antes da hora.
    if (mapa3D && !movimentoReduzido() && document.startViewTransition) {
      document.startViewTransition(prepararMapa);
    } else prepararMapa();
  }

  // Mede o astro depois de remontar o mapa e restaurar a rolagem, antes da próxima pintura.
  function revelarAstro(astro, retorno) {
    if (!astro) return $('#titulo').focus({ preventScroll: true });
    if (retorno) window.scrollTo(0, retorno.scrollY);
    astro.focus({ preventScroll: true });
    const caixa = astro.getBoundingClientRect();
    const barra = $('#visualizacao');
    const limite = getComputedStyle(barra).position === 'fixed' ? barra.getBoundingClientRect().top : innerHeight;
    if (caixa.top < 0 || caixa.bottom > limite) {
      astro.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
    mapa3D?.afastar(astro.querySelector('canvas'));
  }

  function voltarDoArquivo() {
    const retorno = retornoAbismo;
    voltarComCamera(() => {
      show('mapa', retorno.scope);
      revelarAstro(maps.querySelector('[data-arrastar-abismo]'), retorno);
    });
  }

  function voltarAoUniverso() {
    if (view === 'arquivo' && retornoAbismo?.scope === null) return voltarDoArquivo();
    if (view !== 'mapa' || !scope) return show('mapa', null, true);
    const galaxia = scope;
    const retorno = retornoUniverso;
    voltarComCamera(() => {
      show('mapa');
      revelarAstro(marcadorNoMapa(galaxia), retorno);
    });
  }

  function voltarDoDetalhe() {
    function restaurar() {
      ({ view, scope, modoLente, inspecionado, focoConexao, modoMover, modoConectar, origemConexao } = retornoDetalhe);
      render();
    }
    if (retornoDetalhe.view === 'mapa' && retornoDetalhe.scope !== null) {
      return voltarComCamera(() => {
        restaurar();
        revelarAstro(marcadorNoMapa(detalheAtual), retornoDetalhe);
      });
    }
    restaurar();
    (document.querySelector('section:not([hidden]) [data-cmd="detail:' + detalheAtual + '"]') ||
      $(view === 'mapa' ? '#titulo' : '#lista-titulo')).focus();
  }

  function pulsarAstro(id) {
    if (movimentoReduzido()) return;
    const astro = marcadorNoMapa(id);
    if (!astro) return;
    astro.classList.add('pulso-encontro');
    astro.addEventListener('animationend', () => astro.classList.remove('pulso-encontro'), { once: true });
  }

  function moverNoMapa(id, position, alvo) {
    let galaxy;
    if (scope === null) {
      galaxy = grupo(universe, id);
      if (!galaxy) return;
      galaxy.position = position;
    } else {
      const astro = inScope().find((o) => o.id === id);
      if (!astro) return;
      gestos.orbitas.soltar(id);
      posicionarAstro(astro, scope, position);
    }
    gestos.orbitas.soltar(id);
    update();
    marcadorNoMapa(id)?.focus({ preventScroll: true });
    if (alvo) pulsarAstro(alvo);
    if (galaxy) notice(galaxy.name + ' reposicionada');
  }

  function vizinhosNoMapa() {
    const foco = inspecionado ?? origemConexao ?? focoConexao;
    return [foco, universe.links.flatMap(({ from, to }) => from === foco ? [to] : to === foco ? [from] : [])];
  }

  function criarConexao(from, to) {
    if (from === to) return;
    const repetida = universe.links.some((link) =>
      (link.from === from && link.to === to) || (link.from === to && link.to === from));
    focoConexao = from;
    origemConexao = null;
    modoConectar = false;
    if (repetida) render();
    else {
      universe.links.push({ from, to });
      update();
    }
    marcadorNoMapa(from)?.focus({ preventScroll: true });
    if (!repetida && !movimentoReduzido()) {
      maps.querySelectorAll('.fio-conexao').forEach((fio) => {
        fio.animate([{ opacity: .15 }, { opacity: 1, strokeWidth: 4 }, { opacity: .75 }], 440);
      });
      pulsarAstro(to);
    }
    notice(repetida ? 'Esses astros já estão conectados' : 'Conexão criada');
  }

  function mostrarHome() {
    const projeto = objeto(universe, universe.resumeId);
    const proxima = primeiraPendente(projeto);
    homeReact.mostrar({
      total: ativos(universe).length,
      grupos: universe.galaxies.map(g => ({
        id: g.id, nome: g.name, cor: g.color, posicao: g.position, quantidade: visibleGroup(g).length,
      })),
      avulsas: avulsos(universe).length,
      retomar: projeto && !projeto.archived ? projeto.title + (proxima ? ' · ' + proxima.text : '') : null,
      abismo: posicoesAbismo.home, icones: icons, movendo: modoMover,
    });
  }

  function orbit(command, art, title, caption, attrs = '') {
    return '<button class="orbita" data-cmd="' + command + '"' + attrs + '>' + art + '<strong>' +
      esc(title) + '</strong><small>' + esc(caption) + '</small></button>';
  }
  function posicaoAttrs(position) {
    return position ? ' data-posicao-x="' + position.x + '" data-posicao-y="' + position.y + '"' : '';
  }
  function contextoDaLente() {
    const astro = objeto(universe, inspecionado);
    if (!astro) return '<p class="suave">Arraste a lupa sobre os astros ou selecione um pelo teclado.</p>';
    const conexoes = vizinhosNoMapa()[1].map((id) => objeto(universe, id)).filter((o) => o && !o.archived);
    return '<div class="lente-legenda"><h3>' + esc(astro.title) + '</h3><p class="suave">' +
      (conexoes.length ? 'Conexões · ' + conexoes.map((o) => esc(o.title)).join(', ') : 'Nenhuma conexão ativa') +
      (astro.sources.length ? ' · ' + astro.sources.length + (astro.sources.length === 1 ? ' fonte' : ' fontes') : '') +
      '</p></div>' + button('investigate:' + astro.id, '', 'Abrir detalhes');
  }

  function investigar(id) {
    if (id === inspecionado) return;
    marcadorNoMapa(inspecionado)?.setAttribute('aria-pressed', 'false');
    inspecionado = id;
    marcadorNoMapa(id)?.setAttribute('aria-pressed', 'true');
    $('#contexto-lente').innerHTML = contextoDaLente();
    gestos.desenhar();
  }

  // Textura estática e repetível, sem um ciclo de animação na tela de trabalho.
  function poeiraEstelar() {
    const c = surface(1024, 1024);
    const sorte = random(532);
    for (let i = 0; i < 1650; i++) {
      const x = sorte() * 1024, y = sorte() * 1024, brilho = sorte() ** 5;
      const tom = ['#ccb4ff', '#9dc7ff', '#ffddb3'][i % 3];
      c.globalAlpha = .22 + .64 * brilho;
      dot(c, x, y, .39 + brilho * .72, tom);
      if (brilho > .84) glow(c, x, y, 5, 5, tom + '64');
    }
    return 'url(' + c.canvas.toDataURL() + ')';
  }
  let poeira;

  function regionMap() {
    const g = grupo(universe, scope);
    const items = inScope();
    const sistema = g && items.length > 0;
    const pausa = sistema ? '<button type="button" class="controle-gesto" data-cmd="pausarOrbitas">' +
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">' +
      '<path class="pausar-curso" d="M5 4h5v16H5zM14 4h5v16h-5z"/>' +
      '<path class="retomar-curso" d="M6 3l15 9-15 9z"/></svg></button>' : '';
    const controle = items.length > 1 ? btn('linkMode', 'link', 'Conectar astros', '', 'controle-gesto',
      'aria-pressed="' + modoConectar + '"') : '';
    const mao = items.length ? btn('moveMap', 'hand', 'Mover astros', '', 'controle-gesto',
      'aria-pressed="' + modoMover + '"') : '';
    const lente = items.length ? btn('lensMode', 'lens', 'Lente de investigação', '', 'controle-gesto',
      'aria-pressed="' + modoLente + '"') : '';
    const contexto = modoLente ? '<aside id="contexto-lente" class="contexto-lente">' + contextoDaLente() + '</aside>' : '';
    const dica = !modoConectar ? '' : origemConexao === null ? 'Escolha o primeiro astro ou arraste um sobre outro.' :
      'Conectando a partir de ' + objeto(universe, origemConexao).title + '. Escolha o outro astro.';
    return '<div class="titulo"><div><h2 id="titulo" tabindex="-1">' + esc(g?.name || 'Ideias avulsas') +
      '</h2><p class="suave">' + count(items.length) + '</p></div><div class="acoes">' + pausa + mao + controle + lente +
      button('mapa', 'back', 'Ver universo completo') + '</div></div>' +
      (dica ? '<small class="dica-conexao" role="status">' + esc(dica) + '</small>' : '') +
      contexto + '<div class="campo-orbitas mapa-livre" ' +
      (sistema ? 'data-sistema="' + scope + '" ' + (modoMover ? 'data-editar ' : '') : '') + 'data-gesto="' + (modoLente ? 'lente' : modoConectar ? 'conectar' : 'mover') + '">' +
      (modoLente ? '<div class="lente-no-mapa" aria-hidden="true" hidden></div>' : '') +
      (sistema ? '<svg class="trilhas" aria-hidden="true"></svg>' : '') +
      '<svg class="fios-do-mapa" aria-hidden="true"></svg>' +
      (items.map((o) => orbit('detail:' + o.id, canvas(o.kind, o.color, o.id), o.title,
        o.kind === 'project' ? o.tasks.filter((t) => t.done).length + ' de ' + o.tasks.length + ' tarefas' : 'Ideia',
        ' data-mapa-id="' + o.id + '"' + posicaoAttrs(o.mapPositions?.find((entry) => entry.scope === scope)?.position) +
        (modoConectar || modoLente ? ' aria-pressed="' + (o.id === (modoLente ? inspecionado : origemConexao)) + '"' : ''))).join('') ||
        '<p class="suave">Esta galáxia ainda está vazia. Associe ideias pelo painel de detalhes.</p>') + botaoBuracoNegro() + '</div>';
  }
  function render() {
    const home = view === 'mapa' && scope === null;
    app.classList.toggle('na-home', home);
    app.classList.toggle('na-galaxia', view === 'mapa' && scope !== null);
    if (view === 'mapa' && scope !== null) {
      if (!poeira) {
        poeira = poeiraEstelar();
        $('#mapa').style.setProperty('--poeira-estelar', poeira);
      }
      maps.style.setProperty('--tom-galaxia', palette[grupo(universe, scope)?.color ?? 4]);
    }
    $('#mapa').hidden = view !== 'mapa';
    if (!home) homeReact.desmontar();
    ceu.mostrar(home, home && universe.galaxies.length > 0);
    resultList.hidden = !['lista', 'busca', 'arquivo'].includes(view);
    detalhe.hidden = view !== 'detalhe';
    areaEstudio.hidden = view !== 'estudio';
    app.classList.toggle('no-estudio', view === 'estudio');
    for (const control of $('#visualizacao').querySelectorAll('button')) {
      control.setAttribute('aria-pressed', control.dataset.cmd === view);
    }
    if (view === 'mapa') {
      if (home) mostrarHome();
      else maps.innerHTML = regionMap();
      renderArt(maps);
    } else if (view === 'detalhe') renderDetail(objeto(universe, detalheAtual));
    else if (view === 'estudio') estudio.render();
    else renderLista();
    gestos.atualizar();
  }
  function row(astro, context, command = 'detail:' + astro.id) {
    return '<div class="linha"><button data-cmd="' + command + '">' + canvas(astro.kind, astro.color, astro.id, true) +
      '<span>' + esc(astro.title) + '<small>' + esc(context) + '</small></span></button></div>';
  }
  function openPanel(title, content, submit = null, focus = null) {
    fecharAnimacao?.cancel();
    onSubmit = submit;
    panel.innerHTML = '<div class="painel-topo"><h2 id="painel-titulo">' + esc(title) + '</h2>' +
      btn('close', 'close', 'Fechar') + '</div>' + content +
      '<p class="erro" role="alert" id="erro"></p><p role="status" id="status-painel"></p>';
    if (!panel.open) panel.showModal();
    ceu.pausar(true);
    panel.scrollTop = 0;
    (focus ? panel.querySelector(focus) : panel.querySelector('.painel-topo button'))?.focus();
    renderArt(panel);
  }
  function closePanel(animar = false) {
    if (!panel.open) return;
    if (animar && !movimentoReduzido()) {
      fecharAnimacao?.cancel();
      fecharAnimacao = panel.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(5px)' }], 120);
      fecharAnimacao.onfinish = () => closePanel();
      return;
    }
    fecharAnimacao?.cancel();
    fecharAnimacao = null;
    panel.close();
    ceu.pausar(false);
    onSubmit = null;
  }
  function capture() {
    openPanel('Nova ideia', '<form class="pilha"><label>O que você quer guardar?' +
      '<input name="title" maxlength="72" required></label>' + saveButton('Criar ideia') + '</form>', (form) => {
      const title = form.get('title').trim();
      if (!title) throw new Error('Digite um nome para a ideia.');
      capturar(universe, title);
      closePanel();
      update();
      notice('Ideia criada em Ideias avulsas');
    }, 'input');
  }
  function detail(o, taskId) {
    if (!o) return;
    if (view !== 'detalhe') {
      retornoDetalhe = { view, scope, scrollY, modoLente, inspecionado, focoConexao, modoMover, modoConectar, origemConexao };
    }
    if (panel.open) closePanel();
    if (o.kind === 'project' && !o.archived && universe.resumeId !== o.id) {
      universe.resumeId = o.id;
      alteracao++;
      dirty = true;
      salvarLocal();
    }
    detalheAtual = o.id;
    view = 'detalhe';
    render();
    (taskId ? $('#tarefa-' + taskId + ' input') : null)?.focus();
    if (!taskId || !$('#tarefa-' + taskId + ' input')) $('#detalhe-titulo').focus();
  }
  function renderDetail(o) {
    const concluidas = o.tasks.filter((t) => t.done).length;
    const proxima = primeiraPendente(o);
    const textos = o.kind === 'project' ? '<section class="secao-trabalho pilha" aria-labelledby="titulo-textos">' +
      '<div class="cabecalho-secao"><h3 id="titulo-textos">Textos</h3>' +
      (o.archived ? '' : button('newText:' + o.id, 'plus', 'Novo texto')) + '</div>' +
      ((o.textos || []).map((texto) => '<details class="texto-projeto" id="texto-' + texto.id + '"><summary>' +
        esc(texto.title) + '</summary><div class="pilha conteudo-texto"><p class="nota-astro">' + esc(texto.body) + '</p>' +
        (o.archived ? '' : '<div class="acoes">' + button('editText:' + o.id + ':' + texto.id, 'edit', 'Editar texto') +
          button('removeText:' + o.id + ':' + texto.id, 'trash', 'Excluir texto') + '</div>') + '</div></details>').join('') ||
        '<p class="suave">Guarde anotações, rascunhos ou decisões do projeto.</p>') + '</section>' : '';
    const tasks = o.kind === 'project' ?
      '<section class="secao-trabalho pilha"><h3>Tarefas</h3>' + o.tasks.map((t) => '<label class="tarefa" id="tarefa-' + t.id + '">' +
        '<input type="checkbox" data-task="' + t.id + '" data-owner="' + o.id + '" ' + (t.done ? 'checked' : '') + '>' +
        '<span>' + esc(t.text) + '</span></label>').join('') + '<form class="pilha"><label>Nova tarefa<input name="text" maxlength="180" required></label>' +
        '<div>' + saveButton('Adicionar tarefa') + '</div></form><p class="erro" role="alert" id="erro-detalhe"></p></section>' : '';
    const sources = o.sources.map((id) => objeto(universe, id));
    const relations = universe.links.filter((l) => l.from === o.id || l.to === o.id).map((l) =>
      objeto(universe, l.from === o.id ? l.to : l.from)).filter((neighbor) => !neighbor.archived);
    const galaxyNames = universe.galaxies.filter((g) => g.members.includes(o.id)).map((g) => g.name);
    const actions = o.archived ? button('restore:' + o.id, 'reset', 'Restaurar') :
      button('edit:' + o.id, 'edit', 'Editar') + (o.kind === 'idea' ? button('convert:' + o.id, 'orbit', 'Transformar em projeto') +
        button('fusion:' + o.id, 'jelly', 'Fundir ideias') : '') +
      button('associate:' + o.id, 'join', 'Galáxias') + button('locate:' + o.id, 'orbit', 'Ver no mapa') +
      button('archive:' + o.id, 'hole', 'Arquivar no Buraco Negro');
    detalhe.innerHTML = '<div class="pilha"><div>' + button('backDetail', 'back', 'Voltar') + '</div>' +
      '<div class="cabecalho-astro"><div class="pilha"><p class="suave">' + (o.kind === 'project' ? 'Projeto' : 'Ideia') +
      (galaxyNames.length ? ' · ' + esc(galaxyNames.join(', ')) : '') + (o.archived ? ' · Arquivado' : '') +
      '</p><h2 id="detalhe-titulo" tabindex="-1">' + esc(o.title) + '</h2>' +
      (o.kind === 'project' ? '<p>' + concluidas + ' de ' + o.tasks.length + ' tarefas concluídas</p>' : '') +
      '</div>' + canvas(o.kind, o.color, o.id) + '</div>' +
      (o.note ? '<p class="nota-astro">' + esc(o.note) + '</p>' : '') +
      (proxima && !o.archived ? '<div class="acoes">' + button('nextTask:' + proxima.id, '', 'Próxima tarefa · ' + proxima.text) + '</div>' : '') +
      '<div class="acoes">' + actions + '</div>' + textos + (o.archived ? '' : tasks) +
      (sources.length ? '<section class="secao-trabalho"><h3>Fontes</h3>' + sources.map((source) => row(source, source.archived ? 'Arquivada' : 'Origem')).join('') + '</section>' : '') +
      (relations.length ? '<section class="secao-trabalho"><h3>Conexões</h3>' + relations.map((r) => row(r, 'Relacionado')).join('') + '</section>' : '') + '</div>';
    renderArt(detalhe);
  }
  function abrirTexto(o, id) {
    detail(o);
    const texto = $('#texto-' + id);
    if (texto) {
      texto.open = true;
      texto.querySelector('summary').focus();
    }
  }
  function editarTexto(o, texto) {
    if (o?.kind !== 'project' || o.archived) return;
    openPanel(texto ? 'Editar texto' : 'Novo texto', '<form class="pilha"><label>Título<input name="titulo" maxlength="72" required value="' +
      esc(texto?.title || '') + '"></label><div class="campo-form"><label for="corpo-texto">Texto</label><textarea id="corpo-texto" name="corpo" maxlength="' +
      limiteTextoProjeto + '" rows="10" required>\n' + esc(texto?.body || '') + '</textarea></div><div>' +
      saveButton('Salvar texto') + '</div></form>', (form) => {
      const title = form.get('titulo').trim();
      const body = form.get('corpo');
      if (!title || !body.trim()) throw new Error('Preencha o título e o texto.');
      const registro = texto || { id: universe.nextId++ };
      Object.assign(registro, { title, body });
      if (!texto) (o.textos ??= []).push(registro);
      universe.version = 2;
      update();
      abrirTexto(o, registro.id);
      notice('Texto salvo');
    }, 'input');
  }
  function removerTexto(o, texto) {
    if (!texto || o.archived) return;
    openPanel('Excluir texto?', '<form class="pilha"><p>Excluir “' + esc(texto.title) + '” deste projeto?</p>' +
      '<div class="acoes">' + button('close', '', 'Cancelar') + saveButton('Excluir texto') + '</div></form>', () => {
      const posicao = o.textos.indexOf(texto);
      o.textos.splice(posicao, 1);
      update();
      detail(o);
      $('#titulo-textos').parentElement.querySelector('button').focus();
      const documento = universe;
      notice('Texto excluído', () => {
        if (universe !== documento) return;
        o.textos.splice(posicao, 0, texto);
        update();
        abrirTexto(o, texto.id);
        notice('Texto restaurado');
      });
    });
  }
  function edit(o) {
    openPanel('Editar ' + (o.kind === 'idea' ? 'ideia' : 'projeto'), '<form class="pilha"><label>Nome<input name="title" maxlength="72" required value="' +
      esc(o.title) + '"></label><label>Descrição<textarea name="note" maxlength="4000" rows="5">' + esc(o.note) + '</textarea></label>' +
      saveButton('Salvar alterações') + '</form>', (form) => {
        const title = form.get('title').trim();
        if (!title) throw new Error('Digite um nome.');
        o.title = title;
        o.note = form.get('note').trim();
        update();
        detail(o);
        notice(o.kind === 'idea' ? 'Ideia salva' : 'Projeto salvo');
      }, 'input');
  }
  function associate(o, converting = false) {
    const multiple = o.kind === 'idea' && !converting;
    const current = universe.galaxies.filter((g) => g.members.includes(o.id));
    const options = universe.galaxies.map((g) => {
      const checked = current.includes(g) && (multiple || current[0] === g);
      return '<label class="tarefa"><input type="' + (multiple ? 'checkbox' : 'radio') + '" name="members" value="' + g.id +
        '" ' + (checked ? 'checked' : '') + '>' + esc(g.name) + '</label>';
    }).join('');
    openPanel(converting ? 'Escolher galáxia do projeto' : 'Galáxias', '<form class="pilha">' +
      (!multiple ? '<label class="tarefa"><input type="radio" name="members" value="0" ' + (!current.length ? 'checked' : '') + '>Sem galáxia</label>' : '') +
      (options || '<p class="suave">Crie uma galáxia na visão geral para organizar seus objetos.</p>') +
      saveButton(converting ? 'Transformar em projeto' : 'Salvar galáxias') + '</form>', (form) => {
        const members = new Set(form.getAll('members').map(Number));
        for (const g of universe.galaxies) {
          g.members = g.members.filter((id) => id !== o.id);
          if (members.has(g.id)) g.members.push(o.id);
        }
        if (converting) o.kind = 'project';
        update();
        detail(o);
      });
  }
  function mudarArquivo(astro, arquivar) {
    if (!astro || astro.archived === arquivar) return;
    const retomar = universe.resumeId;
    const documento = universe;
    const regiaoAnterior = view === 'mapa' ? scope : null;
    astro.archived = arquivar;
    if (arquivar && universe.resumeId === astro.id) universe.resumeId = null;
    view = 'arquivo';
    update();
    window.scrollTo(0, 0);
    if (arquivar && !movimentoReduzido()) {
      const cena = $('.arte-arquivo');
      cena.insertAdjacentHTML('beforeend', '<div class="astro-arquivado">' + canvas(astro.kind, astro.color, astro.id) + '</div>');
      const rastro = cena.lastElementChild;
      renderArt(rastro);
      rastro.addEventListener('animationend', () => rastro.remove(), { once: true });
      $('#abismo').classList.add('abismo-ativo');
    }
    $('#lista-titulo').focus({ preventScroll: true });
    notice(arquivar ? 'Objeto arquivado' : 'Objeto restaurado', arquivar ? () => {
      if (universe !== documento) return;
      astro.archived = false;
      if (retomar === astro.id && !universe.resumeId) universe.resumeId = retomar;
      update();
      if (regiaoAnterior !== null) show('mapa', regiaoAnterior, true);
      else detail(astro);
      notice('Objeto restaurado');
    } : null);
  }

  function soltarAbismo(ponto, ids) {
    if (view !== 'mapa') return;
    posicoesAbismo[scope ?? 'home'] = ponto;
    gestos.orbitas.soltar('abismo');
    const engolidos = new Set(ids);
    const astros = ids.length ? inScope().filter(({ id }) => engolidos.has(id)) : [];
    if (!astros.length) {
      salvarLocal();
      render();
      return;
    }
    const documento = universe;
    const regiao = scope;
    const retomar = universe.resumeId;
    if (engolidos.has(retomar)) universe.resumeId = null;
    if (engolidos.has(origemConexao)) origemConexao = null;
    if (engolidos.has(focoConexao)) focoConexao = null;
    if (engolidos.has(inspecionado)) inspecionado = null;
    for (const astro of astros) astro.archived = true;
    update();
    maps.querySelector('.atalho-abismo')?.focus({ preventScroll: true });
    const total = astros.length;
    notice(total === 1 ? '1 astro arquivado' : total + ' astros arquivados', () => {
      if (universe !== documento) return;
      for (const astro of astros) astro.archived = false;
      if (engolidos.has(retomar) && !universe.resumeId) universe.resumeId = retomar;
      update();
      if (view !== 'mapa' || scope !== regiao) show('mapa', regiao, true);
      notice(total === 1 ? '1 astro restaurado' : total + ' astros restaurados');
    });
  }

  function renderLista() {
    if (view === 'arquivo') {
      resultList.innerHTML = (retornoAbismo ? '<div>' + button('voltarArquivo', 'back', 'Voltar') + '</div>' : '') +
        '<div class="cabecalho-astro"><div class="pilha"><h2 id="lista-titulo" tabindex="-1">Arquivo de astros</h2>' +
        '<p class="suave">Abra um astro arquivado para restaurá-lo.</p></div><div class="arte-arquivo">' +
        '<canvas id="abismo" width="420" height="282" aria-hidden="true"></canvas></div></div>' +
        '<div class="resultados">' + (universe.items.filter((o) => o.archived).map((o) => row(o, 'Arquivado')).join('') ||
          '<p class="suave">Nenhum astro arquivado.</p>') + '</div>';
      const arte = $('#abismo').getContext('2d');
      arte.drawImage(arteDoAbismo(), 0, 0);
      renderArt(resultList);
      return;
    }
    const busca = view === 'busca';
    resultList.innerHTML = '<div class="acervo-topo"><h2 id="lista-titulo" tabindex="-1">' +
      (busca ? 'Buscar' : 'Acervo do universo') + '</h2>' +
      (busca ? '' : button('capture', 'plus', 'Nova ideia', 'acervo-nova')) + '</div>' +
      '<div class="filtros-lista"><label>Nome ou trecho<input type="search" id="pesquisa-lista" value="' + esc(pesquisa) + '"></label>' +
      '<div class="campo-form"><label for="filtro-galaxia">Galáxia</label><select id="filtro-galaxia"><option value="">Todas as galáxias</option><option value="0">Ideias avulsas</option>' +
      universe.galaxies.map((g) => '<option value="' + g.id + '">' + esc(g.name) + '</option>').join('') +
      '</select></div></div><p class="suave" id="contagem-lista" role="status"></p><div class="resultados" id="resultados-lista"></div>';
    $('#filtro-galaxia').value = filtroGalaxia;
    renderResultados();
  }
  function renderResultados() {
    const query = normalize(pesquisa.trim());
    const grupoFiltrado = grupo(universe, Number(filtroGalaxia));
    const itens = filtroGalaxia === '0' ? avulsos(universe) : grupoFiltrado ? visibleGroup(grupoFiltrado) : ativos(universe);
    const linhas = itens.flatMap((o) => {
      const kind = o.kind === 'project' ? 'Projeto' : 'Ideia';
      if (!query) return [row(o, primeiraPendente(o)?.text || kind)];
      const note = normalize(o.note).indexOf(query);
      const base = normalize(o.title).includes(query) || note >= 0 ?
        [row(o, note >= 0 ? kind + ' · ' + o.note.slice(Math.max(0, note - 20), note + 70) : kind)] : [];
      const textos = (o.textos || []).flatMap((texto) => {
        const trecho = normalize(texto.body).indexOf(query);
        if (trecho < 0 && !normalize(texto.title).includes(query)) return [];
        const contexto = 'Texto · ' + o.title + (trecho < 0 ? '' :
          ' · ' + texto.body.slice(Math.max(0, trecho - 20), trecho + query.length + 50).trim());
        return [row({ ...o, title: texto.title }, contexto, 'readText:' + o.id + ':' + texto.id)];
      });
      return base.concat(textos, o.tasks.filter((t) => normalize(t.text).includes(query)).map((t) =>
        row({ ...o, title: t.text }, 'Tarefa · ' + o.title, 'detail:' + o.id + ':' + t.id)));
    });
    if (view === 'busca' && query && !filtroGalaxia) {
      const paginas = estudio.dados().paginas.filter((pagina) =>
        [pagina.titulo, pagina.texto, pagina.pedido, pagina.entrega?.titulo || ''].some((valor) => normalize(valor).includes(query)));
      linhas.push(...paginas.map((pagina) => '<div class="linha"><button type="button" data-cmd="estudioPagina:' +
        pagina.id + '">' + icon('edit') + '<span>' + esc(pagina.titulo || pagina.entrega?.titulo || 'Sem título') +
        '<small>Página do Estúdio</small></span></button></div>'));
    }
    $('#contagem-lista').textContent = linhas.length === 1 ? '1 resultado' : linhas.length + ' resultados';
    const results = $('#resultados-lista');
    results.innerHTML = linhas.join('') || '<p class="suave">Nenhum resultado encontrado.</p>';
    renderArt(results);
  }
  function fundir(o) {
    const ideias = ativos(universe).filter((par) => par.kind === 'idea' && par.id !== o.id);
    if (!ideias.length) {
      openPanel('Fundir ideias', '<p>Crie outra ideia para combinar com esta.</p>');
      return;
    }
    openPanel('Fundir ideias', '<form class="pilha"><p>Crie uma nova ideia a partir de ' + esc(o.title) +
      '. As duas ideias continuam no universo e aparecem como fontes.</p><div class="campo-form"><label for="origem-fusao">Combinar com</label>' +
      '<select name="origem" id="origem-fusao" required>' +
      ideias.map((par) => '<option value="' + par.id + '">' + esc(par.title) + '</option>').join('') +
      '</select></div><label>Nome da nova ideia<input name="titulo" maxlength="72" required></label>' +
      '<label>Como essas ideias se combinam?<textarea name="descricao" maxlength="4000" rows="3"></textarea></label>' +
      '<div>' + saveButton('Criar ideia combinada') + '</div></form>', (form) => {
      const titulo = form.get('titulo').trim();
      if (!titulo) throw new Error('Digite o nome da nova ideia.');
      const origem = Number(form.get('origem'));
      if (!ideias.some((par) => par.id === origem)) throw new Error('Escolha uma ideia para combinar.');
      const nova = capturar(universe, titulo);
      nova.note = form.get('descricao').trim();
      nova.sources = [o.id, origem];
      update();
      detail(nova);
      if (!movimentoReduzido()) {
        const arte = $('#detalhe .cabecalho-astro canvas');
        const fusao = document.createElement('div');
        fusao.className = 'fusao-animacao';
        fusao.ariaHidden = 'true';
        fusao.innerHTML = canvas('idea', o.color, o.id) + canvas('idea', objeto(universe, origem).color, origem);
        arte.after(fusao);
        renderArt(fusao);
        fusao.firstElementChild.addEventListener('animationend', () => fusao.remove(), { once: true });
        arte.classList.add('ideia-combinada');
      }
      notice('Ideias combinadas');
    }, 'select');
  }

  function download() {
    estudio.flush();
    const text = JSON.stringify(estudio.dados().paginas.length ? { ...universe, estudio: estudio.dados() } : universe, null, 2);
    if (new Blob([text]).size > arquivoLimite) throw new Error('O universo excede o limite de 8 MiB por arquivo.');
    if (appAndroid) {
      pedirArquivoAndroid('exportar', text);
      return;
    }
    const href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const anchor = document.createElement('a');
    anchor.href = href;
    anchor.download = 'Meu universo.oficina.json';
    document.body.append(anchor);
    anchor.click();
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(href), 30000);
    if (dirty) { dirty = false; salvarLocal(); }
    notice('Download solicitado · confira o arquivo no navegador');
  }
  function replace(next, message, revisao = 0, acervo) {
    estudio.flush();
    if (acervo) estudio.carregar(acervo);
    gestos.orbitas.limpar();
    ultimoGiro = 0;
    universe = next;
    desfazer = null;
    revisaoServidor = revisao;
    dirty = false;
    salvarLocal();
    closePanel();
    show('mapa', null, true);
    notice(message);
  }
  function confirmReplacement(next, message, revisao = 0, acervo) {
    if (!dirty && !universe.items.length && !universe.galaxies.length && (!acervo || !estudio.dados().paginas.length)) {
      replace(next, message, revisao, acervo);
      return;
    }
    const destino = acervo ? 'o universo e as páginas do Estúdio' : 'o universo';
    openPanel('Substituir universo aberto?', '<form class="pilha"><p>Esta ação substitui ' + destino +
      ' deste perfil. Exporte o arquivo atual para guardar uma cópia.</p><div class="acoes">' +
      button('download', 'export', 'Salvar arquivo atual') + saveButton('Substituir universo') + '</div></form>',
      () => replace(next, message, revisao, acervo));
  }
  async function operarServidor(salvando) {
    if (operacaoServidor || !perfil?.servidor) return;
    const documento = universe;
    const titular = perfil.id;
    const edicao = alteracao;
    const mensagem = $('#erro');
    const controles = () => panel.querySelectorAll('[data-cmd=saveServer], [data-cmd=openServer]');
    operacaoServidor = true;
    controles().forEach((controle) => { controle.disabled = true; });
    mensagem.textContent = '';
    try {
      if (salvando) {
        const { revisao } = await solicitarServidor({
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', 'If-Match': '"' + revisaoServidor + '"' },
          body: JSON.stringify(documento),
        });
        if (perfil?.id !== titular) return;
        if (universe === documento) {
          revisaoServidor = revisao;
          if (edicao === alteracao) dirty = false;
          salvarLocal();
        }
        notice('Universo salvo no servidor');
      } else {
        const { universo: remoto, revisao } = await solicitarServidor();
        if (!mensagem.isConnected || !panel.open || universe !== documento) return;
        if (remoto === null) {
          notice('Você ainda não tem um universo salvo no servidor');
          return;
        }
        confirmReplacement(lerUniverso(JSON.stringify(remoto)), 'Universo aberto do servidor', revisao);
      }
    } catch (error) {
      if (mensagem.isConnected && panel.open) mensagem.textContent = error.message;
      else if (perfil?.id === titular) notice(error.message);
    } finally {
      operacaoServidor = false;
      controles().forEach((controle) => { controle.disabled = false; });
    }
  }
  function abrirIntegracoes({ estudio = false } = {}) {
    if (!perfil?.servidor) return;
    const caminho = 'mcp/tokens';
    openPanel(estudio ? 'Conectar meu agente' : 'Integrações MCP', '<div class="pilha" id="integracoes-mcp">' +
      (estudio ? '<p>Configure o endereço da Oficina e o token no conector MCP do seu agente. Habilite listar_pedidos_estudio e entregar_no_estudio para que ele busque pedidos e entregue os materiais nesta conta.</p>' :
        '<p>Gere um token para conectar a Zapia ou outro cliente MCP ao seu universo.</p>') +
      '<label>Endereço do servidor MCP<input id="endereco-mcp" readonly></label>' +
      '<form class="pilha"><label>Nome do token<input name="nome" placeholder="' + (estudio ? 'Meu agente de pesquisa' : 'Zapia') +
      '" maxlength="60" required></label>' +
      '<div>' + saveButton('Gerar token') + '</div></form>' +
      '<div class="pilha" id="token-emitido" hidden>' +
      '<p role="status">Copie o token agora. Ele só aparece uma vez e dá acesso ao seu universo pelo MCP.</p>' +
      '<label>Token de acesso<input id="segredo-mcp" readonly autocomplete="off" spellcheck="false"></label>' +
      '<div class="acoes"><button type="button" id="copiar-token">Copiar token</button><span role="status" id="status-copia"></span></div></div>' +
      '<h3>Tokens ativos</h3><p class="suave" id="status-tokens" role="status">Carregando tokens…</p>' +
      '<ul id="lista-tokens" class="tokens-mcp"></ul></div>', gerar);
    const area = $('#integracoes-mcp');
    const formulario = area.querySelector('form');
    const botaoGerar = formulario.querySelector('button');
    const lista = $('#lista-tokens');
    const status = $('#status-tokens');
    const erro = $('#erro');
    const segredo = $('#segredo-mcp');
    const emitido = $('#token-emitido');
    const statusCopia = $('#status-copia');
    const data = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
    const aberto = () => panel.open && area.isConnected;
    let tokens = [], limite = 0, ocupado = true;
    botaoGerar.disabled = true;
    $('#endereco-mcp').value = new URL('./mcp', location.href).href;
    $('#copiar-token').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(segredo.value);
        statusCopia.textContent = 'Token copiado';
      } catch {
        segredo.select();
        statusCopia.textContent = 'Copie o token selecionado.';
      }
    });
    lista.addEventListener('click', (event) => {
      const botao = event.target.closest('button[data-token-id]');
      if (botao) void revogar(botao);
    });
    void carregar();

    function desenharLista() {
      status.textContent = tokens.length ? tokens.length + ' de ' + limite + ' tokens ativos' : 'Nenhum token ativo';
      lista.innerHTML = tokens.map(({ id, nome, criadoEm, ultimoUso }) =>
        '<li><div><strong>' + esc(nome) + '</strong><small>Criado em ' + data.format(new Date(criadoEm)) +
        ' · ' + (ultimoUso ? 'Último uso em ' + data.format(new Date(ultimoUso)) : 'Ainda sem uso') +
        '</small></div><button type="button" data-token-id="' + esc(id) + '" aria-label="Revogar token ' +
        esc(nome) + '">Revogar</button></li>').join('');
    }
    async function executar(operacao) {
      ocupado = true;
      botaoGerar.disabled = true;
      lista.querySelectorAll('button').forEach((botao) => { botao.disabled = true; });
      erro.textContent = '';
      try { await operacao(); }
      catch (falha) {
        if (aberto()) erro.textContent = falha.message;
      } finally {
        ocupado = false;
        if (aberto()) {
          botaoGerar.disabled = tokens.length >= limite;
          lista.querySelectorAll('button').forEach((botao) => { botao.disabled = false; });
        }
      }
    }
    async function carregar() {
      await executar(async () => {
        status.textContent = '';
        const resultado = await solicitarApi(caminho);
        if (!aberto()) return;
        ({ tokens, limite } = resultado);
        desenharLista();
      });
    }
    async function gerar(form) {
      if (ocupado || tokens.length >= limite) return;
      await executar(async () => {
        const { token, credencial } = await solicitarApi(caminho, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ nome: form.get('nome') }),
        });
        if (!aberto()) return;
        tokens.unshift(credencial);
        desenharLista();
        formulario.reset();
        segredo.value = token;
        emitido.dataset.tokenId = credencial.id;
        emitido.hidden = false;
        statusCopia.textContent = '';
        segredo.focus();
        segredo.select();
      });
    }
    async function revogar(botao) {
      const id = botao.dataset.tokenId;
      const credencial = tokens.find((item) => item.id === id);
      if (ocupado || !credencial || !confirm('Revogar o token “' + credencial.nome + '”? A integração que o usa perde o acesso.')) return;
      await executar(async () => {
        await solicitarApi(caminho + '/' + id, { method: 'DELETE' });
        if (!aberto()) return;
        tokens = tokens.filter((item) => item.id !== id);
        if (emitido.dataset.tokenId === id) {
          segredo.value = '';
          emitido.hidden = true;
        }
        desenharLista();
        formulario.elements.nome.focus();
      });
    }
  }
  function importarUniverso(texto) {
    let next, acervo;
    try {
      next = lerUniverso(texto);
      const dados = JSON.parse(texto);
      if (dados.estudio !== undefined) acervo = entregasDoEstudio.acervo(dados.estudio);
    }
    catch (erro) {
      const mensagem = erro instanceof SyntaxError ? 'O arquivo não contém um JSON completo.' : erro.message;
      openPanel('Não foi possível abrir', '<p class="erro">' + esc(mensagem) + '</p>');
      return;
    }
    confirmReplacement(next, 'Universo aberto', 0, acervo);
  }

  function pedirArquivoAndroid(acao, conteudo) {
    if (!globalThis.OficinaAndroid) {
      notice('Atualize o Android System WebView para usar os arquivos.');
      titularImportacao = null;
      return;
    }
    globalThis.OficinaAndroid.postMessage(JSON.stringify({ acao, conteudo }));
  }

  if (globalThis.OficinaAndroid) {
    globalThis.OficinaAndroid.onmessage = ({ data }) => {
      const titular = titularImportacao;
      titularImportacao = null;
      if (data && titular && perfil?.id === titular) importarUniverso(data);
    };
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || !perfil) return;
    const titular = perfil.id;
    try {
      if (file.size > arquivoLimite) throw new Error('O arquivo excede o limite de 8 MiB.');
      const texto = await file.text();
      if (perfil?.id === titular) importarUniverso(texto);
    } catch (error) {
      if (perfil?.id !== titular) return;
      openPanel('Não foi possível abrir', '<p class="erro">' + esc(error.message) + '</p>');
    }
  });
  panel.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!onSubmit || submetendo) return;
    const erro = $('#erro');
    const botao = e.submitter;
    submetendo = true;
    if (botao) botao.disabled = true;
    try { await onSubmit(new FormData(e.target)); }
    catch (error) { if (erro.isConnected) erro.textContent = error.message; }
    finally {
      submetendo = false;
      if (botao?.isConnected) botao.disabled = false;
    }
  });
  panel.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (!submetendo) closePanel(true);
  });
  panel.addEventListener('close', () => {
    if (!panel.open) $('#integracoes-mcp')?.remove();
  });
  detalhe.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = new FormData(e.target).get('text').trim();
    if (!text) { $('#erro-detalhe').textContent = 'Digite o nome da tarefa.'; return; }
    const o = objeto(universe, detalheAtual);
    const task = { id: universe.nextId++, text, done: false };
    o.tasks.push(task);
    update();
    $('#tarefa-' + task.id + ' input').focus();
  });
  detalhe.addEventListener('change', (e) => {
    if (!e.target.matches('[data-task]')) return;
    const owner = objeto(universe, Number(e.target.dataset.owner));
    const id = Number(e.target.dataset.task);
    owner.tasks.find((t) => t.id === id).done = e.target.checked;
    update();
    const tarefa = $('#tarefa-' + id);
    if (e.target.checked && !movimentoReduzido()) tarefa.classList.add('tarefa-concluida');
    tarefa.querySelector('input').focus({ preventScroll: true });
  });
  resultList.addEventListener('input', (e) => {
    if (e.target.id === 'pesquisa-lista') pesquisa = e.target.value;
    else if (e.target.id === 'filtro-galaxia') filtroGalaxia = e.target.value;
    else return;
    renderResultados();
  });
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-cmd]');
    if (!target || !perfil || (submetendo && panel.contains(target))) return;
    const [command, id, task] = target.dataset.cmd.split(':');
    const o = objeto(universe, Number(id));
    switch (command) {
      case 'estudio':
        if (view !== 'estudio') {
          show('estudio', null, true);
          estudio.abrir();
        }
        break;
      case 'estudioPagina':
        show('estudio');
        estudio.abrirPagina(id);
        break;
      case 'mapa': voltarAoUniverso(); break;
      case 'lista':
        if (view !== 'lista') {
          pesquisa = '';
          filtroGalaxia = view === 'mapa' && scope !== null ? String(scope) : '';
        }
        show(command, null, true);
        break;
      case 'scope':
        if (Number(id) === 0) show('mapa', 0, true);
        else if (!modoMover) {
          const entrar = () => show('mapa', Number(id), true);
          if (mapa3D) mapa3D.aproximar(target.querySelector('canvas'), entrar);
          else entrar();
        }
        break;
      case 'pausarOrbitas': gestos.orbitas.alternar(); break;
      case 'moveMap':
        modoLente = false;
        inspecionado = null;
        modoMover = !modoMover;
        if (modoMover) {
          modoConectar = false;
          origemConexao = null;
        }
        render();
        maps.querySelector('[data-cmd=moveMap]')?.focus({ preventScroll: true });
        if (modoMover) notice('Arraste pelo desenho ou pelo nome. Com o teclado, use as setas.');
        break;
      case 'linkMode':
        modoLente = false;
        inspecionado = null;
        modoMover = false;
        modoConectar = !modoConectar;
        origemConexao = focoConexao = null;
        render();
        maps.querySelector('[data-cmd=linkMode]')?.focus({ preventScroll: true });
        break;
      case 'lensMode':
        modoLente = !modoLente;
        modoMover = modoConectar = false;
        inspecionado = origemConexao = focoConexao = null;
        render();
        maps.querySelector('[data-cmd=lensMode]')?.focus({ preventScroll: true });
        break;
      case 'capture': capture(); break;
      case 'search':
        if (view !== 'busca') {
          pesquisa = filtroGalaxia = '';
          show('busca');
        }
        $('#pesquisa-lista').focus();
        break;
      case 'close': closePanel(true); break;
      case 'settings': configuracoes(); break;
      case 'profileEdit': editarPerfil(); break;
      case 'linkServer': vincularServidor(); break;
      case 'logout': void sairDoPerfil(); break;
      case 'undo': desfazer?.(); break;
      case 'examples': confirmReplacement(universoExemplo(), 'Exemplos abertos'); break;
      case 'resume': {
        const resume = objeto(universe, universe.resumeId);
        detail(resume, primeiraPendente(resume)?.id);
        break;
      }
      case 'detail':
        if (modoMover && maps.contains(target)) break;
        if (modoLente && maps.contains(target)) {
          gestos.focarLente(target);
        } else if (modoConectar && maps.contains(target)) {
          if (origemConexao !== null && origemConexao !== o.id) criarConexao(origemConexao, o.id);
          else {
            origemConexao = o.id;
            render();
            maps.querySelector('[data-mapa-id="' + o.id + '"]')?.focus({ preventScroll: true });
          }
        } else if (mapa3D && maps.contains(target)) {
          mapa3D.aproximar(target.querySelector('canvas'), () => detail(o, Number(task)));
        } else detail(o, Number(task));
        break;
      case 'investigate': detail(o); break;
      case 'backDetail': voltarDoDetalhe(); break;
      case 'nextTask': $('#tarefa-' + id + ' input')?.focus(); break;
      case 'locate': {
        const regiao = universe.galaxies.find((g) => g.id === scope && g.members.includes(o.id)) ||
          universe.galaxies.find((g) => g.members.includes(o.id));
        show('mapa', regiao?.id ?? 0);
        focoConexao = o.id;
        gestos.atualizar();
        const marcador = maps.querySelector('[data-mapa-id="' + o.id + '"]');
        marcador.classList.add('astro-localizado');
        marcador.focus();
        break;
      }
      case 'edit': edit(o); break;
      case 'readText': abrirTexto(o, Number(task)); break;
      case 'newText': editarTexto(o); break;
      case 'editText': editarTexto(o, o.textos.find((texto) => texto.id === Number(task))); break;
      case 'removeText': removerTexto(o, o.textos.find((texto) => texto.id === Number(task))); break;
      case 'fusion': fundir(o); break;
      case 'convert': associate(o, true); break;
      case 'associate': associate(o); break;
      case 'archive': mudarArquivo(o, true); break;
      case 'restore': mudarArquivo(o, false); break;
      case 'menu':
        openPanel('Mais opções', '<div class="pilha menu-compacto">' + button('files', 'box', 'Arquivos') +
          button('settings', 'settings', 'Configurações') + button('archived', 'hole', 'Buraco Negro') + '</div>');
        break;
      case 'files':
        openPanel('Meu universo', '<div class="pilha">' + (perfil.servidor ?
          '<div class="acoes">' + btn('saveServer', '', 'Salvar no servidor', 'Salvar no servidor', 'primario', operacaoServidor ? 'disabled' : '') +
          btn('openServer', '', 'Abrir do servidor', 'Abrir do servidor', '', operacaoServidor ? 'disabled' : '') +
          button('integrations', '', 'Integrações MCP') + '</div>' : '') +
          '<p>Exporte uma cópia ou abra um universo salvo em outro dispositivo.</p><div class="acoes">' +
          button('download', 'export', 'Exportar universo') + button('open', 'box', 'Abrir universo') +
          button('archived', 'box', 'Arquivo de astros') + '</div></div>');
        break;
      case 'saveServer': operarServidor(true); break;
      case 'openServer': operarServidor(false); break;
      case 'integrations': abrirIntegracoes(); break;
      case 'voltarArquivo': voltarDoArquivo(); break;
      case 'archived':
        closePanel();
        if (target.matches('[data-arrastar-abismo]')) {
          const retorno = { scrollY, scope };
          const entrar = () => show('arquivo', null, true, retorno);
          if (mapa3D) mapa3D.aproximar(target.querySelector('canvas'), entrar);
          else entrar();
        } else show('arquivo', null, true);
        break;
      case 'open':
        if (appAndroid) {
          if (titularImportacao) break;
          titularImportacao = perfil.id;
          pedirArquivoAndroid('abrir');
        } else fileInput.click();
        break;
      case 'download':
        try { download(); } catch (error) { notice(error.message); }
        break;
      case 'newGalaxy':
        openPanel('Nova galáxia', '<form class="pilha"><label>Nome<input name="name" maxlength="72" required></label>' +
          saveButton('Criar galáxia') + '</form>', (form) => {
            const name = form.get('name').trim();
            if (!name) throw new Error('Digite o nome da galáxia.');
            const id = universe.nextId++;
            universe.galaxies.push({ id, name, color: id % 6, members: [] });
            closePanel();
            update();
          }, 'input');
        break;
    }
  });
  window.addEventListener('beforeunload', (event) => {
    if (!pendenciasLocais && !erroLocal && !estudio.pendente()) return;
    event.preventDefault();
    event.returnValue = '';
  });
  $('#visualizacao').innerHTML = button('mapa', 'orbit', 'Universo') + button('estudio', 'edit', 'Estúdio') +
    button('lista', 'list', 'Acervo');
  $('#global').innerHTML = button('files', 'box', 'Arquivos') + button('search', 'find', 'Buscar') +
    button('capture', 'plus', 'Nova ideia', 'primario') + button('settings', 'settings', 'Configurações') +
    button('menu', 'menu', 'Mais opções', 'menu-movel');
  $('#mapa').addEventListener('animationend', (event) => {
    if (event.animationName === 'home-chegada') $('#mapa').classList.remove('chegada');
  });
  function removerEfeitos() {
    if (!movimentoReduzido()) return;
    mapa3D?.concluir();
    if (fecharAnimacao) closePanel();
    document.getAnimations().forEach((animacao) => animacao.cancel());
    $('#mapa').classList.remove('chegada');
    document.querySelectorAll('.fusao-animacao, .astro-arquivado').forEach((arte) => arte.remove());
    const efeitos = ['pulso-encontro', 'abismo-ativo', 'ideia-combinada', 'aviso-chegou', 'tarefa-concluida'];
    document.querySelectorAll(efeitos.map((nome) => '.' + nome).join(', ')).forEach((alvo) => {
      alvo.classList.remove(...efeitos);
    });
  }
  reduce.addEventListener('change', removerEfeitos);
  window.addEventListener('oficina-movimento', removerEfeitos);
  window.addEventListener('oficina-exportacao', (event) => {
    if (perfil) notice(event.detail);
  });
  globalThis.voltarNaOficina = () => {
    if (mapa3D?.cancelar()) return true;
    if ($('#recuperacao').open) { $('#recuperacao').close(); return true; }
    if (panel.open) { if (!submetendo) closePanel(true); return true; }
    if (!perfil) return false;
    if (view === 'detalhe') voltarDoDetalhe();
    else if (view === 'arquivo' && retornoAbismo) voltarDoArquivo();
    else if (view !== 'mapa' || scope !== null) voltarAoUniverso();
    else void sairDoPerfil();
    return true;
  };
  void entrada.mostrar();
})();
