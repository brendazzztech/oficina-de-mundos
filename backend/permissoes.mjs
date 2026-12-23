// Versão 1 é o conjunto fechado que já existia antes das permissões por token.
// Novas ferramentas recebem outra versão e precisam de autorização explícita.
// "agente" marca o que a tela Conectar meu agente já deixa escolhido.
export const permissoesMcp = [
  { id: 'ideias:criar', ferramenta: 'adicionar_ideia', rotulo: 'Adicionar ideias',
    leitura: false, versao: 1 },
  { id: 'tarefas:criar', ferramenta: 'adicionar_tarefa', rotulo: 'Adicionar tarefas a projetos',
    leitura: false, versao: 1 },
  { id: 'estudio:ler', ferramenta: 'listar_pedidos_estudio', rotulo: 'Ler pedidos do Estúdio',
    leitura: true, versao: 1, padrao: true, agente: true },
  { id: 'estudio:entregar', ferramenta: 'entregar_no_estudio', rotulo: 'Entregar material no Estúdio',
    leitura: false, versao: 1, agente: true },
  { id: 'descobertas:ler', ferramenta: 'ler_pedido_descoberta', rotulo: 'Ler as ideias enviadas em Descobertas',
    leitura: true, versao: 2, agente: true },
  { id: 'descobertas:sugerir', ferramenta: 'sugerir_conexoes', rotulo: 'Sugerir conexões, sem aprovar',
    leitura: false, versao: 2, agente: true },
];

export const permissoesOriginais = permissoesMcp.filter(p => p.versao === 1).map(p => p.id);
export const sugereConexoes = (permissoes) =>
  permissoes.includes('descobertas:ler') && permissoes.includes('descobertas:sugerir');
const conhecidas = new Set(permissoesMcp.map(p => p.id));

export function permissoesValidas(lista) {
  return Array.isArray(lista) && lista.length > 0 && lista.length <= conhecidas.size &&
    lista.length === new Set(lista).size && lista.every(id => conhecidas.has(id));
}

export function lerPermissoes(texto) {
  try {
    const lista = JSON.parse(texto);
    if (permissoesValidas(lista)) return lista;
  } catch { /* Dados inválidos não autorizam nenhuma ferramenta. */ }
  return [];
}
