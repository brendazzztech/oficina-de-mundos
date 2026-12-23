# Backend da Oficina de Mundos

A primeira entrega guarda um universo por identidade autenticada. O mesmo documento JSON conserva galáxias, ideias, projetos, tarefas, relações e posições. O SQLite registra uma revisão a cada alteração. Uma aba com revisão antiga recebe um conflito e mantém seu rascunho no navegador. **Salvar no servidor** e **Abrir do servidor** são ações explícitas no menu **Arquivos**. A exportação JSON continua disponível.

## Rodar e testar localmente

Use Node.js 24 a partir da raiz do repositório.

```sh
cd backend
npm ci --ignore-scripts
npm test
npm start -- --local
```

Abra [a Oficina local](http://127.0.0.1:8789/oficina/oficina-v3/). O modo local usa uma identidade de desenvolvimento e aceita somente o endereço de loopback configurado. O banco de desenvolvimento fica em `backend/.oficina/universos.sqlite3`, ou em `OFICINA_DATA_DIR` quando definido. Substitua o diretório apenas ao encerrar o servidor.

## Armazenamento persistente

Guardar o banco vivo em um volume persistente local ao servidor, com caminho sugerido `/var/lib/oficina/universos.sqlite3` e permissão de leitura e escrita para o usuário do serviço. O caminho definitivo depende da verificação do volume, espaço livre e capacidade de recuperar o banco. A pasta do site estático é para os arquivos da aplicação. O banco e as cópias de segurança pertencem a diretórios privados.

A cópia de segurança precisa de destino independente do volume do banco, com capacidade confirmada, retenção e um teste de restauração. Para um banco em uso, gerar a cópia pela API de backup do SQLite ou pelo comando `.backup` em vez de copiar isoladamente o arquivo principal durante gravações em WAL. Conferir a integridade da cópia e abrir um universo sintético restaurado em diretório separado. [SQLite Online Backup](https://sqlite.org/backup.html) · [SQLite WAL](https://sqlite.org/wal.html)

## Serviço e ingresso

O modo de implantação exige `OFICINA_DATA_DIR`, `OFICINA_ORIGIN` (origem HTTPS, sem barra ao fim), `OFICINA_ACCESS_ISSUER` (origem HTTPS da equipe Access) e `OFICINA_ACCESS_AUD` (audiência da aplicação). Pode-se ajustar `OFICINA_PORT`, que começa em 8789. Rodar `npm --prefix backend start` sob um usuário de serviço. O processo escuta no loopback. Em uma implantação com Nginx, encaminhe o prefixo da Oficina ao processo local, preservando o caminho e a asserção validada no backend.

A API Web fica em `/oficina/oficina-v3/api/universo`. O GET devolve documento e revisão. O PUT recebe o documento JSON, exige uma origem correspondente à URL configurada e usa o cabeçalho `If-Match` com a revisão entre aspas, começando em `"0"`. A autenticação confere assinatura, emissor, audiência, validade e identidade do token de aplicação do Cloudflare Access. [Validação do JWT no Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)

## Servidor MCP da Oficina

O servidor fala **Streamable HTTP** via POST em `/oficina/oficina-v3/mcp`. Usa a mesma identidade e o mesmo banco da API web. Nesta entrega as ferramentas são:

| Ferramenta | Efeito |
| --- | --- |
| `adicionar_ideia` | Cria uma ideia avulsa, com título e descrição opcional. |
| `adicionar_tarefa` | Acrescenta uma tarefa pendente a um projeto ativo, identificado por título completo ou ID. |
| `listar_pedidos_estudio` | Lê pedidos que a pessoa disponibilizou aos agentes conectados, por ID ou em lista de pendências. |
| `entregar_no_estudio` | Publica o resultado do pedido para a mesma conta, em blocos de texto, tabela, mapa, desenho e links. |
| `ler_pedido_descoberta` | Lê a seleção de ideias que a pessoa enviou em Descobertas. |
| `sugerir_conexoes` | Entrega até cinco pares com motivo e citações. A pessoa aprova ou descarta na Oficina. |

As alterações de ideias e tarefas recebem um UUID de operação. Repetir o mesmo pedido com o mesmo UUID devolve o recibo original. Uma chamada com conteúdo diferente e o mesmo UUID é recusada. Depois de uma alteração no universo por MCP, use **Abrir do servidor** para ver a revisão nova. Alterações manuais pendentes podem ser exportadas antes de abrir.

O Estúdio usa a API web autenticada em `/api/estudio` para disponibilizar pedidos e em `/api/estudio/<id>` para consultar a entrega. O POST exige a origem web configurada. A entrega usa o ID do pedido como chave e duas chamadas com os mesmos blocos retornam o mesmo recibo. Cada pedido aceita uma entrega. Os pedidos e as entregas são armazenados no SQLite sem mudar a revisão do universo. Cada pessoa pode configurar o agente de sua escolha com um conector MCP compatível. O token identifica a conta da Oficina e libera as ferramentas escolhidas na criação. Ele não restringe o agente a um único pedido.

### Pedidos de Descobertas

A API web em `/api/descobertas` guarda um pedido por conta. O GET devolve o pedido, a resposta e os agentes com permissão. O POST recebe um UUID e de 2 a 20 ideias, com até 1.200 caracteres de descrição cada, e substitui o pedido anterior. O DELETE em `/api/descobertas/<id>` apaga os textos. POST e DELETE exigem a origem web configurada.

O agente recebe as ideias numeradas, sem os IDs internos. `sugerir_conexoes` recusa pares repetidos, índices fora da lista e citações que não aparecem no texto enviado. A sugestão não altera o universo. O servidor não chama nenhum serviço de IA nem precisa de chave para isso.

### Tokens de integração

No navegador, entre pelo Cloudflare Access e abra **Configurações → Conectar meu agente** e use **Criar conexão**. Copie a configuração na hora, porque o token aparece uma única vez. **Arquivos → Integrações MCP** cria tokens avulsos para outros clientes Streamable HTTP que enviem `Authorization: Bearer <token>`. Use uma credencial separada para cada integração.

As permissões ficam em [permissoes.mjs](permissoes.mjs) e são fixas em cada token. O servidor MCP só anuncia as ferramentas permitidas. Tokens criados antes das permissões mantêm as quatro ferramentas originais e não recebem as de Descobertas.

Cada conta pode ter até 10 tokens ativos. A Oficina mostra nome, data de criação e último uso. Para trocar uma credencial, gere a substituta, atualize e teste a integração e revogue a anterior. A API de gestão, em `/oficina/oficina-v3/api/mcp/tokens`, exige o JWT da sessão web. O SQLite guarda o hash do token e associa cada credencial à conta que a gerou. Um token do MCP recebe 401 na API web sem uma sessão web válida.

### Encaminhamento no proxy

Encaminhe tanto `/oficina/oficina-v3/api/mcp/tokens` quanto seus caminhos de revogação ao Node, preservando a asserção Access e a origem. Confira que o portal ainda autentica as rotas web. Para clientes com Bearer da Oficina, o caminho exato `/oficina/oficina-v3/mcp` deve encaminhar o cabeçalho `Authorization` até o Node sem redirecionar a sessão para o portal. Qualquer configuração de borda necessária para isso deve se limitar ao endpoint MCP. O Node exige uma credencial válida nessa rota. Se houver Managed OAuth habilitado, `OFICINA_MCP_ACCESS_AUD` continua permitindo validar a asserção dedicada do Access.

Valide a nova credencial antes de desativar o caminho anterior. Use um universo fictício para conferir no navegador a emissão, uma ideia enviada pelo cliente MCP, a revisão aberta pela API web e a recusa do token revogado.

O backup SQLite inclui a tabela `tokens_mcp`. Uma cópia anterior à revogação pode conter a credencial antiga. Em uma recuperação real, descarte os tokens restaurados antes de colocar o banco recuperado em serviço e gere novas credenciais para as integrações. [Validação da asserção](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
