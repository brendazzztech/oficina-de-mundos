/** @typedef {{id: number, text: string, done: boolean}} Tarefa */
/** @typedef {{id: number, title: string, body: string}} TextoProjeto */
/** @typedef {{x: number, y: number}} PosicaoNoMapa */
/** @typedef {{scope: number, position: PosicaoNoMapa}} PosicaoDeAstro */
/** @typedef {{id: number, title: string, note: string, kind: 'idea'|'project', color: number, tasks: Tarefa[], textos?: TextoProjeto[], archived: boolean, sources: number[], editadoEm?: number, mapPositions?: PosicaoDeAstro[]}} Astro */
/** @typedef {{id: number, name: string, color: number, members: number[], position?: PosicaoNoMapa}} Galaxia */
/** @typedef {{version: 1|2, nextId: number, items: Astro[], galaxies: Galaxia[], links: {from: number, to: number}[], resumeId: number|null}} Universo */

const arquivoLimite = 8 * 1024 * 1024;
const limiteTextoProjeto = 32000;
const novoUniverso = () => ({ version: 1, nextId: 1, items: [], galaxies: [], links: [], resumeId: null });
const ativos = (data) => data.items.filter((astro) => !astro.archived);
const grupo = (data, id) => data.galaxies.find((g) => g.id === id);
const objeto = (data, id) => data.items.find((o) => o.id === id);
const avulsos = (data) => {
  const grouped = new Set(data.galaxies.flatMap((g) => g.members));
  return ativos(data).filter((o) => !grouped.has(o.id));
};
const primeiraPendente = (obj) => obj?.tasks.find((t) => !t.done);

// Só o instante da última edição é persistido. O tamanho pode diminuir ao
// remover texto e não depende do número de vezes que o usuário salvou.
function escalaConteudo(astro) {
  let peso = astro.note.trim().length;
  for (const tarefa of astro.tasks) peso += 32 + tarefa.text.trim().length;
  for (const texto of astro.textos ?? []) peso += 90 + texto.title.length + texto.body.trim().length;
  return .69 + .51 * peso / (peso + 320);
}

// De 0 a 1. A galáxia amadurece com novos astros e com tarefas concluídas.
function maturidadeGalaxia(astros) {
  const tarefas = astros.flatMap(o => o.tasks);
  const feitas = tarefas.length ? tarefas.filter(t => t.done).length / tarefas.length : 0;
  return astros.length ? .15 + .55 * astros.length / (astros.length + 4) + .30 * feitas : 0;
}

// O que o mundo 3D precisa saber de um astro. Os pais só existem nas fusões.
function retratar(data, astro, nivel = 0) {
  const pais = astro.sources.length === 2 && nivel < 3 ? astro.sources.map(id => objeto(data, id)).filter(Boolean) : [];
  return {
    id: astro.id, tipo: astro.kind, cor: astro.color, tarefas: astro.tasks, editadoEm: astro.editadoEm,
    pais: pais.length === 2 ? pais.map(pai => retratar(data, pai, nivel + 1)) : undefined,
  };
}

// Relações ativas dos dois lados, sem repetir e sem os próprios pais.
function herancaDaFusao(data, a, b) {
  const pais = new Set([a.id, b.id]);
  const vizinhos = new Set(data.links.flatMap(({ from, to }) =>
    pais.has(from) ? [to] : pais.has(to) ? [from] : []).filter(id => !pais.has(id) && !objeto(data, id).archived));
  return { tarefas: [...a.tasks, ...b.tasks], vizinhos: [...vizinhos] };
}

// Os pais nunca mudam. A nova ideia recebe cópias e guarda as duas origens.
function fundirAstros(data, a, b, { titulo, nota = '', tarefas = true, conexoes = true }) {
  const heranca = herancaDaFusao(data, a, b);
  const nova = capturar(data, titulo);
  nova.note = nota;
  nova.color = a.color;
  nova.sources = [a.id, b.id];
  if (a.kind === 'project' || b.kind === 'project') nova.kind = 'project';
  if (tarefas) nova.tasks = heranca.tarefas.map(t => ({ id: data.nextId++, text: t.text, done: t.done }));
  if (conexoes) for (const id of heranca.vizinhos) data.links.push({ from: nova.id, to: id });
  return nova;
}

// Recusa quando outra fusão já depende da nova ideia.
function desfazerFusao(data, nova) {
  if (!data.items.includes(nova) || data.items.some(o => o.sources.includes(nova.id))) return false;
  data.items = data.items.filter(o => o !== nova);
  data.links = data.links.filter(l => l.from !== nova.id && l.to !== nova.id);
  for (const g of data.galaxies) g.members = g.members.filter(id => id !== nova.id);
  return true;
}

// Galáxias ligadas a esta por conexões, fusões ou ideias em comum.
function atalhosDaGalaxia(data, galaxia) {
  const vivos = new Set(ativos(data).map(o => o.id));
  const daqui = new Set(galaxia.members.filter(id => vivos.has(id)));
  const pares = [...data.links.map(l => [l.from, l.to]),
    ...ativos(data).flatMap(o => o.sources.map(id => [o.id, id]))];
  return data.galaxies.filter(g => g !== galaxia).map(g => {
    const la = new Set(g.members.filter(id => vivos.has(id)));
    let pontes = [...daqui].filter(id => la.has(id)).length;
    for (const [a, b] of pares) {
      if (!vivos.has(a) || !vivos.has(b) || (la.has(a) && daqui.has(a)) || (la.has(b) && daqui.has(b))) continue;
      if ((daqui.has(a) && la.has(b)) || (daqui.has(b) && la.has(a))) pontes++;
    }
    return { galaxia: g, pontes };
  }).filter(a => a.pontes).sort((a, b) => b.pontes - a.pontes);
}

function brilhoRecente(astro, agora = Date.now()) {
  if (!astro.editadoEm) return 0;
  const dias = Math.max(0, agora - astro.editadoEm) / 86400000;
  return Math.max(0, 1 - dias / 7) ** 2;
}

function posicionarAstro(astro, scope, position) {
  const positions = astro.mapPositions || [];
  astro.mapPositions = [...positions.filter((entry) => entry.scope !== scope), { scope, position }];
}

function capturar(data, title) {
  const id = data.nextId++;
  const astro = { id, title, editadoEm: Date.now(), note: '', kind: 'idea', color: id % 6, tasks: [], archived: false, sources: [] };
  data.items.push(astro);
  return astro;
}

function universoExemplo() {
  const seed = example();
  let next = seed.seq;
  const items = seed.items.map(({ id, title, note, kind, color, tasks }) => ({
    id, title, note, kind, color,
    tasks: tasks.map(({ text, done }) => ({ id: next++, text, done })),
    archived: false, sources: [],
  }));
  const galaxies = [
    { id: next++, name: 'Viagens', color: 0, members: [1, 4, 5, 7] },
    { id: next++, name: 'Natureza', color: 1, members: [2, 4, 9] },
    { id: next++, name: 'Criação', color: 2, members: [3, 5, 6] },
  ];
  return { version: 1, nextId: next, items, galaxies, links: seed.links.map(([from, to]) => ({ from, to })), resumeId: null };
}

function lerUniverso(raw) {
  const value = JSON.parse(raw);
  const require = (condition, message) => { if (!condition) throw new Error(message); };
  const isId = (id) => Number.isSafeInteger(id) && id > 0 && id < Number.MAX_SAFE_INTEGER;
  const isText = (text, max) => typeof text === 'string' && text.length <= max;
  const isColor = (color) => Number.isInteger(color) && color >= 0 && color < 6;
  const isCoordinate = (n) => Number.isFinite(n) && n >= 0 && n <= 1;
  const readPosition = (position, message) => {
    require(isCoordinate(position?.x) && isCoordinate(position?.y), message);
    return { x: position.x, y: position.y };
  };
  const allIds = new Set();
  const register = (id) => {
    require(isId(id) && !allIds.has(id), 'O arquivo tem IDs inválidos ou duplicados.');
    allIds.add(id);
    return id;
  };
  const references = (ids, idsAllowed) => Array.isArray(ids) && new Set(ids).size === ids.length &&
    ids.every((id) => idsAllowed.has(id));

  require(value?.version === 1 || value?.version === 2, 'Versão de arquivo incompatível.');
  require(Array.isArray(value.items) && Array.isArray(value.galaxies) && Array.isArray(value.links),
    'Faltam listas de objetos, galáxias ou relações.');
  const items = value.items.map((o) => {
    require(o && isText(o.title, 72) && o.title.trim() && isText(o.note, 4000) && isColor(o.color) &&
      ['idea', 'project'].includes(o.kind) && Array.isArray(o.tasks) && Array.isArray(o.sources) &&
      typeof o.archived === 'boolean' && (o.kind === 'project' || !o.tasks.length), 'Há um objeto inválido no universo.');
    const id = register(o.id);
    const tasks = o.tasks.map((t) => {
      require(t && isText(t.text, 180) && t.text.trim() && typeof t.done === 'boolean', 'Há uma tarefa inválida.');
      return { id: register(t.id), text: t.text, done: t.done };
    });
    const astro = { id, title: o.title, note: o.note, kind: o.kind, color: o.color, tasks, archived: o.archived, sources: o.sources };
    if (o.editadoEm !== undefined) {
      require(Number.isSafeInteger(o.editadoEm) && o.editadoEm >= 0 && o.editadoEm <= 8640000000000000,
        'A data de edição de um astro é inválida.');
      astro.editadoEm = o.editadoEm;
    }
    if (o.textos !== undefined) {
      require(value.version === 2 && o.kind === 'project' && Array.isArray(o.textos), 'Há textos em um objeto ou formato incompatível.');
      astro.textos = o.textos.map((texto) => {
        require(texto && isText(texto.title, 72) && texto.title.trim() &&
          isText(texto.body, limiteTextoProjeto) && texto.body.trim(), 'Há um texto de projeto inválido.');
        return { id: register(texto.id), title: texto.title, body: texto.body };
      });
    }
    if (o.mapPositions != null) {
      require(Array.isArray(o.mapPositions), 'Um astro tem posições inválidas no mapa.');
      astro.mapPositions = o.mapPositions.map((entry) => ({
        scope: entry?.scope,
        position: readPosition(entry?.position, 'Um astro tem posição inválida no mapa.'),
      }));
    }
    return astro;
  });
  const known = new Map(items.map((o) => [o.id, o]));
  for (const o of items) {
    require(references(o.sources, known) && !o.sources.includes(o.id), 'Uma origem aponta para um objeto inválido.');
  }
  const placed = new Set();
  const galaxies = value.galaxies.map((g) => {
    require(g && isText(g.name, 72) && g.name.trim() && isColor(g.color) && references(g.members, known),
      'Uma galáxia tem dados inválidos ou membros ausentes.');
    for (const id of g.members) {
      if (known.get(id).kind !== 'project') continue;
      require(!placed.has(id), 'Um projeto pertence a mais de uma galáxia.');
      placed.add(id);
    }
    const galaxy = { id: register(g.id), name: g.name, color: g.color, members: g.members };
    if (g.position != null) {
      galaxy.position = readPosition(g.position, 'Uma galáxia tem posição inválida no mapa.');
    }
    return galaxy;
  });
  const scopes = new Set([0, ...galaxies.map((g) => g.id)]);
  for (const o of items) {
    if (o.mapPositions) require(references(o.mapPositions.map((entry) => entry.scope), scopes),
      'Um astro tem posições duplicadas ou em um mapa inexistente.');
  }
  const pairs = new Set();
  const links = value.links.map((link) => {
    require(link && link.from !== link.to && known.has(link.from) && known.has(link.to), 'Existe uma relação sem destino válido.');
    const key = [link.from, link.to].sort((a, b) => a - b).join(':');
    require(!pairs.has(key), 'Existe uma relação duplicada.');
    pairs.add(key);
    return { from: link.from, to: link.to };
  });
  require(isId(value.nextId) && [...allIds].every((id) => id < value.nextId), 'O próximo ID do universo é inválido.');
  const resume = known.get(value.resumeId);
  return { version: value.version, nextId: value.nextId, items, galaxies, links,
    resumeId: resume?.kind === 'project' && !resume.archived ? resume.id : null };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { arquivoLimite, lerUniverso, novoUniverso, capturar, escalaConteudo, maturidadeGalaxia, brilhoRecente, retratar, atalhosDaGalaxia,
    herancaDaFusao, fundirAstros, desfazerFusao };
}
