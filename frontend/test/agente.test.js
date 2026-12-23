import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { abrirBanco } from '../../backend/banco.mjs';
import { criarServidor } from '../../backend/http.mjs';

const doBackend = createRequire(new URL('../../backend/package.json', import.meta.url));
const { Client } = doBackend('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = doBackend('@modelcontextprotocol/sdk/client/streamableHttp.js');

async function abrir(t, opcoes = {}) {
  const navegador = await chromium.launch({ channel: 'chrome' });
  t.after(() => navegador.close());
  const p = await navegador.newPage({ reducedMotion: 'reduce', ...opcoes });
  p.setDefaultTimeout(8000);
  const erros = [];
  p.on('pageerror', e => erros.push(e.message));
  t.after(() => assert.deepEqual(erros, []));
  return p;
}
async function entrar(p) {
  await p.click('[data-modo=criar]');
  await p.fill('#nome-perfil', 'Teste');
  for (const n of '1234') await p.click('[data-tecla="' + n + '"]');
  await p.click('#entrar');
  await p.click('[data-cmd=examples]');
}
// No celular as configurações ficam em Mais opções.
async function configurar(p) {
  const menu = p.locator('[data-cmd=menu]');
  if (await menu.isVisible()) await menu.click();
  await p.locator('[data-cmd=settings]:visible').click();
}
async function servir(t) {
  const banco = abrirBanco(':memory:');
  const server = createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origem = 'http://127.0.0.1:' + server.address().port;
  const oficina = criarServidor({ banco, origem, autenticar: async () => 'conta-de-teste' });
  server.on('request', (req, res) => oficina.emit('request', req, res));
  t.after(async () => { server.closeAllConnections(); await new Promise(r => server.close(r)); banco.fechar(); });
  return { banco, endereco: origem + '/oficina/oficina-v3/' };
}

test('conecta um agente pela tela, recebe as sugestões por MCP e só grava o que a pessoa aprova', async t => {
  const { banco, endereco } = await servir(t);
  const p = await abrir(t, { viewport: { width: 390, height: 844 } });
  const clicar = nome => p.getByRole('button', { name: nome, exact: true }).click();
  await p.goto(endereco);
  await entrar(p);

  // Sem agente, Descobertas leva para a conexão em vez de enviar textos.
  await p.click('.orbita:has-text("Viagens")');
  await p.click('[data-cmd=discover]');
  assert.equal(await p.locator('.li-selecao [type=submit]').count(), 0);
  await clicar('Conectar meu agente');
  await clicar('Vincular este perfil');
  await p.waitForSelector('.estado-agente');
  assert.equal(await p.innerText('#painel-titulo'), 'Conectar meu agente');
  await p.waitForSelector('.estado-agente[data-estado=vazio]');
  assert.match(await p.innerText('.estado-agente'), /Nenhum agente conectado/);
  const marcadas = () => p.locator('#opcoes-mcp input:checked').evaluateAll(l => l.map(i => i.value));
  assert.deepEqual((await marcadas()).sort(), ['descobertas:ler', 'descobertas:sugerir', 'estudio:entregar', 'estudio:ler']);
  await p.fill('#integracoes-mcp [name=nome]', 'Astro');
  await clicar('Criar conexão');
  await p.waitForSelector('#config-mcp');
  await p.waitForFunction(() => document.querySelector('#config-mcp').value);

  // O agente entra só com o que a tela mostrou.
  const { mcpServers } = JSON.parse(await p.inputValue('#config-mcp'));
  const { url, headers, type } = mcpServers['oficina-de-mundos'];
  assert.equal(type, 'http');
  assert.equal(url, endereco + 'mcp');
  assert.match(await p.innerText('.estado-agente'), /Esperando o primeiro contato de Astro/);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.ok(await p.locator('#painel').evaluate(d => d.scrollWidth <= d.clientWidth));
  const agente = new Client({ name: 'agente-de-teste', version: '1.0.0' });
  t.after(() => agente.close());
  await agente.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers } }));
  await p.waitForSelector('.estado-agente[data-estado=conectado]');
  assert.match(await p.innerText('.estado-agente'), /Astro conectado/);

  // A pessoa escolhe o que sai do aparelho.
  await clicar('Abrir Descobertas');
  const linha = titulo => p.locator('.li-lista label').filter({ hasText: titulo });
  await p.waitForSelector('.li-selecao [type=submit]');
  while (await p.locator('.li-lista input:checked').count()) await p.locator('.li-lista input:checked').first().uncheck();
  await linha('Podcast').click();
  assert.ok(await p.isDisabled('.li-selecao [type=submit]'));
  await linha('Diário de bordo').click();
  assert.equal(banco.descobertas.ler('conta-de-teste'), null);
  await p.click('.li-selecao [type=submit]');
  await p.waitForSelector('.li-espera');
  assert.match(await p.innerText('.li-espera'), /Astro/);

  const chamar = async (name, args = {}) => (await agente.callTool({ name, arguments: args })).structuredContent;
  const { pedido } = await chamar('ler_pedido_descoberta');
  assert.deepEqual(pedido.ideias.map(o => o.titulo).sort(), ['Diário de bordo', 'Podcast']);
  const indice = titulo => pedido.ideias.find(o => o.titulo === titulo).indice;

  // Fechar não perde o pedido. A resposta espera por quem saiu.
  await p.keyboard.press('Escape');
  await chamar('sugerir_conexoes', { pedido_id: pedido.pedido_id, pares: [{
    a: indice('Podcast'), b: indice('Diário de bordo'), nome: 'Narrativas', constelacao: 'Ecos da Cidade',
    motivo: 'Relatos de lugares.', trechoA: 'Podcast', trechoB: 'Diário',
  }] });
  assert.equal(await p.locator('.constelacao').count(), 2);
  await p.click('[data-cmd=discover]');
  await p.waitForSelector('.dc-fontes');
  assert.equal(await p.innerText('.dc-selo'), 'Astro');
  assert.deepEqual(await p.locator('.dc-fontes p').allTextContents(), ['“Podcast”', '“Diário”']);
  assert.equal(await p.locator('.constelacao').count(), 2);

  // A sugestão também conduz o passeio no mapa.
  await clicar('Explorar no mapa');
  assert.equal(await p.innerText('#lx-titulo'), 'Astro explorador');
  assert.equal(await p.innerText('.lx-selo'), 'Seu agente');
  await p.keyboard.press('Escape');
  await p.click('[data-cmd=discover]');
  await clicar('Aprovar conexão');
  assert.equal(await p.locator('.constelacao').count(), 3);
  assert.match(await p.innerText('.nc-titulo'), /Ecos da Cidade/);
  assert.match(await p.innerText('.nc-titulo'), /Nome sugerido por Astro/);
  await clicar('Desfazer');
  assert.equal(await p.locator('.constelacao').count(), 2);
  await clicar('Aprovar conexão');

  // Com tudo decidido, a tela volta à escolha. Revogar corta o acesso.
  await clicar('Fechar Descobertas');
  await p.click('[data-cmd=discover]');
  await p.waitForSelector('.li-selecao [type=submit]');
  await clicar('Fechar Descobertas');
  await configurar(p);
  await clicar('Conectar meu agente');
  p.on('dialog', d => d.accept());
  await clicar('Revogar conexão de Astro');
  await p.waitForSelector('.estado-agente[data-estado=vazio]');
  await assert.rejects(agente.callTool({ name: 'ler_pedido_descoberta', arguments: {} }));
});

test('cancelar o pedido apaga os textos do servidor e um texto editado não recebe sugestão velha', async t => {
  const { banco, endereco } = await servir(t);
  const conta = 'conta-de-teste';
  const p = await abrir(t);
  const clicar = nome => p.getByRole('button', { name: nome, exact: true }).click();
  await p.goto(endereco);
  await entrar(p);
  await configurar(p);
  await clicar('Conectar meu agente');
  await clicar('Vincular este perfil');
  await p.waitForSelector('#integracoes-mcp');
  await p.keyboard.press('Escape');
  banco.gerarTokenMcp(conta, 'Astro', ['descobertas:ler', 'descobertas:sugerir']);
  const enviar = async () => {
    await p.click('[data-cmd=discover]');
    await p.waitForSelector('.li-selecao [type=submit]');
    for (const titulo of ['Podcast', 'Diário de bordo']) {
      await p.locator('.li-lista label').filter({ hasText: titulo }).locator('input').check();
    }
    await p.click('.li-selecao [type=submit]');
    await p.waitForSelector('.li-espera');
  };
  await enviar();
  assert.ok(banco.descobertas.ler(conta));
  await clicar('Cancelar pedido');
  await p.waitForSelector('.li-selecao [type=submit]');
  assert.equal(banco.descobertas.ler(conta), null);

  // Escolhas feitas no Universo continuam revisáveis dentro de uma galáxia.
  await clicar('Fechar Descobertas');
  await enviar();
  const pedido = banco.descobertas.paraAgente(conta);
  const indice = titulo => pedido.ideias.find(o => o.titulo === titulo).indice;
  await clicar('Fechar Descobertas');
  banco.descobertas.entregar(conta, pedido.pedido_id, [{ a: indice('Podcast'), b: indice('Diário de bordo'),
    nome: 'Narrativas', motivo: 'Relatos.', trechoA: 'Podcast', trechoB: 'Diário' }], 'Astro');
  await p.click('.orbita:has-text("Natureza")');
  await p.click('[data-cmd=discover]');
  await p.waitForSelector('.dc-fontes');
  // Os astros estão em outra galáxia, então não há passeio neste mapa.
  assert.equal(await p.locator('.dc-explorar').count(), 0);
  await clicar('Fechar Descobertas');
  await p.click('[data-cmd=search]');
  await p.fill('#pesquisa-lista', 'Podcast');
  await p.locator('.linha button').filter({ hasText: 'Podcast' }).first().click();
  await p.click('#detalhe [data-cmd^="edit:"]');
  await p.fill('#painel [name=title]', 'Programa de rádio');
  await p.click('#painel [type=submit]');
  await p.click('[data-cmd=map], [data-cmd=mapa], [data-cmd=universe]');
  await p.click('[data-cmd=discover]');
  await p.waitForSelector('.li-selecao [type=submit]');
  assert.equal(await p.locator('.dc-fontes').count(), 0);
});

test('sem servidor, a tela explica o que falta e oferece o caminho pelo Estúdio', async t => {
  const p = await abrir(t, { viewport: { width: 390, height: 844 } });
  await p.goto(new URL('../../outputs/oficina-v3/index.html', import.meta.url).href);
  await entrar(p);
  await configurar(p);
  await p.getByRole('button', { name: 'Conectar meu agente' }).click();
  assert.equal(await p.innerText('#painel-titulo'), 'Conectar meu agente');
  assert.match(await p.innerText('#painel'), /precisa do servidor da Oficina/);
  assert.equal(await p.locator('#painel form').count(), 0);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  await p.locator('#painel [data-cmd=estudio]').click();
  await p.waitForSelector('#estudio-titulo');
  assert.equal(await p.locator('#painel[open]').count(), 0);
  // A simulação local de Descobertas continua funcionando e aponta para a conexão.
  await p.click('#visualizacao button');
  await p.click('[data-cmd=discover]');
  assert.equal(await p.innerText('.dc-selo'), 'IA simulada');
  await p.locator('#descobertas').getByRole('button', { name: 'Conectar meu agente' }).click();
  assert.match(await p.innerText('#painel'), /precisa do servidor da Oficina/);
});
