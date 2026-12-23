import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import dominio from '../outputs/oficina-v3/universo.js';
import { prepararDescobertas } from './descobertas.mjs';
import { prepararEstudio } from './estudio.mjs';
import { lerPermissoes, permissoesOriginais, permissoesValidas } from './permissoes.mjs';

const { arquivoLimite, lerUniverso, novoUniverso } = dominio;
export const limiteTokensMcp = 10;
const hashToken = (token) => createHash('sha256').update(token).digest();
const hashAusente = Buffer.alloc(32);

export class ComandoRecusado extends Error {}

export function abrirBanco(caminho) {
  mkdirSync(dirname(caminho), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(caminho);
  db.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS universos (
      titular TEXT PRIMARY KEY,
      revisao INTEGER NOT NULL CHECK (revisao >= 1),
      documento TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS recibos_mcp (
      titular TEXT NOT NULL,
      chave TEXT NOT NULL,
      assinatura TEXT NOT NULL,
      resultado TEXT NOT NULL,
      PRIMARY KEY (titular, chave)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS tokens_mcp (
      id TEXT PRIMARY KEY,
      titular TEXT NOT NULL,
      nome TEXT NOT NULL,
      hash BLOB NOT NULL CHECK (length(hash) = 32),
      criadoEm TEXT NOT NULL,
      ultimoUso TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS tokens_mcp_titular ON tokens_mcp (titular);
  `);
  // A criação da coluna e a concessão inicial são atômicas. Nunca preencha
  // permissões nulas em aberturas posteriores, mesmo se o banco estiver corrompido.
  db.exec('BEGIN IMMEDIATE');
  try {
    if (!db.prepare('PRAGMA table_info(tokens_mcp)').all().some(c => c.name === 'permissoes')) {
      db.exec('ALTER TABLE tokens_mcp ADD COLUMN permissoes TEXT');
      db.prepare('UPDATE tokens_mcp SET permissoes = ?').run(JSON.stringify(permissoesOriginais));
    }
    db.exec('COMMIT');
  } catch (erro) {
    db.exec('ROLLBACK');
    db.close();
    throw erro;
  }
  const buscar = db.prepare('SELECT revisao, documento FROM universos WHERE titular = ?');
  const criar = db.prepare(`
    INSERT INTO universos (titular, revisao, documento) VALUES (?, 1, ?)
    ON CONFLICT(titular) DO NOTHING RETURNING revisao
  `);
  const atualizar = db.prepare(`
    UPDATE universos SET documento = ?, revisao = revisao + 1
    WHERE titular = ? AND revisao = ? RETURNING revisao
  `);
  const buscarRecibo = db.prepare('SELECT assinatura, resultado FROM recibos_mcp WHERE titular = ? AND chave = ?');
  const inserirRecibo = db.prepare('INSERT INTO recibos_mcp VALUES (?, ?, ?, ?)');
  const listarTokens = db.prepare(`
    SELECT id, nome, criadoEm, ultimoUso, permissoes FROM tokens_mcp WHERE titular = ?
    ORDER BY criadoEm DESC, id
  `);
  const inserirToken = db.prepare(`
    INSERT INTO tokens_mcp (id, titular, nome, hash, criadoEm, permissoes)
    SELECT ?, ?, ?, ?, ?, ?
    WHERE (SELECT COUNT(*) FROM tokens_mcp WHERE titular = ?) < ?
  `);
  const buscarToken = db.prepare('SELECT hash FROM tokens_mcp WHERE id = ?');
  const usarToken = db.prepare('UPDATE tokens_mcp SET ultimoUso = ? WHERE id = ? RETURNING titular, nome, permissoes');
  const revogarToken = db.prepare('DELETE FROM tokens_mcp WHERE id = ? AND titular = ?');
  const banco = {
    estudio: prepararEstudio(db),
    descobertas: prepararDescobertas(db),
    listarTokensMcp: (titular) => listarTokens.all(titular).map(token => ({
      ...token, permissoes: lerPermissoes(token.permissoes),
    })),
    gerarTokenMcp(titular, nome, permissoes) {
      if (!permissoesValidas(permissoes)) throw new ComandoRecusado('Permissões inválidas.');
      const id = randomUUID();
      const token = 'ofm_' + id + '.' + randomBytes(32).toString('base64url');
      const criadoEm = new Date().toISOString();
      const { changes } = inserirToken.run(id, titular, nome, hashToken(token), criadoEm, JSON.stringify(permissoes), titular, limiteTokensMcp);
      if (changes) return { token, credencial: { id, nome, criadoEm, ultimoUso: null, permissoes } };
    },
    autenticarTokenMcp(token) {
      const match = /^ofm_([\da-f-]{36})\.[A-Za-z0-9_-]{43}$/.exec(token);
      if (!match) return;
      const id = match[1];
      const registro = buscarToken.get(id);
      if (!timingSafeEqual(hashToken(token), registro?.hash ?? hashAusente) || !registro) return;
      const uso = usarToken.get(new Date().toISOString(), id);
      if (!uso) return;
      const permissoes = lerPermissoes(uso.permissoes);
      if (permissoes.length) return { titular: uso.titular, nome: uso.nome, permissoes };
    },
    revogarTokenMcp: (titular, id) => revogarToken.run(id, titular).changes > 0,
    ler(titular) {
      const row = buscar.get(titular);
      return row ? { revisao: row.revisao, universo: JSON.parse(row.documento) } : { revisao: 0, universo: null };
    },
    salvar(titular, universo, revisao) {
      const documento = JSON.stringify(universo);
      const row = revisao === 0 ? criar.get(titular, documento) : atualizar.get(documento, titular, revisao);
      return row?.revisao;
    },
    adicionar(titular, chave, assinatura, comando) {
      db.exec('BEGIN IMMEDIATE');
      try {
        const recibo = buscarRecibo.get(titular, chave);
        if (recibo && recibo.assinatura !== assinatura) {
          throw new ComandoRecusado('Essa chave de operação já foi usada para outro conteúdo.');
        }
        if (recibo) {
          const resultado = JSON.parse(recibo.resultado);
          db.exec('COMMIT');
          return resultado;
        }
        const { revisao, universo } = banco.ler(titular);
        const documento = universo || novoUniverso();
        const resposta = comando(documento);
        const texto = JSON.stringify(documento);
        if (Buffer.byteLength(texto) > arquivoLimite) throw new ComandoRecusado('O universo excederia 8 MiB.');
        let validado;
        try { validado = lerUniverso(texto); }
        catch { throw new ComandoRecusado('O universo não comporta essa alteração.'); }
        const atual = banco.salvar(titular, validado, revisao);
        const resultado = { ...resposta, revisao: atual };
        inserirRecibo.run(titular, chave, assinatura, JSON.stringify(resultado));
        db.exec('COMMIT');
        return resultado;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
    fechar: () => db.close(),
  };
  return banco;
}
