# Oficina de Mundos V3

Este repositório contém a V3 web, o app Android offline e a base nativa iOS. A V2 continua disponível pelos caminhos do pacote original.

## Rodar

- **Web.** No Chrome, abra [index.html](../outputs/oficina-v3/index.html) a partir de um clone com as duas pastas no lugar. Para acesso por rede, use HTTPS. Para rodar o backend de desenvolvimento, consulte o [guia local](../backend/LEIA-ME.md).
- **Android.** Abra [android](../android) no Android Studio ou rode `./gradlew :app:assembleDebug` dentro dessa pasta com JDK 17 e Android SDK 36. O APK sai em `app/build/outputs/apk/debug/app-debug.apk`. O app requer Android 10 ou superior e o Android System WebView atualizado. A interface web é empacotada dentro do APK e roda offline.
- **iOS.** Abra [Oficina.xcodeproj](../ios/Oficina.xcodeproj) no Xcode, selecione um simulador e rode o alvo **Oficina**. O app usa Swift, SwiftUI, Canvas e os seletores nativos de arquivo. O alvo começa no iOS 17. A instalação em aparelho físico exige configurar a assinatura do projeto na conta apropriada.

## Percurso inicial

Na web e no Android, crie um perfil com nome e PIN de quatro dígitos. As alterações são salvas no armazenamento local do perfil. Use **Configurações** para trocar o nome ou o PIN e sair. A recuperação de PIN pela entrada apaga o perfil local selecionado, incluindo seu universo. Para transferir um universo entre navegadores, aparelhos e plataformas, use **Arquivos → Exportar universo** e **Abrir universo**.

Explore os exemplos para abrir galáxias e astros, ou comece com uma ideia. Abra um projeto e volte à visão geral para encontrar **Retomar de onde parei**. A home usa o mapa animado. Nas telas de trabalho, o fundo é estático e os efeitos aparecem em ações pontuais. A preferência do sistema por movimento reduzido ou **Configurações → Reduzir movimentos** desliga os efeitos.

No celular, **Universo**, **Estúdio** e **Acervo** ficam na barra inferior. Abra **Mais opções** para acessar **Arquivos** e **Configurações**. O disco do **Buraco Negro** fica solto na home e nas galáxias. Toque nele para abrir o arquivo ou arraste para movê-lo. Dentro de uma galáxia, passe o disco por cima dos astros para arquivá-los. **Desfazer** recupera todos os astros engolidos no último arrasto. Para conectar astros, ative o ícone de corrente. O arrasto comum e a mãozinha movem os astros e guardam suas posições.

## Estúdio e seu agente de IA

O **Estúdio** guarda páginas com anotações próprias, pedidos em linguagem natural e entregas para consulta. Uma entrega pode combinar texto, tabela, mapa de relações, desenho vetorial e links. As anotações são salvas no perfil enquanto você escreve e entram na exportação em **Arquivos**.

### No GitHub Pages, no Android ou sem servidor

1. Abra **Estúdio → Pedir ao meu agente**. Se já tiver páginas, use **Novo pedido**. Experimente pedir uma tabela com as etapas de uma viagem.
2. Selecione **Guardar pedido** e **Copiar pedido**. Cole a instrução na conversa com o agente de sua escolha. Ela inclui o formato de resposta esperado.
3. Copie o JSON da resposta, volte à página do pedido e use **Colar entrega → Abrir entrega**. O material fica salvo nessa página.

### Conexão direta com servidor

Cada pessoa pode conectar seu agente se ele aceitar MCP por Streamable HTTP com autenticação Bearer e tiver acesso ao servidor da Oficina. Um servidor em `127.0.0.1` só atende agentes do mesmo computador. O GitHub Pages e o Android funcionam apenas com a troca manual.

1. Abra **Configurações → Conectar meu agente** e vincule o perfil à sua conta no servidor. O mesmo botão aparece no Estúdio e em Descobertas.
2. Dê um nome ao agente, confira o que ele pode fazer e selecione **Criar conexão**. O nome aparece nas sugestões que ele enviar.
3. Copie a configuração para o agente, ou preencha endereço e token campo por campo. O token aparece uma única vez. Guarde nas configurações do agente, fora da conversa.
4. A tela muda para **conectado** quando o agente faz o primeiro contato. Isso confirma o acesso, não que ele esteja atento agora.
5. Para encerrar o acesso, volte à mesma tela e use **Revogar**.

A configuração tem este formato. Alguns agentes usam outro nome para os campos.

```json
{
  "mcpServers": {
    "oficina-de-mundos": {
      "type": "http",
      "url": "https://oficina.example/oficina/oficina-v3/mcp",
      "headers": { "Authorization": "Bearer ofm_..." }
    }
  }
}
```

#### Conexões sugeridas em Descobertas

1. Abra **Descobertas** no universo ou em uma galáxia, marque de 2 a 20 ideias e selecione **Enviar seleção**. O servidor guarda os títulos e até 1.200 caracteres de cada descrição, até você cancelar ou enviar outra seleção.
2. Chame o agente na conversa dele com a frase que a tela mostra. O MCP não avisa o agente sozinho.
3. A tela se atualiza quando ele responde. Você pode fechar e voltar depois.
4. Revise cada par, com o motivo e a citação de cada lado, e escolha **Aprovar conexão** ou **Descartar**. **Explorar no mapa** leva a câmera até os dois astros.

#### Materiais no Estúdio

Na página do pedido, escolha **Disponibilizar ao agente** e **Copiar pedido**. Cole a instrução na conversa para que o agente busque o pedido pelo ID, gere o material e entregue na mesma página. Use **Buscar entrega** para atualizar a página.

Cada token libera só as ferramentas escolhidas na criação. Elas valem para a conta toda, inclusive para os pedidos disponibilizados a outros agentes. Cada pedido aceita uma entrega. As anotações pessoais da página ficam no perfil local.

As imagens da home foram redimensionadas e adaptadas para o movimento da cena. A galáxia M74 tem crédito **ESA/Hubble & NASA, R. Chandar**. O campo de Ofiúco tem crédito **ESO/Digitized Sky Survey 2**, com agradecimento a **Davide De Martin**. [M74](https://esahubble.org/images/potw2235a/) · [Ofiúco](https://www.eso.org/public/images/eso1604d/)

## Acervo e mapa

A web já permite editar astros, criar galáxias, associar ideias a mais de um grupo, converter em projeto, adicionar e concluir tarefas, arquivar e restaurar. A home da web e do Android usa fotografias astronômicas na cena de fundo. Os astros do acervo mantêm a arte da Oficina. No iOS, a primeira fatia cobre mapa das galáxias, lista, captura, busca, leitura de detalhes, conclusão de tarefas e importação e exportação. A base iOS cobre consulta, captura e tarefas. A edição completa de astros, fusão e desfazer estão na web e no Android.

No mapa web, use a mãozinha ao lado de **Nova galáxia** para mover galáxias livremente. Dentro de uma galáxia ou em **Ideias avulsas**, ative a mãozinha junto aos controles do mapa para mover qualquer planeta ou ideia. Solte no espaço vazio ou use as setas com foco no objeto. Perto de uma borda, o objeto fica inteiro dentro do mapa. Com a mãozinha desligada, arraste um astro sobre outro para conectar. A corrente também permite selecionar os dois astros com toque ou teclado. As ligações e as posições acompanham o arquivo do universo.

Abra um planeta e use **Textos → Novo texto** para guardar anotações, rascunhos e decisões em entradas com título. Na web, é possível escrever, editar e excluir textos e encontrá-los pela busca. O iOS exibe os textos e os preserva ao abrir e exportar um arquivo. A versão V4 do produto contempla a entrada de materiais externos como documentos, imagens, áudios e links.

## Arquivo compartilhado

O arquivo `*.oficina.json` tem `version`, `nextId`, `items`, `galaxies`, `links` e `resumeId` opcional. Ideias, projetos, tarefas, textos e galáxias têm IDs estáveis e únicos no documento. Um projeto pode pertencer a uma galáxia. Ideias podem aparecer em várias. As referências de origem e ligações são preservadas. A abertura valida versão, IDs, referências e limite de 8 MiB antes de substituir a sessão.

A criação do primeiro texto muda o documento para o formato 2. Os leitores atuais abrem os formatos 1 e 2. Atualize juntos o frontend web e o backend no servidor antes de salvar textos no servidor. As versões antigas do app e do backend precisam de atualização para abrir arquivos do formato 2.

A web servida pelo backend oferece opções explícitas de salvar, abrir e usar o MCP da conta remota após **Configurações → Vincular ao servidor**. O vínculo pode ser feito por um perfil local de cada navegador. O documento preserva o projeto de retomada e guarda `position` com `x` e `y` proporcionais à área disponível de cada galáxia movida. Os astros usam `mapPositions` para registrar uma posição independente por galáxia ou no mapa de ideias avulsas. Uma ideia de dois grupos pode ficar em pontos diferentes em cada um. As coordenadas acompanham o tamanho da janela. Arquivos anteriores e objetos novos usam a distribuição inicial até serem movidos. O iOS preserva as coordenadas ao importar e exportar. [Guia do backend e MCP](../backend/LEIA-ME.md)

## Evolução para TypeScript

O modelo e o leitor do documento já ficam em um arquivo próprio, com tipos JSDoc. A interface está separada do modelo. A migração pode começar no domínio e na validação, e avançar para os componentes de interface. O navegador continuará recebendo JavaScript gerado, com a mesma possibilidade de operação offline. Swift usa `Codable` com os mesmos nomes de campo e restrições do formato.

## Desenvolvimento da home em React

A home web e Android é montada por [frontend/src/home.jsx](../frontend/src/home.jsx). O Vite gera um script clássico, o CSS do Tailwind com prefixo `om` e os avisos de licença em [outputs/oficina-v3/home](../outputs/oficina-v3/home). Mantenha os arquivos gerados junto com os fontes para que abrir o HTML direto, servir pelo backend e montar o APK usem a mesma versão offline.

Use Node.js 24 ou superior e rode a partir da raiz do repositório.

```sh
cd frontend
npm ci
npm run build
npm test
```

O teste usa o Chrome instalado, perfis descartáveis e o HTML local. Para testar também o servidor de desenvolvimento, use `OFICINA_TEST_URL=http://127.0.0.1:8789/oficina/oficina-v3/ npm test` com o backend local em execução. Para desenvolver, `npm run dev` recompila a cada alteração. Recarregue a página para ver o resultado.

O controlador em `oficina.js` fornece os dados do perfil, recebe comandos e desmonta a raiz React antes de mostrar outras telas. Os gestos continuam compartilhados com o mapa. O céu usa Three.js em `ceu3d.js`, com uma versão em Canvas 2D em `ceu.js` para movimento reduzido ou navegador sem WebGL 2.

## Galáxias e planetas em 3D

Toque numa galáxia com a mãozinha desativada ou use Enter com foco no botão. A câmera se aproxima a partir da posição atual da galáxia. Esc ou Voltar no Android cancela a passagem. Ideias avulsas abre diretamente. Dentro da galáxia, os planetas percorrem elipses ao redor do centro, onde fica o Buraco Negro por padrão. Os projetos têm anéis e um arco de progresso. O fundo é estático.

- As galáxias, o Buraco Negro e as ideias avulsas percorrem toda a área entre a navegação e os comandos. **Pausar galáxias** e **Retomar galáxias** controlam o movimento do universo sem alterar as órbitas dos planetas. O mapa continua de onde parou ao voltar. Depois do arrasto, o astro sai do ponto salvo e retoma o percurso completo.
- No universo e nas galáxias com planetas, o [disco do Buraco Negro](../frontend/src/abismo.js) gira e pulsa. Dentro de cada galáxia, ele percorre uma curva menor entre as órbitas. Selecioná-lo aproxima a câmera e abre o Arquivo. **Voltar** inverte o movimento até o mapa de origem. Só o arrasto manual sobre um astro pode arquivá-lo.
- **Pausar órbitas** e **Retomar órbitas** controlam o movimento em cada galáxia. O mapa também para durante o arrasto, com o ponteiro sobre um astro, ao usar o teclado e nos modos de mover, investigar e conectar.
- **Toque ou clique num planeta** para aproximar a câmera e abrir o detalhe. Esc cancela a aproximação. O Acervo continua abrindo os detalhes diretamente.
- **Voltar** no detalhe afasta a câmera até o planeta na órbita. **Ver universo completo** afasta a câmera da galáxia até o mapa do universo. O botão Voltar do Android segue os mesmos passos. Esc ou Voltar durante o recuo termina a animação no mapa de destino.
- Com movimento reduzido, a distribuição orbital é estática. A navegação de ida e volta é direta com movimento reduzido ou sem WebGL 2. Neste último caso, a Oficina usa desenhos 2D.

O [controle de órbitas](../frontend/src/orbitas.js) calcula a posição visual de cada botão. Arrastar ou mover com as setas define o ponto de partida da nova trajetória. Só o posicionamento manual altera o arquivo. A fase da órbita fica em memória por galáxia durante a sessão.

O [mapa 3D](../frontend/src/mapa3d.js) usa um único contexto para as galáxias e os planetas. Cada botão recebe a imagem do seu modelo para conservar o arrasto e a área de toque. Durante a aproximação, a câmera de perspectiva percorre a mesma [espiral de partículas](../frontend/src/galaxia.js) em tela cheia. A [superfície dos planetas](../frontend/src/planeta.js) usa coordenadas da esfera, com luz independente da rotação. O formato do universo e as posições em cada mapa permanecem iguais.
