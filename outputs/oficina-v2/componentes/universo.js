// Estado da sessão. Cada transação produz uma versão recuperável do universo.
const palette = ['#c59aff', '#5be7d5', '#ffae6d', '#ff80c3', '#78ceff', '#ffd570'];
const hues = [258, 169, 24, 321, 196, 43];
const blank = () => ({ items: [], links: [], ignored: [], seq: 1, epoch: 0 });
function insert(db, title, note, color, x, y, options = {}) {
  const item = {
    id: db.seq++,
    title,
    note,
    color,
    x,
    y,
    kind: 'idea',
    archived: false,
    tasks: [],
    sources: [],
    strategy: '',
    resources: '',
    status: 'auto',
    ...options,
  };
  db.items.push(item);
  return item;
}
function example() {
  const db = blank();
  const planet = (title, note, color, x, y, mobile, strategy, resources, tasks, n) => {
    insert(db, title, note, color, x, y, {
      kind: 'project',
      mobile,
      strategy,
      resources,
      tasks: tasks.map((text, i) => ({ text, done: i < n })),
    });
  };
  planet(
    'Atlas de viagens',
    'Reunir rotas, fotografias e relatos de pequenas viagens num atlas colaborativo.',
    0,
    0.493,
    0.438,
    [0.48, 0.428],
    'Testar um roteiro de fim de semana com cinco viajantes. Usar o retorno do grupo para montar o próximo mapa.',
    'Caderno de rotas, câmera e mapas das trilhas.',
    [
      'Escolher a primeira região',
      'Traçar um roteiro a pé',
      'Reunir fotografias',
      'Gravar relatos locais',
      'Revisar o mapa',
      'Publicar a edição piloto',
    ],
    3,
  );
  planet(
    'Jardim urbano',
    'Criar uma horta no terraço e registrar a evolução das plantas.',
    1,
    0.225,
    0.609,
    [0.255, 0.693],
    'Começar com ervas que tolerem sol direto. Medir a umidade por duas semanas.',
    'Terra, sementes, vasos e uma parede ensolarada.',
    [
      'Medir o espaço',
      'Escolher as mudas',
      'Montar os vasos',
      'Testar a irrigação',
      'Fotografar o jardim',
    ],
    2,
  );
  planet(
    'Estúdio criativo',
    'Produzir ensaios de fotografia e áudio sobre a vida na cidade.',
    2,
    0.751,
    0.314,
    [0.755, 0.237],
    'Criar uma série curta com artistas locais. Combinar retratos com gravações de rua.',
    'Microfone, câmera e arquivo de entrevistas.',
    ['Definir o tema', 'Convidar artistas', 'Gravar as entrevistas', 'Editar as imagens'],
    1,
  );
  [
    [
      'Rotas verdes',
      'Mapear parques, hortas e pequenos jardins ao longo de viagens de bicicleta.',
      4,
      0.176,
      0.264,
      0.146,
      0.308,
    ],
    [
      'Diário de bordo',
      'Guardar áudios das viagens com fotos e anotações de cada lugar.',
      3,
      0.375,
      0.179,
      0.388,
      0.158,
    ],
    [
      'Fotografia',
      'Criar uma coleção de retratos de artistas locais e de plantas da cidade.',
      5,
      0.608,
      0.155,
      0.864,
      0.415,
    ],
    [
      'Podcast',
      'Combinar relatos de viagens com paisagens sonoras e entrevistas.',
      0,
      0.865,
      0.512,
      0.739,
      0.591,
    ],
    [
      'Sons da natureza',
      'Colecionar gravações de pássaros e chuva para uma série de áudio.',
      1,
      0.649,
      0.743,
      0.508,
      0.767,
    ],
    [
      'Horta vertical',
      'Montar uma parede de plantas com vasos reaproveitados.',
      3,
      0.405,
      0.787,
      0.128,
      0.484,
    ],
  ].forEach(([name, text, color, x, y, mx, my]) =>
    insert(db, name, text, color, x, y, { mobile: [mx, my] }),
  );
  db.links = [
    [1, 4],
    [1, 5],
    [1, 3],
    [1, 8],
    [2, 4],
    [2, 9],
    [3, 6],
    [3, 7],
    [2, 8],
  ];
  return db;
}
let db = example(),
  records = [],
  cursor = -1;
const item = (id) => db.items.find((o) => o.id === +id);
const active = () => db.items.filter((o) => !o.archived);
const visibleLinks = () => db.links.filter(([a, b]) => !item(a).archived && !item(b).archived);
const linked = (a, b) => db.links.some((e) => e.includes(+a) && e.includes(+b));
const neighbors = (id) => db.items.filter((o) => o.id !== +id && linked(id, o.id));
const countDone = (o) => o.tasks.filter((t) => t.done).length;
const percent = (o) => (o.tasks.length ? Math.round((100 * countDone(o)) / o.tasks.length) : 0);
const project = (o) => o.kind === 'project';
const typeName = (o) => (project(o) ? 'Projeto' : 'Ideia');
function phase(o) {
  if (!project(o)) return 'Ideia';
  if (o.status === 'pause') return 'Em pausa';
  if (o.status === 'block') return 'Bloqueado';
  return percent(o) === 100 ? 'Concluído' : o.tasks.length ? 'Em andamento' : 'Em formação';
}
function snapshot(label, ids = []) {
  records.splice(cursor + 1);
  records.push({
    label,
    ids,
    time: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
    state: structuredClone(db),
  });
  if (records.length > 120) records.shift();
  cursor = records.length - 1;
}
snapshot('Universo de exemplo');
function save(label, ...ids) {
  snapshot(label, ids);
  refresh();
}
function travel(to) {
  if (to < 0 || to >= records.length) return;
  closePanel();
  cursor = to;
  db = structuredClone(records[to].state);
  mode('select');
  isolate = 0;
  refresh();
  fit();
  notify('Versão recuperada · ' + records[to].label);
}
// A simulação compara termos locais. Nenhum texto da sessão sai da página.
const words = (o) =>
  new Set(
    (
      o.title +
      ' ' +
      o.note +
      ' ' +
      o.strategy +
      ' ' +
      o.resources +
      ' ' +
      o.tasks.map((t) => t.text).join(' ')
    )
      .toLocaleLowerCase('pt-BR')
      .match(/[\p{L}\d]{4,}/gu)
      ?.filter(
        (w) =>
          !'para como pelo pela sobre criar cada entre mais mesmo suas esse essa uma das testar escolher definir criar explorar usar forma primeiro primeira registrar fazer reunir montar como introdução'
            .split(' ')
            .includes(w),
      ) || [],
  );
const pair = (a, b) => [a.id, b.id].sort((x, y) => x - y).join('-');
const shared = (a, b) => [...words(a)].filter((w) => words(b).has(w));
function discoveries() {
  const rows = [],
    all = active();
  for (const a of all)
    for (const b of all) {
      if (a.id >= b.id || linked(a.id, b.id) || db.ignored.includes(pair(a, b))) continue;
      const terms = shared(a, b),
        bridges = neighbors(a.id).filter((o) => !o.archived && linked(b.id, o.id));
      if (terms.length || bridges.length)
        rows.push({ a, b, terms, bridges, score: terms.length * 3 + bridges.length });
    }
  return rows.sort((a, b) => b.score - a.score);
}
function combineText(a, b) {
  const term = shared(a, b)[0];
  if ([a.title, b.title].includes('Podcast') && [a.title, b.title].includes('Diário de bordo'))
    return [
      'Diário sonoro de viagens',
      'Transformar cada gravação da viagem em um episódio curto com uma história e uma paisagem sonora.',
    ];
  if ([a.title, b.title].includes('Fotografia') && [a.title, b.title].includes('Horta vertical'))
    return [
      'Herbário fotográfico',
      'Fotografar uma planta por semana e publicar um guia visual da horta.',
    ];
  return [
    (a.title + ' + ' + b.title).slice(0, 72),
    term
      ? 'Explorar “' +
        term +
        '” juntando as duas fontes. Qual é o menor teste que aproveita as duas?'
      : 'Como usar “' +
        a.title +
        '” para desenvolver “' +
        b.title +
        '”? Defina uma experiência curta para testar essa combinação.',
  ];
}
