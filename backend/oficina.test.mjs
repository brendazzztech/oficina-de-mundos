import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import assert from 'node:assert/strict';
import { exportJWK, generateKeyPair, createLocalJWKSet, SignJWT } from 'jose';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { autenticadorAccess } from './acesso.mjs';
import { abrirBanco } from './banco.mjs';
import { criarServidor } from './http.mjs';

const origem = 'https://oficina.example';
const emissor = 'https://equipe-teste.cloudflareaccess.com';
const audiencia = 'oficina-teste';
const audienciaMcp = 'oficina-mcp-teste';
const url = '/oficina/oficina-v3/api/universo';

test('valida identidade e protege revisão, escopo e persistência do universo', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oficina-api-'));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const arquivo = join(dir, 'universos.sqlite3');
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const chave = await exportJWK(publicKey);
  const chaves = createLocalJWKSet({ keys: [{ ...chave, kid: 'teste' }] });
  const autenticar = autenticadorAccess(emissor, audiencia, chaves);
  const autenticarMcp = autenticadorAccess(emissor, audienciaMcp, chaves);
  const token = (subject, aud = audiencia, expiration = '1h') =>
    new SignJWT({ type: 'app' }).setProtectedHeader({ alg: 'RS256', kid: 'teste' })
      .setIssuer(emissor).setAudience(aud).setSubject(subject).setExpirationTime(expiration).sign(privateKey);

  const a = await token('titular-a');
  const b = await token('titular-b');
  const audErrada = await token('titular-a', 'outro-app');
  const expirado = await token('titular-a', audiencia, '1 second ago');
  const mcp = await token('titular-a', audienciaMcp);
  let banco;
  let server;
  let base;
  async function iniciar() {
    banco = abrirBanco(arquivo);
    server = criarServidor({ banco, autenticar, autenticarMcp, origem });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    base = 'http://127.0.0.1:' + server.address().port;
  }
  async function parar() {
    if (!server?.listening) return;
    server.close();
    await once(server, 'close');
    banco.fechar();
  }
  t.after(parar);
  function request(cookie, doc, revisao, origin = origem) {
    const headers = cookie ? { 'Cf-Access-Jwt-Assertion': cookie } : {};
    if (doc === undefined) return fetch(base + url, { headers });
    return fetch(base + url, {
      method: 'PUT', headers: { ...headers, Origin: origin, 'If-Match': '"' + revisao + '"', 'Content-Type': 'application/json' },
      body: JSON.stringify(doc),
    });
  }

  await iniciar();
  for (const semAcesso of [undefined, 'invalido', audErrada, expirado, mcp]) {
    assert.equal((await request(semAcesso)).status, 401);
  }
  assert.deepEqual(await (await request(a)).json(), { revisao: 0, universo: null });

  const universo = {
    version: 1, nextId: 3, resumeId: 1, links: [],
    items: [{ id: 1, title: 'Ideia de teste', note: '', kind: 'project', color: 0, tasks: [], archived: false,
      sources: [], mapPositions: [{ scope: 2, position: { x: 0.3, y: 0.7 } }] }],
    galaxies: [{ id: 2, name: 'Galáxia de teste', color: 1, members: [1], position: { x: 0.8, y: 0.2 } }],
  };
  assert.equal((await request(a, universo, 0, 'https://outra-origem.example')).status, 403);
  assert.equal((await request(a, { ...universo, nextId: 1 }, 0)).status, 422);
  assert.equal((await request(a, universo, 'invalida')).status, 428);
  assert.deepEqual(await (await request(a, universo, 0)).json(), { revisao: 1 });
  assert.equal((await request(a, { ...universo, items: [] }, 1)).status, 422);
  assert.deepEqual(await (await request(b)).json(), { revisao: 0, universo: null });
  const simultaneas = await Promise.all([
    request(a, universo, 1),
    request(a, universo, 1),
  ]);
  assert.deepEqual(simultaneas.map((r) => r.status).sort(), [200, 412]);
  await Promise.all(simultaneas.map((response) => response.json()));

  await parar();
  await iniciar();
  const lido = await request(a);
  assert.equal(lido.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await lido.json(), { revisao: 2, universo });
  assert.equal((await request(a, universo, 1)).status, 412);

  const endpoint = new URL('/oficina/oficina-v3/mcp', base);
  assert.equal((await fetch(endpoint)).status, 401);
  assert.equal((await fetch(endpoint, { headers: { 'Cf-Access-Jwt-Assertion': a } })).status, 401);
  const client = new Client({ name: 'oficina-mcp-teste', version: '1.0.0' });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(endpoint, {
    requestInit: { headers: { 'Cf-Access-Jwt-Assertion': mcp } },
  }));
  assert.deepEqual((await client.listTools()).tools.map((tool) => tool.name),
    ['adicionar_ideia', 'adicionar_tarefa', 'listar_pedidos_estudio', 'entregar_no_estudio']);
  const operacao = randomUUID();
  const ideia = (titulo) => client.callTool({ name: 'adicionar_ideia', arguments: { operacao, titulo } });
  const primeira = await ideia('Ideia recebida via MCP');
  assert.equal(primeira.isError, undefined);
  assert.deepEqual((await ideia('Ideia recebida via MCP')).structuredContent, primeira.structuredContent);
  assert.equal((await ideia('Outro conteúdo para a mesma operação')).isError, true);
  const task = await client.callTool({ name: 'adicionar_tarefa', arguments: {
    operacao: randomUUID(), projeto: 1, tarefa: 'Tarefa recebida via MCP',
  } });
  assert.equal(task.isError, undefined);
  const final = await (await request(a)).json();
  assert.equal(final.revisao, 4);
  assert.equal(final.universo.items.filter((item) => item.title === 'Ideia recebida via MCP').length, 1);
  assert.equal(final.universo.items[0].tasks[0].text, 'Tarefa recebida via MCP');
  assert.equal((await request(a, universo, 2)).status, 412);
  assert.deepEqual(await (await request(b)).json(), { revisao: 0, universo: null });
  const comTexto = final.universo;
  const texto = { id: comTexto.nextId++, title: 'Diário fictício', body: 'Primeiro parágrafo.\n\nSegundo parágrafo.' };
  comTexto.items[0].textos = [texto];
  assert.equal((await request(a, comTexto, 4)).status, 422);
  comTexto.version = 2;
  assert.equal((await request(a, comTexto, 4)).status, 200);
  const depois = await client.callTool({ name: 'adicionar_tarefa', arguments: {
    operacao: randomUUID(), projeto: 1, tarefa: 'Tarefa com um texto já salvo',
  } });
  assert.equal(depois.isError, undefined);
  const relido = await (await request(a)).json();
  assert.equal(relido.revisao, 6);
  assert.equal(relido.universo.version, 2);
  assert.deepEqual(relido.universo.items[0].textos, [texto]);

  const estudio = base + '/oficina/oficina-v3/api/estudio';
  const id = randomUUID();
  const pedido = { id, titulo: 'Rota entre luas', pedido: 'Monte um comparativo entre as duas rotas.' };
  const publicar = (identidade, dados, origemPedido = origem) => fetch(estudio, {
    method: 'POST',
    headers: { 'Cf-Access-Jwt-Assertion': identidade, Origin: origemPedido, 'Content-Type': 'application/json' },
    body: JSON.stringify(dados),
  });
  const ler = (identidade) => fetch(estudio + '/' + id, { headers: { 'Cf-Access-Jwt-Assertion': identidade } });
  assert.equal((await publicar(mcp, pedido)).status, 401);
  assert.equal((await publicar(a, pedido, 'https://outro.example')).status, 403);
  assert.equal((await publicar(a, pedido)).status, 200);
  assert.equal((await publicar(a, pedido)).status, 200);
  assert.equal((await publicar(a, { ...pedido, pedido: 'Outro pedido' })).status, 409);
  assert.equal((await ler(b)).status, 404);
  const consultarPedido = () => client.callTool({ name: 'listar_pedidos_estudio', arguments: { pedido_id: id } });
  assert.equal((await consultarPedido()).structuredContent.pedidos[0].pedido, pedido.pedido);
  const entrega = (blocos) => client.callTool({
    name: 'entregar_no_estudio', arguments: { pedido_id: id, titulo: 'Comparativo', blocos },
  });
  assert.equal((await entrega([{ tipo: 'link', url: 'javascript:alert(1)' }])).isError, true);
  const blocos = [{ tipo: 'tabela', titulo: 'Rotas', colunas: ['Nome', 'Dias'], linhas: [['Norte', 3]] }];
  const entregue = (await entrega(blocos)).structuredContent;
  assert.ok(entregue.entregue);
  assert.deepEqual((await entrega(blocos)).structuredContent, entregue);
  assert.equal((await entrega([{ tipo: 'texto', texto: 'Substituição' }])).isError, true);
  assert.deepEqual((await (await ler(a)).json()).pedido.entrega.blocos[0].linhas, [['Norte', '3']]);
  assert.deepEqual((await consultarPedido()).structuredContent.pedidos, []);
  assert.equal((await (await request(a)).json()).revisao, 6);
  await client.close();
});

test('emite, usa e revoga tokens MCP independentes e vinculados à conta web', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'oficina-tokens-'));
  const arquivo = join(dir, 'universos.sqlite3');
  const banco = abrirBanco(arquivo);
  const server = criarServidor({
    banco, origem, autenticar: async (req) => ({ 'sessao-a': 'a', 'sessao-b': 'b' })[req.headers.cookie],
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    banco.fechar();
    await rm(dir, { force: true, recursive: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const tokensUrl = base + '/oficina/oficina-v3/api/mcp/tokens';
  const endpoint = new URL('/oficina/oficina-v3/mcp', base);
  const cookie = 'sessao-a';
  const emitir = (nome, headers = {}) => fetch(tokensUrl, {
    method: 'POST',
    headers: { cookie, Origin: origem, 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ nome, titular: 'b' }),
  });
  const revogar = (id, headers = {}) => fetch(tokensUrl + '/' + id, {
    method: 'DELETE', headers: { cookie, Origin: origem, ...headers },
  });
  const bearer = (token) => ({ Authorization: 'Bearer ' + token });
  assert.equal((await emitir('Zapia', { cookie: '' })).status, 401);
  assert.equal((await emitir('Zapia', { Origin: 'https://outro.example' })).status, 403);

  const emitido = await emitir('Zapia');
  assert.equal(emitido.status, 201);
  assert.equal(emitido.headers.get('cache-control'), 'no-store');
  const { token, credencial } = await emitido.json();
  const copiaLeitura = new DatabaseSync(arquivo, { readOnly: true });
  try {
    const registro = copiaLeitura.prepare('SELECT * FROM tokens_mcp WHERE id = ?').get(credencial.id);
    assert.equal(registro.titular, 'a');
    assert.deepEqual(Buffer.from(registro.hash), createHash('sha256').update(token).digest());
    assert.ok(!JSON.stringify(registro).includes(token));
  } finally {
    copiaLeitura.close();
  }
  const alternativo = await (await emitir('Claude')).json();
  assert.equal((await fetch(base + url, { headers: bearer(token) })).status, 401);
  assert.equal((await fetch(tokensUrl, { headers: bearer(token) })).status, 401);
  assert.equal((await fetch(endpoint, { headers: bearer(token.replace(/.$/, (c) => c === 'A' ? 'B' : 'A')) })).status, 401);
  assert.equal((await revogar(credencial.id, { cookie: 'sessao-b' })).status, 404);
  assert.equal((await revogar(credencial.id, { Origin: 'https://outro.example' })).status, 403);

  const client = new Client({ name: 'teste-token-oficina', version: '1.0.0' });
  t.after(() => client.close());
  await client.connect(new StreamableHTTPClientTransport(endpoint, { requestInit: { headers: bearer(token) } }));
  const ideia = await client.callTool({ name: 'adicionar_ideia', arguments: { operacao: randomUUID(), titulo: 'Ideia fictícia' } });
  assert.equal(ideia.structuredContent.revisao, 1);
  assert.equal(banco.ler('a').universo.items[0].title, 'Ideia fictícia');
  assert.deepEqual(banco.ler('b'), { revisao: 0, universo: null });
  assert.deepEqual((await (await fetch(tokensUrl, { headers: { cookie: 'sessao-b' } })).json()).tokens, []);
  const listagem = await (await fetch(tokensUrl, { headers: { cookie } })).json();
  const usado = listagem.tokens.find(({ id }) => id === credencial.id);
  assert.deepEqual(usado, { ...credencial, ultimoUso: usado.ultimoUso });
  assert.ok(Number.isFinite(Date.parse(usado.ultimoUso)));
  assert.equal((await revogar(credencial.id)).status, 200);
  assert.equal((await fetch(endpoint, { method: 'POST', headers: bearer(token) })).status, 401);
  assert.equal((await fetch(endpoint, { headers: bearer(alternativo.token) })).status, 405);
  await client.close();

  const emissaoEmLote = await Promise.all(Array.from({ length: listagem.limite }, (_, i) => emitir('Teste ' + i)));
  assert.equal(emissaoEmLote.filter((res) => res.status === 201).length, listagem.limite - 1);
  assert.equal(emissaoEmLote.filter((res) => res.status === 409).length, 1);
  await Promise.all(emissaoEmLote.map((res) => res.json()));
});

test('o modo de teste aceita somente o host local configurado', async (t) => {
  const origemLocal = 'http://127.0.0.1:8789';
  const server = criarServidor({ origem: origemLocal, local: true, autenticar: async () => 'local' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const response = await fetch('http://127.0.0.1:' + server.address().port + url);
  assert.equal(response.status, 403);
});
