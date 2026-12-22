import { createHash } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import dominio from '../outputs/oficina-v3/universo.js';
import { ComandoRecusado } from './banco.mjs';
import { PedidoDoEstudioInvalido } from './estudio.mjs';
import modeloEstudio from '../outputs/oficina-v3/entregas.js';

const { capturar } = dominio;
const chave = z.uuid().describe('UUID desta operação. Reutilize o mesmo UUID ao repetir uma chamada cujo resultado seja desconhecido.');
const texto = (max) => z.string().trim().min(1).max(max);

export async function atenderMcp(req, res, mensagem, banco, titular) {
  const server = new McpServer({ name: 'oficina-de-mundos', version: '0.1.0' });
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  const executar = (nome, operacao, args, comando) => {
    const assinatura = createHash('sha256').update(JSON.stringify([nome, ...args])).digest('hex');
    try {
      const resultado = banco.adicionar(titular, operacao, assinatura, comando);
      return { content: [{ type: 'text', text: resultado.mensagem }], structuredContent: resultado };
    } catch (error) {
      if (!(error instanceof ComandoRecusado)) console.error('Falha interna em ferramenta MCP.', error.code || error.name);
      return { isError: true, content: [{ type: 'text',
        text: error instanceof ComandoRecusado ? error.message : 'A Oficina não conseguiu salvar a alteração.' }] };
    }
  };

  server.registerTool('adicionar_ideia', {
    description: 'Adiciona uma ideia avulsa ao universo da conta autenticada. Use mediante solicitação da pessoa.',
    inputSchema: { operacao: chave, titulo: texto(72), descricao: z.string().max(4000).optional() },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, ({ operacao, titulo, descricao = '' }) => executar('ideia', operacao, [titulo, descricao], (doc) => {
    const ideia = capturar(doc, titulo);
    ideia.note = descricao;
    return { id: ideia.id, mensagem: 'Ideia adicionada a Ideias avulsas.' };
  }));

  server.registerTool('adicionar_tarefa', {
    description: 'Acrescenta uma tarefa pendente a um projeto ativo da conta autenticada, pelo título completo ou ID.',
    inputSchema: { operacao: chave, projeto: z.union([texto(72), z.int().positive()]), tarefa: texto(180) },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, ({ operacao, projeto, tarefa }) => executar('tarefa', operacao, [projeto, tarefa], (doc) => {
    const candidatos = doc.items.filter((astro) => astro.kind === 'project' && !astro.archived &&
      (typeof projeto === 'number' ? astro.id === projeto : astro.title === projeto));
    if (candidatos.length !== 1) {
      throw new ComandoRecusado(candidatos.length ? 'Há mais de um projeto com esse título. Informe o ID.' :
        'Projeto ativo não encontrado. Confira o título completo ou o ID.');
    }
    const alvo = candidatos[0];
    const id = doc.nextId++;
    alvo.tasks.push({ id, text: tarefa, done: false });
    return { id, projeto: alvo.id, mensagem: 'Tarefa adicionada ao projeto.' };
  }));

  server.registerTool('listar_pedidos_estudio', {
    description: 'Lê os pedidos que a pessoa disponibilizou no Estúdio para os agentes conectados. Informe o ID quando ela indicar um pedido específico.',
    inputSchema: { pedido_id: z.uuid().optional() },
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, ({ pedido_id }) => {
    const pedidos = banco.estudio.listar(titular, pedido_id);
    return {
      content: [{ type: 'text', text: pedidos.length ? JSON.stringify(pedidos) : 'Nenhum pedido pendente encontrado.' }],
      structuredContent: { pedidos },
    };
  });

  server.registerTool('entregar_no_estudio', {
    description: 'Entrega material para um pedido publicado pela pessoa. Combine texto, tabela, mapa, desenho e links. ' +
      'O resultado aparece na página do pedido. Para visualizar formatos, veja os exemplos no parâmetro blocos.',
    inputSchema: {
      pedido_id: z.uuid(),
      titulo: texto(100),
      blocos: z.array(z.record(z.string(), z.unknown())).min(1).max(24).describe(
        'Use de um a 24 blocos. Exemplos para cada tipo:\n' + modeloEstudio.formatos),
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }, ({ pedido_id, titulo, blocos }) => {
    try {
      const resultado = banco.estudio.entregar(titular, pedido_id, { titulo, blocos });
      return { content: [{ type: 'text', text: 'Entrega enviada ao Estúdio.' }], structuredContent: resultado };
    } catch (erro) {
      if (!(erro instanceof PedidoDoEstudioInvalido)) throw erro;
      return { isError: true, content: [{ type: 'text', text: erro.message }] };
    }
  });

  res.once('close', () => { void server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, mensagem);
}
