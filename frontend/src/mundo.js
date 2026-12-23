// Do que o astro contém para o que o planeta mostra. Nada daqui é gravado: o
// mundo é sempre recalculado a partir do universo, sem mudar o formato do arquivo.
export const OCEANO = 0, DESERTO = 1, ROCHA = 2, GELO = 3, GAS = 4;

// mar, gelo, aridez, crateras, ar, nuvens. A fusão interpola estes valores.
const climas = [
  [.56, .13, .20, 0, 1, .40],
  [0, .07, 1, .16, .58, .10],
  [0, 0, .5, 1, .09, 0],
  [.16, .94, 0, .10, .44, .14],
  [0, 0, 0, 0, .74, 0],
];
const dia = 86400000;
const limitar = n => Math.max(0, Math.min(1, n));
const misturar = (a, b, k) => a + (b - a) * k;

// O sorteio depende só do id, para o planeta ser o mesmo em qualquer aparelho.
function classe({ id, tipo }) {
  let s = id + 0x9e37;
  for (const k of [0x2c1b3c6d, 0x297a2d39]) s = Math.imul(s ^ s >>> 15, k);
  s = (s ^ s >>> 16) >>> 0;
  return tipo === 'project' ? [GAS, OCEANO, GAS, DESERTO][s & 3] : [OCEANO, DESERTO, ROCHA, GELO][s & 3];
}

const memoria = new Map();
export function genoma(astro) {
  const { id, tipo, cor, pais } = astro;
  const chave = [id, tipo, cor, ...(pais ?? []).map(p => p.id + p.tipo + p.cor)].join();
  if (memoria.has(chave)) return memoria.get(chave);
  let g;
  if (pais?.length === 2) {
    const [a, b] = pais.map(genoma);
    // Dois gigantes gasosos geram outro. Nos demais pares, o mundo sólido domina.
    const gasoso = a.gasoso && b.gasoso;
    const [x, y] = gasoso || a.gasoso === b.gasoso ? [a, b] : a.gasoso ? [b, a] : [a, b];
    const k = a.gasoso === b.gasoso ? .5 : .24;
    g = {
      gasoso, clima: x.clima.map((n, i) => misturar(n, y.clima[i], k)),
      semente: a.semente * .5 + b.semente * .5 + 13.7, cores: [pais[0].cor, pais[1].cor], heranca: 2,
      anel: a.anel || b.anel,
    };
  } else {
    const c = classe(astro);
    // Pequenas variações evitam que dois mundos da mesma classe pareçam cópias.
    const v = n => ((Math.imul(id + 3, 1597334677 + n * 7919) >>> 0) / 2 ** 32 - .5);
    const [mar, gelo, ...resto] = climas[c];
    g = {
      gasoso: c === GAS, clima: [mar && limitar(mar + v(1) * .10), gelo && limitar(gelo + v(2) * .16), ...resto],
      semente: (id % 109) * .71 + cor, cores: [cor, cor], heranca: 0, anel: tipo === 'project',
    };
  }
  if (memoria.size > 600) memoria.clear();
  memoria.set(chave, g);
  return g;
}

// Em palavras, para a prévia da fusão e para quem usa leitor de tela.
export function descrever(astro) {
  const g = genoma(astro);
  const [mar, gelo, aridez, crateras, ar] = g.clima;
  const terrenos = g.gasoso ? ['faixas de gás'] : [mar > .2 && 'oceanos', gelo > .35 && 'gelo',
    aridez > .45 && 'desertos', crateras > .35 && 'crateras'].filter(Boolean);
  return {
    superficie: terrenos.join(', ').replace(/, ([^,]*)$/, ' e $1') || 'planícies de rocha',
    ar: ar > .7 ? 'atmosfera densa' : ar > .3 ? 'atmosfera fina' : 'quase sem ar',
    aneis: g.anel, luas: estado(astro).luas.length,
  };
}

// No máximo seis luas. Com mais tarefas concluídas, cada lua reúne várias.
export function agruparLuas(feitas) {
  if (feitas <= 6) return Array(feitas).fill(1);
  return Array.from({ length: 6 }, (_, i) => Math.floor((feitas + i) / 6)).reverse();
}

// Leitura do estado, nunca uma cobrança. Sem data de edição, nada esfria.
export function estado({ tipo, tarefas = [], editadoEm, pais }, agora = Date.now()) {
  const feitas = tarefas.filter(t => t.done).length;
  const dias = editadoEm ? Math.max(0, agora - editadoEm) / dia : null;
  const projeto = tipo === 'project';
  const recente = dias === null ? 0 : limitar(1 - dias / 7);
  // Metade e fim das tarefas são marcos. A aurora some junto com o brilho da edição.
  const marco = projeto && tarefas.length > 1 ? feitas === tarefas.length ? 1 : feitas * 2 >= tarefas.length ? .62 : 0 : 0;
  return {
    luzes: projeto ? dias === null ? .75 : Math.max(.30, 1 - dias / 90) : 0,
    frio: projeto || dias === null ? 0 : limitar((dias - 30) / 90),
    aurora: marco * recente ** .5,
    // As luas de uma ideia fundida lembram as duas origens.
    luas: feitas ? agruparLuas(feitas) : pais?.length === 2 ? [1, 1] : [],
    progresso: tarefas.length ? feitas / tarefas.length : 0,
  };
}
