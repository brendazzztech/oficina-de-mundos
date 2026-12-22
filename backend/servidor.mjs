import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { autenticadorAccess } from './acesso.mjs';
import { abrirBanco } from './banco.mjs';
import { criarServidor } from './http.mjs';

const local = process.argv.includes('--local');
const porta = Number(process.env.OFICINA_PORT || 8789);
if (!Number.isInteger(porta) || porta < 1 || porta > 65535) throw new Error('Porta inválida.');
const origem = local ? 'http://127.0.0.1:' + porta : process.env.OFICINA_ORIGIN;
const dados = process.env.OFICINA_DATA_DIR || (local ? fileURLToPath(new URL('./.oficina', import.meta.url)) : '');
if (!dados || !origem || new URL(origem).origin !== origem || (!local && !origem.startsWith('https://'))) {
  throw new Error('Configure OFICINA_DATA_DIR e OFICINA_ORIGIN.');
}
const autenticar = local ? async () => 'desenvolvimento-local' :
  autenticadorAccess(process.env.OFICINA_ACCESS_ISSUER, process.env.OFICINA_ACCESS_AUD);
const mcpAud = process.env.OFICINA_MCP_ACCESS_AUD;
if (!local && mcpAud && mcpAud === process.env.OFICINA_ACCESS_AUD) {
  throw new Error('Use audiências distintas para a interface web e o servidor MCP.');
}
const autenticarMcp = local ? autenticar : mcpAud ?
  autenticadorAccess(process.env.OFICINA_ACCESS_ISSUER, mcpAud) : undefined;
process.umask(0o077);
const banco = abrirBanco(resolve(dados, 'universos.sqlite3'));
const servidor = criarServidor({ banco, autenticar, autenticarMcp, origem, local });
servidor.listen(porta, '127.0.0.1', () => console.log('Oficina pronta em ' + origem + '/oficina/oficina-v3/'));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => servidor.close(() => banco.fechar()));
}
