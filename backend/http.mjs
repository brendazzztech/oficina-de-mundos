import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import universo from '../outputs/oficina-v3/universo.js';
import { limiteTokensMcp } from './banco.mjs';
import { atenderMcp } from './mcp.mjs';
import { DescobertaInvalida } from './descobertas.mjs';
import { PedidoDoEstudioInvalido } from './estudio.mjs';
import modeloEstudio from '../outputs/oficina-v3/entregas.js';
import { permissoesMcp, permissoesOriginais, permissoesValidas, sugereConexoes } from './permissoes.mjs';

const { arquivoLimite, lerUniverso } = universo;
const prefixo = '/oficina/oficina-v3/';
const caminhoApi = prefixo + 'api/universo';
const caminhoMcp = prefixo + 'mcp';
const caminhoTokens = prefixo + 'api/mcp/tokens';
const caminhoEstudio = prefixo + 'api/estudio';
const caminhoDescobertas = prefixo + 'api/descobertas';
const assets = new Map([
  ...['index.html', 'estilo.css', 'universo.js', 'gestos.js', 'servidor.js', 'perfis.js', 'entrada.js',
    'home/home.js', 'home/home.css', 'ceu.js', 'entregas.js', 'estudio.js', 'estudio.css', 'oficina.js', 'ceu/m74.webp', 'ceu/ofiuco.webp']
    .map((file) => [prefixo + file, 'oficina-v3/' + file]),
  ...['desenho.js', 'universo.js', 'astros.js']
    .map((file) => ['/oficina/oficina-v2/componentes/' + file, 'oficina-v2/componentes/' + file]),
  ...['manrope-latin-wght-normal.woff2', 'space-grotesk-latin-wght-normal.woff2',
    'manrope-LICENSE.txt', 'space-grotesk-LICENSE.txt']
    .map((file) => ['/oficina/oficina-v2/fontes/' + file, 'oficina-v2/fontes/' + file]),
]);
assets.set(prefixo, 'oficina-v3/index.html');

const tipos = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(value));
}

class FalhaHttp extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function corpo(req, limite = arquivoLimite) {
  const excedeu = () => new FalhaHttp(413, limite === arquivoLimite ?
    'O universo excede 8 MiB.' : 'A requisição excede o tamanho permitido.');
  if (Number(req.headers['content-length']) > limite) throw excedeu();
  let tamanho = 0;
  const partes = [];
  for await (const parte of req.iterator({ destroyOnReturn: false })) {
    tamanho += parte.length;
    if (tamanho > limite) throw excedeu();
    partes.push(parte);
  }
  return Buffer.concat(partes, tamanho).toString('utf8');
}

async function gerenciarTokens(req, res, banco, titular, origem, id) {
  const metodos = id ? ['DELETE'] : ['GET', 'POST'];
  if (!metodos.includes(req.method)) {
    res.setHeader('Allow', metodos.join(', '));
    throw new FalhaHttp(405, 'Método indisponível.');
  }
  if (req.method === 'GET') {
    json(res, 200, { tokens: banco.listarTokensMcp(titular), limite: limiteTokensMcp, permissoesDisponiveis: permissoesMcp });
    return;
  }
  if (req.headers.origin !== origem) throw new FalhaHttp(403, 'Origem não autorizada.');
  if (id) {
    if (!banco.revogarTokenMcp(titular, id)) throw new FalhaHttp(404, 'Token não encontrado.');
    json(res, 200, { revogado: true });
    return;
  }
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new FalhaHttp(415, 'Envie o nome do token em JSON.');
  }
  const raw = await corpo(req, 2048);
  let dados;
  try { dados = JSON.parse(raw); }
  catch { throw new FalhaHttp(400, 'JSON inválido.'); }
  const nome = typeof dados?.nome === 'string' ? dados.nome.trim() : '';
  if (!nome || nome.length > 60) throw new FalhaHttp(422, 'Digite um nome de até 60 caracteres.');
  if (!permissoesValidas(dados.permissoes)) {
    throw new FalhaHttp(422, 'Escolha pelo menos uma permissão da lista, sem repetir nenhuma.');
  }
  const resultado = banco.gerarTokenMcp(titular, nome, dados.permissoes);
  if (!resultado) throw new FalhaHttp(409, 'Você chegou ao limite de tokens. Revogue um token para gerar outro.');
  json(res, 201, resultado);
}

async function atenderEstudio(req, res, estudo, titular, origem, id) {
  if (id !== null && !modeloEstudio.uuid.test(id)) throw new FalhaHttp(404, 'Pedido do Estúdio não encontrado.');
  if (id !== null && req.method === 'GET') {
    const pedido = estudo.ler(titular, id);
    if (!pedido) throw new FalhaHttp(404, 'Pedido do Estúdio não encontrado.');
    json(res, 200, { pedido });
    return;
  }
  if (id !== null || req.method !== 'POST') {
    res.setHeader('Allow', id === null ? 'POST' : 'GET');
    throw new FalhaHttp(405, 'Método indisponível.');
  }
  if (req.headers.origin !== origem) throw new FalhaHttp(403, 'Origem não autorizada.');
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new FalhaHttp(415, 'Envie o pedido em JSON.');
  }
  const raw = await corpo(req, 24 * 1024);
  let dados;
  try { dados = JSON.parse(raw); }
  catch { throw new FalhaHttp(400, 'JSON inválido.'); }
  if (typeof dados?.id !== 'string' || !modeloEstudio.uuid.test(dados.id) ||
      typeof dados.titulo !== 'string' || dados.titulo.length > 100 || !dados.titulo.trim() ||
      typeof dados.pedido !== 'string' || dados.pedido.length > 5000 || !dados.pedido.trim()) {
    throw new FalhaHttp(422, 'Preencha o título e o pedido do Estúdio.');
  }
  try {
    json(res, 200, estudo.publicar(titular, { id: dados.id, titulo: dados.titulo.trim(), pedido: dados.pedido.trim() }));
  } catch (erro) {
    if (erro instanceof PedidoDoEstudioInvalido) throw new FalhaHttp(409, erro.message);
    throw erro;
  }
}

async function atenderDescobertas(req, res, banco, titular, origem, id) {
  const { descobertas } = banco;
  const metodos = id === null ? ['GET', 'POST'] : ['DELETE'];
  if (!metodos.includes(req.method)) {
    res.setHeader('Allow', metodos.join(', '));
    throw new FalhaHttp(405, 'Método indisponível.');
  }
  if (req.method === 'GET') {
    const agentes = banco.listarTokensMcp(titular).filter(t => sugereConexoes(t.permissoes))
      .map(({ nome, ultimoUso }) => ({ nome, ultimoUso }));
    json(res, 200, { pedido: descobertas.ler(titular), agentes });
    return;
  }
  if (req.headers.origin !== origem) throw new FalhaHttp(403, 'Origem não autorizada.');
  if (id !== null) {
    if (!descobertas.apagar(titular, id)) throw new FalhaHttp(404, 'Pedido de descoberta não encontrado.');
    json(res, 200, { apagado: true });
    return;
  }
  if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
    throw new FalhaHttp(415, 'Envie a seleção em JSON.');
  }
  const raw = await corpo(req, 128 * 1024);
  let dados;
  try { dados = JSON.parse(raw); }
  catch { throw new FalhaHttp(400, 'JSON inválido.'); }
  try { json(res, 200, descobertas.publicar(titular, dados)); }
  catch (erro) {
    if (erro instanceof DescobertaInvalida) throw new FalhaHttp(422, erro.message);
    throw erro;
  }
}

export function criarServidor({ banco, autenticar, autenticarMcp, origem, local = false }) {
  const hostLocal = new URL(origem).host;
  return createServer({ requestTimeout: 30_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    try {
      if (local && req.headers.host !== hostLocal) {
        json(res, 403, { erro: 'Abra pelo endereço local configurado.' });
        return;
      }
      const path = new URL(req.url, origem).pathname;
      if (path === caminhoDescobertas || path.startsWith(caminhoDescobertas + '/')) {
        const titular = await autenticar(req);
        if (!titular) throw new FalhaHttp(401, 'Entre com uma conta autorizada na Oficina.');
        await atenderDescobertas(req, res, banco, titular, origem,
          path === caminhoDescobertas ? null : path.slice(caminhoDescobertas.length + 1));
        return;
      }
      if (path === caminhoEstudio || path.startsWith(caminhoEstudio + '/')) {
        const titular = await autenticar(req);
        if (!titular) throw new FalhaHttp(401, 'Entre com uma conta autorizada na Oficina.');
        const id = path === caminhoEstudio ? null : path.slice(caminhoEstudio.length + 1);
        await atenderEstudio(req, res, banco.estudio, titular, origem, id);
        return;
      }
      if (path === caminhoTokens || path.startsWith(caminhoTokens + '/')) {
        const titular = await autenticar(req);
        if (!titular) throw new FalhaHttp(401, 'Entre com uma conta autorizada na Oficina.');
        const id = path === caminhoTokens ? null : path.slice(caminhoTokens.length + 1);
        if (id !== null && !/^[\da-f-]{36}$/.test(id)) throw new FalhaHttp(404, 'Token não encontrado.');
        await gerenciarTokens(req, res, banco, titular, origem, id);
        return;
      }
      if (path === caminhoMcp) {
        const bearer = /^Bearer (ofm_\S*)$/i.exec(req.headers.authorization || '');
        const acesso = bearer ? banco.autenticarTokenMcp(bearer[1]) : null;
        const titular = bearer ? acesso?.titular : await autenticarMcp?.(req);
        if (!titular) {
          res.setHeader('WWW-Authenticate', 'Bearer realm="Oficina MCP"');
          json(res, 401, { erro: 'Autorize a conexão na Oficina.' });
          return;
        }
        if (req.method !== 'POST') {
          res.writeHead(405, { Allow: 'POST', 'Cache-Control': 'no-store' }).end();
          return;
        }
        if (req.headers.origin && req.headers.origin !== origem) throw new FalhaHttp(403, 'Origem não autorizada.');
        const raw = await corpo(req);
        let mensagem;
        try { mensagem = JSON.parse(raw); }
        catch { throw new FalhaHttp(400, 'JSON inválido.'); }
        await atenderMcp(req, res, mensagem, banco, titular, bearer ? acesso.permissoes : permissoesOriginais, bearer ? acesso.nome : 'Agente');
        return;
      }
      if (path === caminhoApi) {
        if (req.method !== 'GET' && req.method !== 'PUT') {
          res.setHeader('Allow', 'GET, PUT');
          json(res, 405, { erro: 'Método indisponível.' });
          return;
        }
        const titular = await autenticar(req);
        if (!titular) {
          json(res, 401, { erro: 'Entre com uma conta autorizada na Oficina.' });
          return;
        }
        if (req.method === 'GET') {
          json(res, 200, banco.ler(titular));
          return;
        }
        if (req.headers.origin !== origem) throw new FalhaHttp(403, 'Origem não autorizada.');
        if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') {
          throw new FalhaHttp(415, 'Envie um universo JSON.');
        }
        const match = /^"(0|[1-9]\d*)"$/.exec(req.headers['if-match'] || '');
        const atual = Number(match?.[1]);
        if (!Number.isSafeInteger(atual)) throw new FalhaHttp(428, 'Informe a revisão do universo em If-Match.');
        const raw = await corpo(req);
        let documento;
        try { documento = lerUniverso(raw); }
        catch (error) { throw new FalhaHttp(422, error instanceof SyntaxError ? 'JSON inválido.' : error.message); }
        const revisao = banco.salvar(titular, documento, atual);
        if (revisao === undefined) {
          json(res, 412, { erro: 'O servidor tem outra revisão. Exporte uma cópia local antes de abrir a versão do servidor.' });
          return;
        }
        json(res, 200, { revisao });
        return;
      }
      const asset = assets.get(path);
      if (!asset || (req.method !== 'GET' && req.method !== 'HEAD')) {
        json(res, 404, { erro: 'Página não encontrada.' });
        return;
      }
      const bytes = await readFile(new URL('../outputs/' + asset, import.meta.url));
      res.writeHead(200, { 'Content-Type': tipos[extname(asset)], 'Cache-Control': 'no-cache' });
      res.end(req.method === 'HEAD' ? undefined : bytes);
    } catch (error) {
      if (res.destroyed) return;
      if (res.headersSent) { res.destroy(); return; }
      if (error instanceof FalhaHttp) {
        if (error.status === 413) res.setHeader('Connection', 'close');
        json(res, error.status, { erro: error.message });
      } else {
        console.error('Falha interna ao atender requisição da Oficina.', error.code || error.name);
        json(res, 500, { erro: 'O servidor não conseguiu concluir a operação.' });
      }
    }
  });
}
