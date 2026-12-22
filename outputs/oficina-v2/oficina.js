// Ligações entre o mapa, a lista e os painéis. A fonte de dados é a mesma.
let filter = 'all',
  query = '',
  timer;
const plural = (n, a, b) => n + ' ' + (n === 1 ? a : b);
function counts() {
  const n = active().filter(project).length;
  return [
    plural(active().length - n, 'ideia', 'ideias'),
    plural(n, 'projeto', 'projetos'),
    plural(visibleLinks().length, 'conexão', 'conexões'),
  ].join('  ·  ');
}
function notify(text, cmd = '', label = '') {
  clearTimeout(timer);
  const b = $('#snack');
  (panel.open ? panel : document.body).append(b);
  b.innerHTML = '<span>' + esc(text) + '</span>' + (cmd ? btn(cmd, '', label, label) : '');
  b.classList.add('show');
  timer = setTimeout(() => b.classList.remove('show'), 3400);
}
function setup() {
  $('#views').innerHTML =
    btn('map', 'orbit', 'Universo', 'Universo') + btn('list', 'list', 'Lista', 'Lista');
  $('#global').innerHTML =
    btn('search', 'find', 'Buscar') +
    btn('history', 'history', 'Histórico') +
    btn('new', 'plus', 'Nova ideia', 'Nova ideia', 'primary');
  $('#undo').innerHTML = btn('undo', 'undo', 'Desfazer') + btn('redo', 'redo', 'Refazer');
  $('#tools').innerHTML =
    btn('select', 'pointer', 'Selecionar e mover') +
    btn('pan', 'hand', 'Navegar') +
    btn('link', 'link', 'Conectar') +
    btn('lens', 'lens', 'Lente de investigação') +
    '<i></i>' +
    btn('suggest', 'sparkle', 'Descobertas · IA simulada');
  $('#lower').innerHTML = btn('help', 'help', 'Como usar') + btn('archive', 'box', 'Arquivo');
  $('#zoom').innerHTML =
    btn('out', 'minus', 'Diminuir') +
    btn('actual', '', 'Voltar a 100%', '100%', 'value') +
    btn('in', 'plus', 'Aumentar') +
    '<i></i>' +
    btn('fit', 'fit', 'Enquadrar universo');
  const hole = abismo({ w: 320, h: 160, d: 1.5 }, 30);
  vault.append(hole.canvas, document.createElement('span'));
  vault.title = 'Arraste aqui para arquivar';
  $('#empty').innerHTML =
    '<h2>Seu universo começa com uma ideia.</h2>' +
    mainAction('new', 'plus', 'Criar primeira ideia') +
    mainAction('examples', 'reset', 'Ver exemplos', '');
  lens.querySelector('button').hidden = true;
}
function mode(m) {
  tool = m;
  source = 0;
  hover = 0;
  space.dataset.mode = m;
  lens.hidden = m !== 'lens';
  if (m === 'lens') {
    lx = W * 0.5;
    ly = H * 0.433;
    focusLens = -1;
  }
  $('#tools')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.cmd === m));
  hint();
}
function hint() {
  const b = $('#hint');
  let message = overVault
    ? 'Solte para arquivar'
    : target
      ? !project(item(target)) && !project(item(capture.id)) && tool !== 'link'
        ? 'Solte para fundir ideias'
        : 'Solte para conectar'
      : {
          select: 'Arraste uma bolha sobre outra para fundir ideias',
          pan: 'Arraste o espaço para navegar',
          link: source
            ? 'Escolha o segundo objeto · repita para desfazer o vínculo'
            : 'Selecione dois objetos para conectar',
          lens: 'Mova a lente e toque no detalhe para investigar',
        }[tool];
  b.innerHTML = icon(overVault ? 'box' : tool === 'select' ? 'drag' : tool) + esc(message);
  b.classList.toggle('special', !!(overVault || target || tool !== 'select'));
}
function syncHistory() {
  $('#undo [data-cmd=undo]').disabled = !cursor;
  $('#undo [data-cmd=redo]').disabled = cursor === records.length - 1;
}
function refresh() {
  if (isolate && (!item(isolate) || item(isolate).archived)) isolate = 0;
  $('#workspace').innerHTML =
    btn('workspace', 'down', 'Opções do universo', 'Meu universo', 'spaceName') +
    '<small>' +
    counts() +
    '</small>' +
    (isolate ? mainAction('unfocus', 'close', 'Sair do foco', 'exit') : '');
  $('#views')
    .querySelectorAll('button')
    .forEach((b) => b.setAttribute('aria-pressed', b.dataset.cmd === view));
  syncHistory();
  refreshMap();
  if (view === 'list') listView();
}
function setView(v) {
  closePanel();
  mode('select');
  view = v;
  space.hidden = view !== 'map';
  $('#list').hidden = view === 'map';
  if (view === 'map' && (space.clientWidth !== W || space.clientHeight !== H)) configure();
  refresh();
}
function reveal(o) {
  if (view !== 'map') return;
  const [x, y] = position(o);
  if (x < 60 || x > W - 60 || y < 90 || y > H - 100) centerOn(o);
  const node = nodes.find((n) => n.o.id === o.id);
  if (node && !reduce.matches)
    node.b.animate([{ opacity: 0.25 }, { opacity: 1 }], { duration: 490 });
}
function searchRows(text, kind) {
  const norm = (v) =>
    v
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  const items = active().filter(
    (o) =>
      (kind === 'all' || o.kind === kind) &&
      norm(
        [o.title, o.note, o.resources, o.strategy, ...o.tasks.map((t) => t.text)].join(' '),
      ).includes(norm(text.trim())),
  );
  return (
    items
      .map((o) =>
        row(
          o,
          btn('locate:' + o.id, 'fit', 'Localizar no universo') +
            btn('edit:' + o.id, 'edit', 'Editar') +
            btn('store:' + o.id, 'box', 'Arquivar'),
          project(o)
            ? phase(o) + ' · ' + countDone(o) + '/' + o.tasks.length + ' tarefas'
            : typeName(o) + ' · ' + plural(neighbors(o.id).length, 'conexão', 'conexões'),
        ),
      )
      .join('') || muted('Nenhum objeto encontrado.')
  );
}
function searchInput(text = '') {
  return (
    '<div class="search">' +
    icon('find') +
    '<input type="search" aria-label="Buscar no universo" placeholder="Buscar ideias, projetos ou tarefas" value="' +
    esc(text) +
    '"></div>'
  );
}
function listView() {
  $('#list').innerHTML =
    '<div class="listInner"><div class="sectiontitle"><h2>Meu universo</h2>' +
    btn('workspace', 'down', 'Opções do universo') +
    btn('archive', 'box', 'Arquivo', 'Arquivo') +
    '</div>' +
    muted(counts()) +
    searchInput(query) +
    '<div class="actions">' +
    [
      ['all', 'Tudo'],
      ['idea', 'Ideias'],
      ['project', 'Projetos'],
    ]
      .map(([v, t]) =>
        btn(
          'filter:' + v,
          '',
          t,
          t,
          filter === v ? 'tinted' : '',
          'aria-pressed="' + (filter === v) + '"',
        ),
      )
      .join('') +
    btn('suggest', 'sparkle', 'Descobertas') +
    '</div><div id="results">' +
    searchRows(query, filter) +
    '</div></div>';
  $('#list input').oninput = (e) => {
    query = e.target.value;
    $('#results').innerHTML = searchRows(query, filter);
  };
}
function search() {
  openPanel(
    'Buscar',
    searchInput() + '<div id="matches">' + searchRows('', 'all') + '</div>',
    '',
    'input',
  );
  panel.querySelector('input').oninput = (e) =>
    ($('#matches').innerHTML = searchRows(e.target.value, 'all'));
}
function help() {
  openPanel(
    'Como usar',
    `<p>Este universo contém exemplos fictícios. Tudo fica em memória. Recarregar a página descarta suas alterações.</p>
 <h4>Crie e combine</h4><p>Toque em Nova ideia. Arraste uma bolha sobre outra e revise a fusão. As duas originais continuam disponíveis. O Big Bang cria até três perguntas a partir de uma ideia.</p>
 <h4>Organize projetos</h4><p>Abra uma bolha para transformá-la em planeta. Toque nas camadas de um planeta para editar o plano, criar tarefas e consultar o histórico. Arraste as pranchas para mudar a ordem ou use Alt e as setas verticais.</p>
 <h4>Navegue</h4><p>Arraste o fundo. Aproxime com dois dedos, com a roda do mouse ou com os controles de zoom. A mira enquadra tudo. A Lista permite buscar e editar os mesmos dados.</p>
 <h4>Investigue</h4><p>Selecione a corrente e toque em dois objetos para ligar ou desligar. Mova a lente para ler detalhes. A estrela mostra sugestões baseadas em regras locais, sem consultar uma IA real.</p>
 <h4>Recupere</h4><p>Solte um objeto no buraco negro para arquivar. Toque no arquivo para restaurar. O relógio abre a linha do tempo. Use Ctrl ou ⌘ + Z para desfazer.</p>
 <h4>Teclado</h4><p>Tab seleciona os controles, Enter abre o objeto e as setas o movem. Esc fecha o painel ou volta à seleção. Use o menu Meu universo para exportar um resumo.</p>`,
  );
}
function workspaceMenu() {
  openPanel(
    'Meu universo',
    muted(
      'Sessão temporária com dados de exemplo. Ao recarregar, você volta ao início. O protótipo funciona sem enviar dados.',
    ) +
      '<div class="menu">' +
      mainAction('suggest', 'sparkle', 'Descobertas · IA simulada', '') +
      mainAction('archive', 'box', 'Arquivo', '') +
      mainAction('history', 'history', 'Histórico', '') +
      mainAction('gravity', 'orbit', 'Organizar por conexões', '') +
      mainAction('export', 'export', 'Exportar resumo em Markdown', '') +
      mainAction('blank', 'plus', 'Começar vazio', '') +
      mainAction('examples', 'reset', 'Reiniciar com exemplos', '') +
      mainAction('help', 'help', 'Como usar', '') +
      '</div>',
  );
}
function exportSummary() {
  const output = ['# Meu universo', counts()];
  for (const o of active()) {
    output.push('## ' + o.title + ' — ' + phase(o), o.note);
    if (project(o))
      output.push(
        '### Estratégia',
        o.strategy,
        '### Tarefas',
        o.tasks.map((t) => '- [' + (t.done ? 'x' : ' ') + '] ' + t.text).join('\n'),
        '### Recursos',
        o.resources,
      );
    const titles = (ids) =>
      ids
        .filter((n) => n && !n.archived)
        .map((v) => v.title)
        .join(', ');
    if (o.sources.length) output.push('Fontes ativas — ' + titles(o.sources.map(item)));
    if (neighbors(o.id).length) output.push('Conexões ativas — ' + titles(neighbors(o.id)));
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(
    new Blob([output.join('\n\n')], { type: 'text/markdown;charset=utf-8' }),
  );
  link.download = 'Meu universo.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}
function act(cmd) {
  const [op, id, other] = cmd.split(':'),
    o = item(id),
    a = item(selected),
    p = item(other);
  switch (op) {
    case 'map':
    case 'list':
      setView(op);
      break;
    case 'select':
    case 'pan':
    case 'link':
    case 'lens':
      mode(op);
      break;
    case 'workspace':
      workspaceMenu();
      break;
    case 'gravity':
      organize();
      break;
    case 'help':
      help();
      break;
    case 'export':
      exportSummary();
      break;
    case 'close':
      closePanel();
      break;
    case 'new':
      edit();
      break;
    case 'edit':
      edit(o);
      break;
    case 'search':
      search();
      break;
    case 'archive':
      archived();
      break;
    case 'history':
      timeline();
      break;
    case 'time':
      travel(+id);
      break;
    case 'undo':
      travel(cursor - 1);
      break;
    case 'redo':
      travel(cursor + 1);
      break;
    case 'fit':
      fit();
      break;
    case 'in':
      zoom(scale * 1.22);
      break;
    case 'out':
      zoom(scale / 1.22);
      break;
    case 'actual':
      zoom(1);
      break;
    case 'filter':
      filter = id;
      listView();
      break;
    case 'item':
      detail(o);
      break;
    case 'inspect':
      if (item(focusLens)) detail(item(focusLens));
      break;
    case 'store':
      archive(o);
      break;
    case 'restore':
      o.archived = false;
      isolate = 0;
      filter = 'all';
      query = '';
      closePanel();
      save('Restaurou ' + o.title, o.id);
      reveal(o);
      notify('Objeto restaurado');
      break;
    case 'layer':
      layer = +id;
      detail(a, true);
      break;
    case 'tick':
    case 'changeTask':
    case 'rise':
    case 'removeTask':
      taskAction(op, +id);
      break;
    case 'convert':
      o.kind = 'project';
      save('Transformou ' + o.title + ' em projeto', o.id);
      detail(o);
      break;
    case 'merge':
    case 'connect':
      picker(o, op === 'merge');
      break;
    case 'mix':
      mergePanel(a, o);
      break;
    case 'join':
    case 'unlink':
      toggleLink(a, o);
      detail(a);
      break;
    case 'focus':
    case 'locate':
      isolate = op === 'focus' ? o.id : 0;
      setView('map');
      if (isolate) fit();
      else centerOn(o);
      break;
    case 'unfocus':
      isolate = 0;
      refresh();
      fit();
      break;
    case 'bang':
      expandIdea(o);
      break;
    case 'suggest':
      suggest();
      break;
    case 'accept':
      toggleLink(o, p);
      suggest();
      break;
    case 'ignore':
      db.ignored.push(pair(o, p));
      save('Descartou sugestão', o.id, p.id);
      suggest();
      break;
    case 'revisit':
      db.ignored = [];
      save('Reabriu sugestões');
      suggest();
      break;
    case 'blank':
    case 'examples':
      openPanel(
        op === 'blank' ? 'Começar vazio?' : 'Reiniciar com exemplos?',
        muted(
          'O universo atual será substituído. Você pode desfazer pelo histórico desta sessão.',
        ) +
          mainAction('replace:' + op, 'reset', op === 'blank' ? 'Começar vazio' : 'Reiniciar') +
          mainAction('close', '', 'Cancelar', 'plain'),
        'workspace',
      );
      break;
    case 'replace':
      const epoch = db.epoch + 1;
      db = id === 'blank' ? blank() : example();
      db.epoch = epoch;
      filter = 'all';
      query = '';
      isolate = 0;
      snapshot(id === 'blank' ? 'Universo vazio' : 'Reiniciou com exemplos');
      setView('map');
      fit();
      break;
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-cmd]');
  if (!b || b.disabled) return;
  $('#snack')?.classList.remove('show');
  act(b.dataset.cmd);
});
document.addEventListener('keydown', (e) => {
  if (panel.open || e.target.matches('input,textarea,select')) return;
  if (e.key === 'Escape') {
    mode('select');
    if (isolate) act('unfocus');
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    act(e.shiftKey ? 'redo' : 'undo');
  }
});
setup();
configure();
mode('select');
refresh();
new ResizeObserver(() => {
  if (space.clientWidth && (space.clientWidth !== W || space.clientHeight !== H)) configure();
}).observe(space);
let last = performance.now();
function tick(now) {
  if (now - last > 1000 / (capture || fall ? 90 : 32)) {
    const dt = Math.min(0.047, (now - last) / 1000);
    last = now;
    if (!panel.open || fall) render(dt);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
