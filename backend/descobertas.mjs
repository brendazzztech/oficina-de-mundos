import { z } from 'zod';

export class DescobertaInvalida extends Error {}

const texto = (max) => z.string().trim().min(1).max(max);
const selecao = z.strictObject({
  id: z.uuid(),
  ideias: z.array(z.strictObject({
    astro: z.int().positive(), titulo: texto(200), descricao: z.string().max(1200),
  })).min(2).max(20),
});

// Um par sugerido pelo agente. Os trechos são a prova de que ele leu as ideias.
export const parSugerido = z.strictObject({
  a: z.int().positive().describe('Índice da primeira ideia no pedido.'),
  b: z.int().positive().describe('Índice da segunda ideia no pedido.'),
  nome: texto(80).describe('Nome curto da relação.'),
  constelacao: texto(48).optional().describe('Nome poético para o conjunto. Repita o mesmo nome nos pares interligados.'),
  motivo: texto(420).describe('A ponte concreta entre as duas, em português. Evite semelhanças vagas.'),
  trechoA: texto(160).describe('Trecho literal e contínuo do título ou da descrição da primeira ideia.'),
  trechoB: texto(160).describe('Trecho literal e contínuo do título ou da descrição da segunda ideia.'),
});

function conferir(pares, ideias) {
  const vistos = new Set();
  pares.forEach((par, i) => {
    const recusar = (motivo) => { throw new DescobertaInvalida('Par ' + (i + 1) + ': ' + motivo); };
    if (par.a > ideias.length || par.b > ideias.length) recusar('use índices de 1 a ' + ideias.length + '.');
    if (par.a === par.b) recusar('escolha duas ideias diferentes.');
    const chave = Math.min(par.a, par.b) + ':' + Math.max(par.a, par.b);
    if (vistos.has(chave)) recusar('repete um par desta entrega.');
    vistos.add(chave);
    for (const [campo, indice] of [['trechoA', par.a], ['trechoB', par.b]]) {
      const { titulo, descricao } = ideias[indice - 1];
      if (!titulo.includes(par[campo]) && !descricao.includes(par[campo])) {
        recusar(campo + ' não aparece na ideia ' + indice + '. Copie um trecho literal do título ou da descrição.');
      }
    }
  });
}

// Cada conta guarda uma seleção por vez. Um pedido novo substitui o anterior,
// então o servidor nunca acumula os textos enviados.
export function prepararDescobertas(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS pedidos_descoberta (
      titular TEXT PRIMARY KEY,
      id TEXT NOT NULL,
      ideias TEXT NOT NULL,
      criado TEXT NOT NULL,
      pares TEXT,
      agente TEXT,
      entregue TEXT
    ) STRICT;
  `);
  const gravar = db.prepare(`
    INSERT INTO pedidos_descoberta (titular, id, ideias, criado) VALUES (?, ?, ?, ?)
    ON CONFLICT (titular) DO UPDATE SET id = excluded.id, ideias = excluded.ideias, criado = excluded.criado,
      pares = NULL, agente = NULL, entregue = NULL
  `);
  const buscar = db.prepare('SELECT id, ideias, criado, pares, agente, entregue FROM pedidos_descoberta WHERE titular = ?');
  const concluir = db.prepare(`
    UPDATE pedidos_descoberta SET pares = ?, agente = ?, entregue = ? WHERE titular = ? AND id = ? AND pares IS NULL
  `);
  const remover = db.prepare('DELETE FROM pedidos_descoberta WHERE titular = ? AND id = ?');
  const localizar = (titular) => {
    const registro = buscar.get(titular);
    return registro && { ...registro, ideias: JSON.parse(registro.ideias) };
  };

  return {
    publicar(titular, corpo) {
      const dados = selecao.safeParse(corpo);
      if (!dados.success || new Set(dados.data.ideias.map(o => o.astro)).size !== dados.data.ideias.length) {
        throw new DescobertaInvalida('Escolha de 2 a 20 ideias diferentes, com até 1.200 caracteres de cada descrição.');
      }
      const { id, ideias } = dados.data;
      gravar.run(titular, id, JSON.stringify(ideias), new Date().toISOString());
      return { id };
    },
    ler(titular) {
      const registro = localizar(titular);
      if (!registro) return null;
      const { id, ideias, criado, pares, agente, entregue } = registro;
      return { id, astros: ideias.map(o => o.astro), criado, pares: pares && JSON.parse(pares), agente, entregue };
    },
    apagar: (titular, id) => remover.run(titular, id).changes > 0,
    // O agente recebe só índices, títulos e descrições. Os IDs do mapa ficam aqui.
    paraAgente(titular) {
      const registro = localizar(titular);
      if (!registro || registro.pares) return null;
      return {
        pedido_id: registro.id, criado: registro.criado,
        ideias: registro.ideias.map(({ titulo, descricao }, i) => ({ indice: i + 1, titulo, descricao })),
      };
    },
    entregar(titular, id, pares, agente) {
      const registro = localizar(titular);
      if (registro?.id !== id) throw new DescobertaInvalida('Este pedido não está mais aberto. Leia o pedido atual.');
      conferir(pares, registro.ideias);
      const entrega = JSON.stringify(pares);
      concluir.run(entrega, agente, new Date().toISOString(), titular, id);
      const atual = buscar.get(titular);
      if (atual.pares !== entrega) throw new DescobertaInvalida('Este pedido já recebeu sugestões. A pessoa pode enviar outra seleção.');
      return { pedido_id: id, sugestoes: pares.length, entregue: atual.entregue };
    },
  };
}
