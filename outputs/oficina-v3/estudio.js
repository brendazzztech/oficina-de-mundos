const novoEstudio = () => ({ versao: 1, paginas: [] });

function criarEstudio(area, { salvar, aviso, painel, fechar, conectado, conectar }) {
  let acervo = novoEstudio();
  let paginaId = null, modo = null, filtro = '', timer, menuCelular = false, geracao = 0;
  const ocupados = new Set();
  const cores = { violeta: '#ccb3ff', verde: '#a8e2c7', laranja: '#f5bc94', azul: '#aecef7', claro: '#ede9f7' };
  const comando = (acao, rotulo, icone = '', classe = '') =>
    '<button type="button" data-estudio="' + acao + '" class="' + classe + '">' + (icone ? icon(icone) : '') + esc(rotulo) + '</button>';
  const atual = () => acervo.paginas.find((pagina) => pagina.id === paginaId);
  const nome = (pagina) => pagina.titulo || pagina.entrega?.titulo || 'Sem título';
  const subtitulo = (pagina) => pagina.entrega ? 'Com entrega' : pagina.publicado ? 'Disponível via MCP' : pagina.pedido ? 'Com pedido' : '';

  function persistir() {
    clearTimeout(timer);
    timer = undefined;
    salvar();
  }

  function flush() {
    if (timer !== undefined) persistir();
  }

  function autosalvar() {
    clearTimeout(timer);
    timer = setTimeout(persistir, 320);
  }

  function carregar(dados) {
    clearTimeout(timer);
    timer = undefined;
    acervo = dados ?? novoEstudio();
    paginaId = acervo.paginas[0]?.id ?? null;
    modo = null;
    filtro = '';
    menuCelular = false;
    geracao++;
  }

  function trocar(id, proximoModo = null, focar = true) {
    flush();
    paginaId = id;
    modo = proximoModo;
    menuCelular = false;
    render();
    if (focar) {
      const foco = modo === 'escrever' ? '#estudio-texto' : modo === 'pedir' ? '#estudio-pedido' : '#estudio-titulo';
      area.querySelector(foco)?.focus({ preventScroll: true });
    }
    const pagina = atual();
    if (pagina?.publicado && !pagina.entrega && conectado()) void atualizarEntrega(pagina, false);
  }

  function criarPagina(proximoModo, entrega) {
    if (acervo.paginas.length >= 160) {
      aviso('O Estúdio chegou ao limite de páginas neste perfil. Exporte o acervo antes de iniciar outro.');
      return;
    }
    flush();
    const pagina = { id: crypto.randomUUID(), titulo: '', texto: '', pedido: '' };
    if (entrega) pagina.entrega = entrega;
    acervo.paginas.unshift(pagina);
    persistir();
    trocar(pagina.id, proximoModo);
  }

  function listaDePaginas() {
    const trecho = filtro.trim().toLocaleLowerCase('pt-BR');
    const paginas = acervo.paginas.filter((pagina) => nome(pagina).toLocaleLowerCase('pt-BR').includes(trecho));
    return paginas.map((pagina) => '<button type="button" data-estudio="pagina" data-pagina="' + pagina.id + '"' +
      (pagina.id === paginaId ? ' aria-current="page"' : '') + '>' +
      '<span>' + esc(nome(pagina)) + '</span>' + (subtitulo(pagina) ? '<small>' + subtitulo(pagina) + '</small>' : '') + '</button>').join('') ||
      '<p class="suave">' + (trecho ? 'Nenhuma página encontrada.' : 'Suas páginas aparecem aqui.') + '</p>';
  }

  function paragrafo(conteudo) {
    return '<p class="estudio-paragrafo">' + esc(conteudo) + '</p>';
  }

  function tabela(bloco) {
    return '<div class="estudio-rolagem" tabindex="0" role="region" aria-label="' + esc(bloco.titulo || 'Tabela') +
      '"><table><thead><tr>' + bloco.colunas.map((coluna) => '<th scope="col">' + esc(coluna) + '</th>').join('') +
      '</tr></thead><tbody>' + bloco.linhas.map((linha) => '<tr>' + linha.map((celula) => '<td>' + esc(celula) + '</td>').join('') +
      '</tr>').join('') + '</tbody></table></div>';
  }

  function mapa(bloco) {
    const colunas = Math.min(3, Math.ceil(Math.sqrt(bloco.nos.length)));
    const linhas = Math.ceil(bloco.nos.length / colunas);
    const altura = Math.max(235, linhas * 108);
    const nos = new Map(bloco.nos.map((no, i) => [no.id, {
      ...no, px: no.x === undefined ? 740 * ((i % colunas + .5) / colunas) : 96 + 548 * no.x,
      py: no.y === undefined ? altura * ((Math.floor(i / colunas) + .5) / linhas) : 39 + (altura - 78) * no.y,
    }]));
    const ligacoes = bloco.ligacoes.map(({ de, para }) => {
      const a = nos.get(de), b = nos.get(para);
      return '<path d="M ' + a.px + ' ' + a.py + ' L ' + b.px + ' ' + b.py + '" />';
    });
    const marcadores = [...nos.values()].map((no) => '<g transform="translate(' + no.px + ' ' + no.py + ')">' +
      '<rect x="-89" y="-23" width="178" height="46" rx="11" fill="#181a2b" stroke="' + cores[no.cor] + '"/>' +
      '<title>' + esc(no.nome) + '</title><text text-anchor="middle" dy="5">' +
      esc(no.nome.length > 20 ? no.nome.slice(0, 19) + '…' : no.nome) + '</text></g>');
    return '<div class="estudio-mapa"><div class="estudio-rolagem" tabindex="0" role="region" aria-label="Mapa de relações">' +
      '<svg viewBox="0 0 740 ' + altura + '" aria-hidden="true">' + ligacoes.join('') + marcadores.join('') + '</svg></div>' +
      '<details><summary>Ler relações do mapa</summary><ul>' +
      (bloco.ligacoes.length ? bloco.ligacoes.map(({ de, para, nome }) => '<li>' +
        esc(nos.get(de).nome + ' → ' + nos.get(para).nome + (nome ? ' · ' + nome : '')) + '</li>').join('') :
        [...nos.values()].map((no) => '<li>' + esc(no.nome) + '</li>').join('')) + '</ul></details></div>';
  }

  function desenho(bloco) {
    const w = 640, h = 400;
    const formas = bloco.formas.map((forma) => {
      const tinta = cores[forma.cor];
      if (forma.tipo === 'linha') return '<polyline fill="none" stroke="' + tinta + '" points="' +
        forma.pontos.map(([x, y]) => (x * w) + ',' + (y * h)).join(' ') + '"/>';
      const x = forma.x * w, y = forma.y * h;
      if (forma.tipo === 'rotulo') return '<text x="' + x + '" y="' + y + '" fill="' + tinta + '">' + esc(forma.texto) + '</text>';
      const tamanhoX = forma.largura * w, tamanhoY = forma.altura * h;
      const estilo = ' stroke="' + tinta + '" fill="' + (forma.preencher ? tinta + '44' : 'none') + '"/>';
      if (forma.tipo === 'elipse') return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + tamanhoX / 2 + '" ry="' + tamanhoY / 2 + '"' + estilo;
      return '<rect x="' + (x - tamanhoX / 2) + '" y="' + (y - tamanhoY / 2) + '" width="' + tamanhoX +
        '" height="' + tamanhoY + '" rx="5"' + estilo;
    });
    return '<figure class="estudio-desenho"><svg viewBox="0 0 640 400" aria-hidden="true">' + formas.join('') +
      '</svg><figcaption>' + esc(bloco.descricao) + '</figcaption></figure>';
  }

  function htmlEntrega(entrega) {
    if (!entrega) return '';
    const desenhar = {
      texto: (bloco) => paragrafo(bloco.texto),
      tabela, mapa, desenho,
      link: (bloco) => '<p><a href="' + esc(bloco.url) + '" target="_blank" rel="noreferrer">' + esc(bloco.titulo || bloco.url) + '</a></p>',
    };
    return '<section class="estudio-entrega" aria-label="Entrega do agente"><h3>' + esc(entrega.titulo) + '</h3>' +
      entrega.blocos.map((bloco) => '<div class="estudio-bloco">' +
        (bloco.titulo && bloco.tipo !== 'link' ? '<h4>' + esc(bloco.titulo) + '</h4>' : '') + desenhar[bloco.tipo](bloco) + '</div>').join('') +
      '</section>';
  }

  function editarPagina(pagina) {
    return '<form class="estudio-escrita" data-form-estudio="escrever"><label class="so-leitor" for="estudio-nome">Título da página</label>' +
      '<input id="estudio-nome" name="titulo" maxlength="100" value="' + esc(pagina.titulo) + '" placeholder="Dê um título à página">' +
      '<label class="so-leitor" for="estudio-texto">Suas anotações</label><textarea id="estudio-texto" name="texto" maxlength="64000" rows="8" ' +
      'placeholder="Escreva aqui…">\n' + esc(pagina.texto) + '</textarea><div class="acoes"><button class="primario" type="submit">Concluir</button>' +
      '</div></form>';
  }

  function pedidoDaPagina(pagina) {
    if (modo === 'pedir' && !pagina.publicado) {
      return '<section class="estudio-pedido"><h3>Pedido para meu agente</h3><form data-form-estudio="pedido" class="pilha">' +
        '<label for="estudio-pedido">Que material você quer gerar?</label><textarea id="estudio-pedido" name="pedido" rows="4" maxlength="5000" required ' +
        'placeholder="Ex.: desenhe um mapa das cidades e monte uma tabela com as rotas.">\n' + esc(pagina.pedido) + '</textarea>' +
        '<div class="acoes"><button class="primario" type="submit">Guardar pedido</button>' +
        comando('consultar', 'Cancelar') + '</div></form></section>';
    }
    if (!pagina.pedido) return '';
    if (pagina.entrega && matchMedia('(max-width: 670px)').matches) {
      return '<details class="pedido-original"><summary>Ver o pedido original</summary>' + paragrafo(pagina.pedido) + '</details>';
    }
    const status = pagina.entrega ? 'Entrega disponível' : pagina.publicado ? 'Disponível pelo conector MCP' : 'Pedido guardado neste perfil';
    const publicar = conectado() && !pagina.publicado && !pagina.entrega ? comando('publicar', 'Disponibilizar ao agente', 'export', 'primario') : '';
    const consultar = conectado() && pagina.publicado && !pagina.entrega ? comando('consultarEntrega', 'Buscar entrega', 'reset') : '';
    return '<section class="estudio-pedido"><div class="estudio-pedido-topo"><h3>Pedido para meu agente</h3><small>' + status + '</small></div>' +
      paragrafo(pagina.pedido) +
      (!pagina.entrega && !conectado() ? '<p class="suave">Copie o pedido para a conversa com seu agente. Depois, use “Colar entrega” para abrir a resposta em JSON aqui.</p>' : '') +
      '<div class="acoes">' + publicar + consultar + comando('copiar', 'Copiar pedido') +
      (!pagina.publicado && !pagina.entrega ? comando('pedir', 'Editar pedido') : '') +
      (!pagina.entrega ? comando('importar', 'Colar entrega') : '') + '</div></section>';
  }

  function paginaEmBranco() {
    return '<div class="estudio-inicio"><h2 tabindex="-1" id="estudio-titulo">Estúdio</h2>' +
      '<p class="suave">Escreva suas ideias ou peça ao seu agente de IA que prepare um material.</p><div class="acoes">' +
      comando('nova', 'Começar a escrever', 'plus', 'primario') + comando('novoPedido', 'Pedir ao meu agente', 'jelly') +
      '</div><div class="estudio-importar">' + comando('importar', 'Colar entrega', 'box') + '</div></div>';
  }

  function corpoDaPagina(pagina) {
    const titulo = '<h2 tabindex="-1" id="estudio-titulo">' + esc(nome(pagina)) + '</h2>';
    const nota = modo === 'escrever' ? editarPagina(pagina) : titulo +
      (pagina.texto ? paragrafo(pagina.texto) : '') + '<div class="acoes estudio-atalhos">' +
      comando('escrever', pagina.texto ? 'Editar minhas notas' : 'Escrever', 'edit') +
      (!pagina.pedido && !pagina.entrega && modo !== 'pedir' ? comando('pedir', 'Pedir ao meu agente', 'jelly') : '') +
      '</div>';
    return nota + pedidoDaPagina(pagina) + htmlEntrega(pagina.entrega);
  }

  function render() {
    if (area.hidden) return;
    const pagina = atual();
    area.innerHTML = '<div class="estudio-layout">' +
      '<aside id="estudio-minhas-paginas" class="estudio-acervo' + (menuCelular ? ' aberto' : '') + '" aria-label="Minhas páginas">' +
      '<div class="estudio-acervo-topo"><h2>Minhas páginas</h2>' + comando('nova', 'Nova', 'plus') + '</div>' +
      '<label class="so-leitor" for="estudio-filtro">Buscar página</label><input id="estudio-filtro" type="search" value="' + esc(filtro) +
      '" placeholder="Buscar página">' + '<nav class="estudio-paginas" aria-label="Páginas">' + listaDePaginas() + '</nav>' +
      '<div class="estudio-acervo-rodape">' + comando('importar', 'Colar entrega', 'box') +
      (conectar ? comando('conectar', 'Conectar meu agente', 'link') : '') + '</div></aside>' +
      '<article class="estudio-pagina"><div class="estudio-barra">' +
      '<button type="button" data-estudio="menu" class="estudio-menu" aria-controls="estudio-minhas-paginas" aria-expanded="' +
      menuCelular + '">' + icon('list') + '<span>Páginas</span></button>' +
      (pagina ? comando('novoPedido', 'Novo pedido', 'plus', 'estudio-novo-pedido') : '') +
      '<span role="status" class="estudio-status"></span></div>' +
      (pagina ? corpoDaPagina(pagina) : paginaEmBranco()) + '</article></div>';
  }

  function status(mensagem) {
    const campo = area.querySelector('.estudio-status');
    if (campo) campo.textContent = mensagem;
  }

  async function sincronizar(pagina, publicar) {
    const chave = pagina.id;
    if (ocupados.has(chave)) return;
    const rodada = geracao;
    ocupados.add(chave);
    const botao = area.querySelector('[data-estudio="' + (publicar ? 'publicar' : 'consultarEntrega') + '"]');
    if (botao) botao.disabled = true;
    const mesmo = () => rodada === geracao && atual() === pagina && !area.hidden;
    try {
      if (publicar) {
        await solicitarApi('estudio', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: chave, titulo: nome(pagina), pedido: pagina.pedido }),
        });
        if (rodada !== geracao) return;
        pagina.publicado = true;
      } else {
        const { pedido } = await solicitarApi('estudio/' + chave);
        if (rodada !== geracao || pagina.entrega) return;
        if (!pedido.entrega) {
          if (mesmo()) status('Aguardando a entrega do seu agente.');
          return;
        }
        pagina.entrega = entregasDoEstudio.ler(pedido.entrega);
      }
      persistir();
      if (mesmo()) { render(); status(publicar ? 'Pedido disponível pelo conector MCP.' : 'Entrega recebida.'); }
    } catch (erro) {
      if (mesmo()) status(erro.message);
    } finally {
      ocupados.delete(chave);
      if (botao?.isConnected) botao.disabled = false;
    }
  }

  function atualizarEntrega(pagina, explicito) {
    if (!pagina?.publicado || pagina.entrega) return;
    if (!conectado()) {
      if (explicito) status('Vincule o perfil web para buscar entregas pelo servidor.');
      return;
    }
    return sincronizar(pagina, false);
  }

  function importar() {
    const pagina = atual();
    painel('Colar entrega', '<form class="pilha"><label>Entrega em JSON<textarea name="entrega" rows="8" maxlength="240000" required></textarea></label>' +
      '<div><button type="submit" class="primario">Abrir entrega</button></div></form>', (form) => {
      let dados;
      try { dados = JSON.parse(form.get('entrega')); }
      catch { throw new Error('O texto colado precisa ser o JSON completo da entrega.'); }
      const entrega = entregasDoEstudio.ler(dados);
      if (pagina && !pagina.entrega) {
        pagina.entrega = entrega;
        persistir();
        trocar(pagina.id);
      } else criarPagina(null, entrega);
      fechar();
      status('Entrega adicionada.');
    }, 'textarea');
  }

  async function copiar(pagina) {
    const pedido = pagina.publicado && conectado() ? 'Busque meu pedido ' + pagina.id +
      ' com listar_pedidos_estudio e devolva o resultado com entregar_no_estudio.' :
      'Prepare o material solicitado para o Estúdio da Oficina de Mundos.\n\n' + pagina.pedido +
      '\n\nDevolva apenas um objeto JSON válido, sem cercas de código, com "titulo" e "blocos" (lista de objetos). Use os tipos que couberem. ' +
      'Exemplos de blocos aceitos:\n' + entregasDoEstudio.formatos;
    try {
      await navigator.clipboard.writeText(pedido);
      if (atual() === pagina) status('Pedido copiado. Cole na conversa com seu agente.');
    } catch {
      if (atual() !== pagina || area.hidden) return;
      painel('Copiar pedido', '<label>Selecione e copie o pedido<textarea readonly rows="10">\n' + esc(pedido) + '</textarea></label>',
        null, 'textarea');
      document.querySelector('#painel textarea').select();
    }
  }

  area.addEventListener('click', (evento) => {
    const botao = evento.target.closest('[data-estudio]');
    if (!botao) return;
    const pagina = atual();
    switch (botao.dataset.estudio) {
      case 'menu': {
        menuCelular = !menuCelular;
        area.querySelector('.estudio-acervo').classList.toggle('aberto', menuCelular);
        botao.setAttribute('aria-expanded', String(menuCelular));
        break;
      }
      case 'pagina':
        trocar(botao.dataset.pagina);
        window.scrollTo(0, 0);
        break;
      case 'nova': criarPagina('escrever'); break;
      case 'novoPedido': criarPagina('pedir'); break;
      case 'escrever': trocar(pagina.id, 'escrever'); break;
      case 'consultar': trocar(pagina.id); break;
      case 'pedir': if (!ocupados.has(pagina.id)) trocar(pagina.id, 'pedir'); break;
      case 'importar': importar(); break;
      case 'conectar': conectar?.(); break;
      case 'publicar': if (conectado() && pagina?.pedido && !pagina.publicado) void sincronizar(pagina, true); break;
      case 'consultarEntrega': void atualizarEntrega(pagina, true); break;
      case 'copiar': if (pagina?.pedido) void copiar(pagina); break;
    }
  });

  area.addEventListener('input', ({ target }) => {
    if (target.id === 'estudio-filtro') {
      filtro = target.value;
      area.querySelector('.estudio-paginas').innerHTML = listaDePaginas();
      return;
    }
    const pagina = atual();
    if (pagina && (target.id === 'estudio-nome' || target.id === 'estudio-texto')) {
      pagina[target.name] = target.value;
      autosalvar();
    }
  });

  area.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const pagina = atual();
    if (!pagina) return;
    if (evento.target.dataset.formEstudio === 'pedido') {
      const pedido = new FormData(evento.target).get('pedido').trim();
      if (!pedido) { status('Descreva o material que você quer gerar.'); return; }
      pagina.pedido = pedido;
      if (!pagina.titulo.trim()) pagina.titulo = pedido.split('\n')[0].slice(0, 100);
      persistir();
    }
    trocar(pagina.id);
  });

  return {
    render, carregar, flush, dados: () => acervo, pendente: () => timer !== undefined,
    abrirPagina: trocar,
    abrir(modoInicial = null) {
      if (modoInicial === 'pedir') criarPagina('pedir');
      else if (modoInicial === 'escrever') criarPagina('escrever');
      else trocar(paginaId, null, false);
    },
  };
}
