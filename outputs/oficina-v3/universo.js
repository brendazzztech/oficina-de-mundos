/** @typedef {{id: number, text: string, done: boolean}} Tarefa */
/** @typedef {{id: number, title: string, body: string}} TextoProjeto */
/** @typedef {{x: number, y: number}} PosicaoNoMapa */
/** @typedef {{scope: number, position: PosicaoNoMapa}} PosicaoDeAstro */
/** @typedef {{id: number, title: string, note: string, kind: 'idea'|'project', color: number, tasks: Tarefa[], textos?: TextoProjeto[], archived: boolean, sources: number[], mapPositions?: PosicaoDeAstro[]}} Astro */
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

function posicionarAstro(astro, scope, position) {
  const positions = astro.mapPositions || [];
  astro.mapPositions = [...positions.filter((entry) => entry.scope !== scope), { scope, position }];
}

function capturar(data, title) {
  const id = data.nextId++;
  const astro = { id, title, note: '', kind: 'idea', color: id % 6, tasks: [], archived: false, sources: [] };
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
  module.exports = { arquivoLimite, lerUniverso, novoUniverso, capturar };
}
