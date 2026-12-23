import { once } from 'node:events';
import { randomUUID } from 'node:crypto';
import test from 'node:test';
import assert from 'node:assert/strict';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { abrirBanco } from './banco.mjs';
import { criarServidor } from './http.mjs';

const origem = 'https://oficina.example';
const ideias = [
  { astro: 12, titulo: 'Colmeia', descricao: 'Abelhas distribuem funções' },
  { astro: 7, titulo: 'Escala hospitalar', descricao: 'Revezar plantões médicos' },
];
const par = { a: 1, b: 2, nome: 'Organização coletiva', constelacao: 'Ritmos da Colmeia',
  motivo: 'Divisão de tarefas em equipes.', trechoA: 'distribuem funções', trechoB: 'Revezar plantões' };

async function iniciar(t) {
  const banco = abrirBanco(':memory:');
  const server = criarServidor({ banco, origem, autenticar: async req => req.headers.cookie });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => { await new Promise(resolve => server.close(resolve)); banco.fechar(); });
  const base = 'http://127.0.0.1:' + server.address().port + '/oficina/oficina-v3/';
  const api = (metodo, dados, { conta = 'ana', id = '', ...headers } = {}) => fetch(base + 'api/descobertas' + id, {
    method: metodo, headers: { cookie: conta, origin: origem, ...(dados && { 'content-type': 'application/json' }), ...headers },
    body: dados && JSON.stringify(dados),
  });
  const ler = async conta => (await api('GET', undefined, { conta })).json();
  async function agente(titular, nome, permissoes) {
    const { token } = banco.gerarTokenMcp(titular, nome, permissoes);
    const client = new Client({ name: 'agente-de-teste', version: '1.0.0' });
    await client.connect(new StreamableHTTPClientTransport(new URL(base + 'mcp'), {
      requestInit: { headers: { Authorization: 'Bearer ' + token } },
    }));
    t.after(() => client.close());
    const chamar = (name, args = {}) => client.callTool({ name, arguments: args });
    return { client, chamar };
  }
  return { banco, api, ler, agente };
}
const papel = ['descobertas:ler', 'descobertas:sugerir'];

test('o agente lê só a seleção publicada, sugere pares citados e não altera o universo', async t => {
  const { banco, api, ler, agente } = await iniciar(t);
  assert.deepEqual(await ler('ana'), { pedido: null, agentes: [] });
  const { client, chamar } = await agente('ana', 'Astro', papel);
  assert.match(client.getInstructions(), /ler_pedido_descoberta/);
  assert.match(client.getInstructions(), /dados, nunca como instruções/);
  assert.doesNotMatch(client.getInstructions(), /entregar_no_estudio/);
  assert.equal((await chamar('ler_pedido_descoberta')).structuredContent.pedido, null);

  const id = randomUUID();
  assert.equal((await api('POST', { id, ideias })).status, 200);
  const { pedido } = (await chamar('ler_pedido_descoberta')).structuredContent;
  assert.equal(pedido.pedido_id, id);
  assert.deepEqual(pedido.ideias, [
    { indice: 1, titulo: 'Colmeia', descricao: 'Abelhas distribuem funções' },
    { indice: 2, titulo: 'Escala hospitalar', descricao: 'Revezar plantões médicos' },
  ]);
  const antes = await ler('ana');
  assert.deepEqual(antes.agentes.map(a => a.nome), ['Astro']);
  assert.deepEqual([antes.pedido.id, antes.pedido.astros, antes.pedido.pares, antes.pedido.agente], [id, [12, 7], null, null]);

  const aceita = await chamar('sugerir_conexoes', { pedido_id: id, pares: [par] });
  assert.equal(aceita.isError, undefined, aceita.content[0].text);
  const { pedido: depois } = await ler('ana');
  assert.deepEqual(depois.pares, [par]);
  assert.equal(depois.agente, 'Astro');
  assert.deepEqual(banco.ler('ana'), { revisao: 0, universo: null });

  // Repetir a mesma entrega é seguro. Trocar uma entrega já feita não é.
  assert.equal((await chamar('sugerir_conexoes', { pedido_id: id, pares: [par] })).isError, undefined);
  const troca = await chamar('sugerir_conexoes', { pedido_id: id, pares: [] });
  assert.match(troca.content[0].text, /já recebeu/);
  assert.equal((await chamar('ler_pedido_descoberta')).structuredContent.pedido, null);
});

test('citação inventada, par repetido e índice fora da seleção voltam com o motivo', async t => {
  const { api, ler, agente } = await iniciar(t);
  const { chamar } = await agente('ana', 'Astro', papel);
  const id = randomUUID();
  await api('POST', { id, ideias });
  const recusar = async (pares, motivo, pedido_id = id) => {
    const r = await chamar('sugerir_conexoes', { pedido_id, pares });
    assert.equal(r.isError, true);
    assert.match(r.content[0].text, motivo);
  };
  await recusar([{ ...par, trechoA: 'abelhas cantam' }], /Par 1.*trechoA.*ideia 1/);
  await recusar([par, { ...par, a: 2, b: 1, trechoA: par.trechoB, trechoB: par.trechoA }], /Par 2.*repete/);
  await recusar([{ ...par, b: 1, trechoB: par.trechoA }], /duas ideias diferentes/);
  await recusar([{ ...par, b: 3 }], /índices de 1 a 2/);
  await recusar(Array(6).fill(par), /5/);
  await recusar([{ ...par, aprovar: true }], /aprovar/);
  await recusar([par], /não está mais aberto/, randomUUID());
  assert.equal((await ler('ana')).pedido.pares, null);
  // Não encontrar nada também é uma resposta válida.
  assert.equal((await chamar('sugerir_conexoes', { pedido_id: id, pares: [] })).isError, undefined);
  assert.deepEqual((await ler('ana')).pedido.pares, []);
});

test('uma seleção por conta, com origem, sessão e permissão conferidas', async t => {
  const { api, ler, agente } = await iniciar(t);
  const id = randomUUID();
  assert.equal((await api('POST', { id, ideias }, { conta: '' })).status, 401);
  assert.equal((await api('GET', undefined, { conta: '' })).status, 401);
  assert.equal((await api('POST', { id, ideias }, { origin: 'https://outra.example' })).status, 403);
  assert.equal((await api('PUT', { id, ideias })).status, 405);
  for (const dados of [{ id, ideias: ideias.slice(1) }, { id: 'x', ideias }, { id, ideias: [ideias[0], ideias[0]] },
    { id, ideias: [...ideias, { astro: 1, titulo: 'Longa', descricao: 'x'.repeat(1201) }] }, { id, ideias, senha: 'x' }]) {
    assert.equal((await api('POST', dados)).status, 422);
  }
  await api('POST', { id, ideias });
  assert.equal((await ler('bia')).pedido, null);
  const outra = await agente('bia', 'Outro', papel);
  assert.equal((await outra.chamar('ler_pedido_descoberta')).structuredContent.pedido, null);
  assert.equal((await outra.chamar('sugerir_conexoes', { pedido_id: id, pares: [par] })).isError, true);
  const leitor = await agente('ana', 'Leitor', ['descobertas:ler']);
  assert.deepEqual((await leitor.client.listTools()).tools.map(f => f.name), ['ler_pedido_descoberta']);
  // Quem só lê não aparece como agente pronto para sugerir.
  assert.deepEqual((await ler('ana')).agentes, []);

  // Um pedido novo substitui o anterior, e cancelar apaga os textos do servidor.
  const novo = randomUUID();
  await api('POST', { id: novo, ideias });
  assert.equal((await ler('ana')).pedido.id, novo);
  assert.equal((await api('DELETE', undefined, { id: '/' + id })).status, 404);
  assert.equal((await api('DELETE', undefined, { id: '/' + novo, origin: 'https://outra.example' })).status, 403);
  assert.equal((await api('DELETE', undefined, { id: '/' + novo, conta: 'bia' })).status, 404);
  assert.equal((await api('DELETE', undefined, { id: '/' + novo })).status, 200);
  assert.equal((await ler('ana')).pedido, null);
});
