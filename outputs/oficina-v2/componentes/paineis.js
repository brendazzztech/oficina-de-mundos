const panel = $('dialog');
let onSubmit = null,
  selected = 0,
  layer = 2;
const mainAction = (cmd, sym, label, cls = 'primary') => btn(cmd, sym, label, label, cls);
const submit = (text) => '<button class="primary" type="submit">' + text + '</button>';
const field = (label, name, value = '', ph = '', max = 72) =>
  `<label>${label}<input required name="${name}" value="${esc(value)}" maxlength="${max}" placeholder="${esc(ph)}"></label>`;
const area = (label, name, value = '', ph = '') =>
  `<label>${label}<textarea name="${name}" rows="4" maxlength="4000" placeholder="${esc(ph)}">${esc(value)}</textarea></label>`;
const sim = '<div class="sim">' + icon('sparkle') + ' IA simulada · regras locais</div>';
const muted = (text) => '<p class="muted">' + esc(text) + '</p>';
function openPanel(title, body, back = '', focus = '', stay = false) {
  const scroll = stay ? panel.scrollTop : 0;
  onSubmit = null;
  document.body.append($('#snack'));
  panel.innerHTML =
    '<div class="paneltop">' +
    (back ? btn(back, 'back', 'Voltar') : '') +
    '<h2 id="title">' +
    esc(title) +
    '</h2>' +
    btn('close', 'close', 'Fechar') +
    '</div><div class="inside">' +
    body +
    '</div>';
  if (!panel.open) panel.showModal();
  panel.scrollTop = scroll;
  (focus ? panel.querySelector(focus) : panel.querySelector('.paneltop button'))?.focus({
    preventScroll: true,
  });
}
panel.onclose = () => {
  document.body.append($('#snack'));
};
function closePanel() {
  if (panel.open) panel.close();
  onSubmit = null;
}
panel.addEventListener('click', (e) => {
  if (e.target === panel && e.clientX < panel.getBoundingClientRect().left) closePanel();
});
panel.addEventListener('submit', (e) => {
  e.preventDefault();
  for (const input of e.target.querySelectorAll('[required]'))
    if (!input.value.trim()) {
      input.setCustomValidity('Digite um texto.');
      input.reportValidity();
      input.oninput = () => input.setCustomValidity('');
      return;
    }
  const values = Object.fromEntries(new FormData(e.target));
  for (const key in values) values[key] = values[key].trim();
  onSubmit?.(values);
});
function edit(o = null, parents = null) {
  const [title, note] = parents ? combineText(...parents) : [o?.title || '', o?.note || ''];
  const color = o?.color ?? (parents ? (parents[0].color + parents[1].color + 1) % 6 : db.seq % 6);
  const colors = palette
    .map(
      (v, i) =>
        `<label style="--tone:${v}"><input type="radio" name="color" aria-label="${['Violeta', 'Verde', 'Laranja', 'Rosa', 'Azul', 'Dourado'][i]}" value="${i}" ${color === i ? 'checked' : ''}><i></i></label>`,
    )
    .join('');
  const status = project(o || {})
    ? `<label>Estado<select name="status">${[
        ['auto', 'Automático pelas tarefas'],
        ['pause', 'Em pausa'],
        ['block', 'Bloqueado'],
      ]
        .map(
          ([k, v]) =>
            '<option value="' +
            k +
            '" ' +
            (o.status === k ? 'selected' : '') +
            '>' +
            v +
            '</option>',
        )
        .join('')}</select></label>`
    : '';
  const intro = parents
    ? sim +
      '<div class="ingredients">' +
      parents.map((p) => '<div>' + thumb(p) + esc(p.title) + '</div>').join(icon('plus')) +
      '</div>' +
      muted(
        'As duas ideias continuam no mapa e ficam registradas como fontes. Você pode editar esta proposta antes de criar a terceira bolha.',
      )
    : '';
  openPanel(
    parents ? 'Fundir ideias' : o ? 'Editar ' + typeName(o).toLowerCase() : 'Nova ideia',
    intro +
      '<form>' +
      field('Nome', 'title', title, 'O que você quer explorar?') +
      area(
        o && project(o) ? 'Objetivo' : 'Descrição',
        'note',
        note,
        'Escreva uma nota, uma pergunta ou um link…',
      ) +
      status +
      '<fieldset><legend>Cor</legend><div class="colors">' +
      colors +
      '</div></fieldset>' +
      submit(parents ? 'Confirmar fusão' : o ? 'Salvar alterações' : 'Criar ideia') +
      '</form>',
    o ? 'item:' + o.id : '',
    parents ? '' : 'input[name=title]',
  );
  onSubmit = (data) => {
    const params = { title: data.title, note: data.note, color: +data.color };
    if (o) {
      Object.assign(o, params);
      if (data.status) o.status = data.status;
      save('Editou ' + o.title, o.id);
      detail(o);
      return;
    }
    let p = placement();
    if (parents) {
      const [[a, b], [c, d]] = parents.map(position);
      p = placement((a + c) / 2, (b + d) / 2);
    }
    const n = insert(db, params.title, params.note, params.color, ...p);
    if (parents) {
      n.sources = parents.map((a) => a.id);
      for (const a of parents) db.links.push([a.id, n.id]);
    }
    isolate = 0;
    mode('select');
    closePanel();
    save((parents ? 'Fundiu ideias em ' : 'Criou ') + n.title, n.id, ...n.sources);
    if (view === 'list') {
      filter = 'all';
      query = '';
      listView();
    }
    reveal(n);
    notify(
      parents ? 'Fusão criada · originais preservados' : 'Ideia criada',
      'item:' + n.id,
      'Abrir',
    );
  };
}
function mergePanel(a, b) {
  edit(null, [a, b]);
}
function row(o, tail = '', sub = '') {
  return (
    '<div class="row">' +
    btn('item:' + o.id, '', o.title, '', 'summary').replace(
      '</button>',
      thumb(o) +
        '<span>' +
        esc(o.title) +
        '<small>' +
        esc(sub || (o.archived ? 'Arquivado' : phase(o))) +
        '</small></span></button>',
    ) +
    tail +
    '</div>'
  );
}
const layers = ['Objetivo', 'Estratégia', 'Tarefas', 'Recursos', 'Histórico'];
function stack(o) {
  return (
    '<div class="stack">' +
    (o.order || [0, 1, 2, 3, 4])
      .map(
        (i) =>
          `<button type="button" data-cmd="layer:${i}" aria-pressed="${i === layer}" style="--shade:${['#c5a6ff', '#fa96d0', '#75ddff', '#63e8bd', '#ffb775'][i]}"><i title="Arraste para reordenar"></i><em></em><span>${layers[i]}${i === 2 ? ' · ' + countDone(o) + '/' + o.tasks.length : ''}</span></button>`,
      )
      .join('') +
    '</div>'
  );
}
function taskRows(o) {
  return (
    o.tasks
      .map(
        (t, i) => `<div class="task ${t.done ? 'done' : ''}">
 ${btn('tick:' + i, t.done ? 'check' : '', t.done ? 'Reabrir tarefa' : 'Concluir tarefa', '', 'checkbox', 'aria-pressed="' + t.done + '"')}
 ${btn('changeTask:' + i, '', 'Editar ' + t.text, t.text, 'tasktext')}
 ${i > 0 ? btn('rise:' + i, 'up', 'Mover tarefa para cima') : ''}
 ${btn('removeTask:' + i, 'trash', 'Excluir tarefa')}</div>`,
      )
      .join('') +
    '<form class="inline"><input name="task" required maxlength="180" aria-label="Nova tarefa" placeholder="Nova tarefa…"><button type="submit" class="primary" aria-label="Adicionar tarefa">' +
    icon('plus') +
    '</button></form>'
  );
}
function content(o) {
  if (layer === 2) return taskRows(o);
  if (layer === 4)
    return (
      records
        .slice(0, cursor + 1)
        .filter((r) => r.state.epoch === db.epoch && r.ids.includes(o.id))
        .reverse()
        .map((r) => '<p>' + esc(r.time) + ' · ' + esc(r.label) + '</p>')
        .join('') || muted('Projeto de exemplo. As próximas alterações aparecem aqui.')
    );
  const key = ['note', 'strategy', '', 'resources'][layer];
  return (
    '<form>' +
    area(layers[layer], 'text', o[key], 'Registre aqui…') +
    submit('Salvar ' + layers[layer].toLowerCase()) +
    '</form>'
  );
}
function detail(o, keep = false) {
  if (!o) return;
  if (!keep) layer = 2;
  selected = o.id;
  const top =
    '<div class="profile">' +
    thumb(o) +
    '<div><h3>' +
    esc(o.title) +
    '</h3><small>' +
    esc(typeName(o)) +
    (project(o) ? ' · ' + phase(o) + ' · ' + percent(o) + '%' : '') +
    '</small></div>' +
    (!o.archived ? btn('edit:' + o.id, 'edit', 'Editar') : '') +
    '</div>';
  if (o.archived) {
    openPanel(
      'No arquivo',
      top +
        '<p>' +
        esc(o.note) +
        '</p>' +
        muted('Os dados e vínculos deste objeto foram preservados.') +
        mainAction('restore:' + o.id, 'undo', 'Restaurar no universo'),
      'archive',
    );
    return;
  }
  const projectUI = project(o)
    ? stack(o) + '<div class="layer" id="layer">' + content(o) + '</div>'
    : '<p class="note">' +
      esc(o.note || 'Ainda sem descrição.') +
      '</p>' +
      mainAction('convert:' + o.id, 'orbit', 'Transformar em projeto') +
      '<div class="actions">' +
      mainAction('merge:' + o.id, 'jelly', 'Fundir ideias', '') +
      mainAction('bang:' + o.id, 'sparkle', 'Big Bang', '') +
      '</div>';
  const origins = o.sources.map(item).filter(Boolean);
  const links = neighbors(o.id).filter((v) => !v.archived);
  openPanel(
    project(o) ? 'Camadas do projeto' : 'Detalhes da ideia',
    top +
      projectUI +
      (origins.length
        ? '<h4>Fontes originais</h4>' + origins.map((p) => row(p, icon('right'))).join('')
        : '') +
      '<div class="sectiontitle"><h4>Conexões · ' +
      links.length +
      '</h4>' +
      mainAction('connect:' + o.id, 'plus', 'Conectar', 'plain') +
      '</div>' +
      (links
        .map((p) => row(p, btn('unlink:' + p.id, 'close', 'Remover conexão com ' + p.title)))
        .join('') || muted('Conecte esta peça a outra ideia ou projeto.')) +
      '<div class="actions border">' +
      mainAction('focus:' + o.id, 'eye', 'Isolar no mapa', '') +
      mainAction('store:' + o.id, 'box', 'Arquivar', '') +
      '</div>',
    '',
    '',
    keep,
  );
  onSubmit = ({ text, task }) => {
    if (layer === 2) {
      o.tasks.push({ text: task, done: false });
      save('Adicionou tarefa em ' + o.title, o.id);
    } else {
      o[['note', 'strategy', '', 'resources'][layer]] = text;
      save('Atualizou ' + layers[layer].toLowerCase() + ' de ' + o.title, o.id);
    }
    detail(o, true);
    if (layer === 2) panel.querySelector('input[name=task]').focus();
    else notify('Camada salva');
  };
}
function taskAction(action, i) {
  const o = item(selected),
    t = o.tasks[i];
  if (!t) return;
  function done(label) {
    save(label + ' · ' + o.title, o.id);
    detail(o, true);
  }
  if (action === 'changeTask') {
    openPanel(
      'Editar tarefa',
      '<form>' + field('Tarefa', 'text', t.text, '', 180) + submit('Salvar tarefa') + '</form>',
      'item:' + o.id,
      'input',
    );
    onSubmit = ({ text }) => {
      t.text = text;
      done('Editou tarefa');
    };
    return;
  }
  if (action === 'tick') {
    t.done = !t.done;
    done((t.done ? 'Concluiu ' : 'Reabriu ') + t.text);
  }
  if (action === 'rise' && i > 0) {
    o.tasks.splice(i - 1, 0, ...o.tasks.splice(i, 1));
    done('Reordenou tarefas');
  }
  if (action === 'removeTask') {
    o.tasks.splice(i, 1);
    done('Removeu ' + t.text);
  }
}
function picker(o, merge) {
  selected = o.id;
  const targets = active().filter((p) => p !== o && (merge ? !project(p) : !linked(o.id, p.id)));
  openPanel(
    merge ? 'Fundir com…' : 'Conectar a…',
    muted(o.title) +
      (targets
        .map((p) =>
          row(
            p,
            btn(
              (merge ? 'mix:' : 'join:') + p.id,
              merge ? 'jelly' : 'link',
              merge ? 'Fundir com ' + p.title : 'Ligar a ' + p.title,
            ),
          ),
        )
        .join('') || muted('Crie outra ideia para continuar.')),
    'item:' + o.id,
  );
  panel
    .querySelectorAll('.summary')
    .forEach((b) => (b.dataset.cmd = b.nextElementSibling.dataset.cmd));
}
function toggleLink(a, b) {
  if (!a || !b || a === b) return;
  const exists = linked(a.id, b.id);
  if (exists) db.links = db.links.filter((e) => !e.includes(a.id) || !e.includes(b.id));
  else db.links.push([a.id, b.id]);
  save((exists ? 'Desconectou ' : 'Conectou ') + a.title + ' e ' + b.title, a.id, b.id);
  notify(exists ? 'Conexão removida' : 'Conexão criada', 'undo', 'Desfazer');
}
function archive(o) {
  closePanel();
  mode('select');
  o.archived = true;
  if (isolate === o.id) isolate = 0;
  save('Arquivou ' + o.title, o.id);
  notify('Enviado ao arquivo', 'undo', 'Desfazer');
}
function archived() {
  const all = db.items.filter((o) => o.archived);
  openPanel(
    'Arquivo · ' + all.length,
    muted('Arraste objetos para o buraco negro. Restaure quando quiser durante esta sessão.') +
      (all
        .map((o) => row(o, btn('restore:' + o.id, 'undo', 'Restaurar ' + o.title, 'Restaurar')))
        .join('') || '<p>O arquivo está vazio.</p>'),
  );
}
function timeline() {
  openPanel(
    'Histórico',
    muted(
      'Escolha um momento para voltar a ele. Uma nova alteração substitui as versões posteriores. As últimas 120 versões ficam em memória.',
    ) +
      '<div class="actions">' +
      mainAction('undo', 'undo', 'Desfazer', '') +
      mainAction('redo', 'redo', 'Refazer', '') +
      '</div>' +
      records
        .map(
          (r, i) =>
            '<button class="record ' +
            (i === cursor ? 'current' : '') +
            '" data-cmd="time:' +
            i +
            '"><small>' +
            r.time +
            '</small><span>' +
            esc(r.label) +
            '</span>' +
            (i === cursor ? icon('check') : '') +
            '</button>',
        )
        .reverse()
        .join(''),
  );
  panel.querySelector('[data-cmd=undo]').disabled = !cursor;
  panel.querySelector('[data-cmd=redo]').disabled = cursor >= records.length - 1;
}
function suggest() {
  const suggestions = discoveries();
  openPanel(
    'Descobertas',
    sim +
      muted(
        'As sugestões comparam palavras e conexões em comum. Abra as fontes para conferir antes de decidir.',
      ) +
      (suggestions
        .slice(0, 8)
        .map(({ a, b, terms, bridges }) => {
          const why = terms.length
            ? 'Termos em comum — ' + terms.slice(0, 4).join(', ')
            : 'Ambos se conectam a ' + bridges.map((o) => o.title).join(' e ') + '.';
          return (
            '<article>' +
            row(a, icon('right')) +
            row(b, icon('right')) +
            '<p>' +
            esc(why) +
            '</p><div class="actions">' +
            mainAction('accept:' + a.id + ':' + b.id, 'link', 'Conectar') +
            mainAction('ignore:' + a.id + ':' + b.id, 'close', 'Descartar', '') +
            '</div></article>'
          );
        })
        .join('') || '<p>Nenhuma nova relação encontrada nesta sessão.</p>') +
      (db.ignored.length ? mainAction('revisit', 'history', 'Rever descartadas', '') : ''),
  );
}
function expandIdea(o) {
  const options = [
    ['Pesquisa', 'Com quem conversar para entender o problema?'],
    ['Experimento', 'Como testar a ideia usando apenas um dia?'],
    ['Parcerias', 'Quem já trabalha com esse assunto e poderia colaborar?'],
  ];
  openPanel(
    'Big Bang',
    sim +
      muted(
        'Escolha as perguntas que deseja transformar em ideias conectadas a “' + o.title + '”.',
      ) +
      '<form>' +
      options
        .map(
          ([k, v], i) =>
            '<label class="option"><input type="checkbox" name="o' +
            i +
            '" checked><span><b>' +
            k +
            '</b>' +
            v +
            '</span></label>',
        )
        .join('') +
      submit('Criar ramificações') +
      '</form>',
    'item:' + o.id,
  );
  onSubmit = (data) => {
    if (!Object.keys(data).length) {
      notify('Escolha pelo menos uma opção.');
      return;
    }
    const created = [];
    options.forEach(([k, v], i) => {
      if (!data['o' + i]) return;
      const [x, y] = position(o),
        a = (TAU * i) / 3;
      const n = insert(
        db,
        (k + ' · ' + o.title).slice(0, 72),
        v + '\n\n' + o.title,
        (o.color + i + 1) % 6,
        ...placement(x + 170 * cos(a), y + 170 * sin(a)),
        { sources: [o.id] },
      );
      db.links.push([o.id, n.id]);
      created.push(n.id);
    });
    isolate = 0;
    closePanel();
    save('Expandiu ' + o.title, o.id, ...created);
    setView('map');
    fit();
    notify('Novas ideias conectadas', 'undo', 'Desfazer');
  };
}

// A ordem das camadas é local a cada projeto. Arrastar uma prancha
// não interfere na rolagem do painel nem descarta o rascunho em edição.
let layerDrag = null;
function moveLayer(b, step) {
  const o = item(selected),
    order = [...(o.order || [0, 1, 2, 3, 4])],
    id = +b.dataset.cmd.split(':')[1];
  const from = order.indexOf(id),
    to = clamp(from + step, 0, 4);
  if (to === from) return;
  order.splice(to, 0, ...order.splice(from, 1));
  o.order = order;
  save('Reordenou camadas de ' + o.title, o.id);
  const before = panel.scrollTop;
  panel.querySelector('.stack').outerHTML = stack(o);
  panel.querySelector('[data-cmd="layer:' + id + '"]').focus({ preventScroll: true });
  panel.scrollTop = before;
}
panel.addEventListener('keydown', (e) => {
  const b = e.target.closest('.stack button');
  if (!b || !e.altKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return;
  e.preventDefault();
  moveLayer(b, e.key === 'ArrowUp' ? -1 : 1);
});
panel.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('.stack button');
  if (!b || e.button !== 0) return;
  b.setPointerCapture(e.pointerId);
  layerDrag = { b, y: e.clientY, id: e.pointerId, offset: 0 };
});
panel.addEventListener('pointermove', (e) => {
  if (layerDrag?.id !== e.pointerId) return;
  const g = layerDrag;
  g.offset = e.clientY - g.y;
  if (abs(g.offset) > 5) {
    g.b.style.transform = 'translateY(' + g.offset + 'px)';
    g.b.classList.add('lift');
  }
});
for (const event of ['pointerup', 'pointercancel'])
  panel.addEventListener(event, (e) => {
    if (layerDrag?.id !== e.pointerId) return;
    const { b, offset } = layerDrag;
    layerDrag = null;
    b.style.transform = '';
    b.classList.remove('lift');
    if (event === 'pointerup' && abs(offset) > 7) {
      consumedTouch = true;
      moveLayer(b, Math.round(offset / b.offsetHeight));
    }
  });
