# Universo vivo

Este documento registra o que mudou na rodada do Three.js, as decisões tomadas sem consulta e como desfazer cada uma.

## O que cada elemento do mundo significa

| No mapa | Vem de |
| --- | --- |
| Tipo de superfície, relevo, nuvens e atmosfera | `id` e tipo do astro. O mesmo astro tem o mesmo mundo em qualquer aparelho |
| Cores | Cor escolhida para o astro |
| Tamanho | Descrição, tarefas e textos, como antes |
| Anéis e arco externo | O astro é um projeto. O arco mostra o progresso das tarefas |
| Luas | Tarefas concluídas. A partir da sétima, cada uma das seis luas reúne várias e cresce |
| Luzes de cidade no lado noturno | Projeto. Diminuem até 30% ao longo de 90 dias sem edição e nunca apagam |
| Frio, pouca cor e atmosfera fraca | Ideia sem edição há mais de 30 dias. O efeito cresce até 120 dias |
| Aurora | Metade ou todas as tarefas concluídas, enquanto durar o brilho de sete dias da última edição |
| Faixas claras da galáxia | Quantidade de astros e tarefas concluídas |

Astros sem data de edição não esfriam. O arquivo do universo continua igual: tudo é recalculado por [mundo.js](../frontend/src/mundo.js) e nada disso é gravado.

## Cenas

| Ação | Cena | Duração |
| --- | --- | --- |
| Nova ideia | Meteoro atravessa a atmosfera, cai e o mundo esfria | 3,1 s |
| Nova galáxia ou conversão em projeto | Nascimento | 2,4 s |
| Arquivar | O planeta espirala, aquece e solta poeira no Buraco Negro | 2,9 s |
| Desfazer ou restaurar | Supernova ao contrário devolve o planeta | 2,9 s |
| Concluir a última tarefa | Supernova em volta do planeta | 3,6 s |
| Fundir dois astros | Os mundos trocam matéria, colidem e o filho esfria | 3,3 s |
| Usar um atalho | Túnel entre duas galáxias | 2,1 s |

A ação é gravada antes da cena. **Pular**, Esc ou uma falha do WebGL encerram a cena sem perder nada. Com movimento reduzido, nenhuma cena abre.

## Fusão com DNA

**Fundir ideias** e **Fundir com outro astro** mostram o planeta filho antes da confirmação. A prévia usa as mesmas regras da criação, então o mundo confirmado é o que apareceu. O filho mistura clima, relevo, cores e atmosfera. Ele tem anéis se um dos pais tiver.

O filho recebe cópias das tarefas e das conexões dos dois, com opção de desmarcar cada grupo. Os pais continuam iguais e aparecem como fontes. Os textos ficam nos projetos de origem. **Desfazer** remove o filho e suas conexões em um passo. Se outra fusão já usar o filho, o desfazer é recusado com um aviso.

## Explorador

O botão fica na visão geral e em cada galáxia com dois ou mais astros. A câmera percorre o mapa real, destaca o par e liga os dois com partículas. O painel mostra o motivo e permite aprovar, descartar, desfazer e seguir. Aprovar consolida a linha. Descartar dispersa a luz.

O selo informa a origem das sugestões. **Regras locais** compara títulos e descrições no aparelho e não usa IA. **Seu agente** aparece quando as sugestões vieram do agente conectado, por **Descobertas → Explorar no mapa**, e o painel leva o nome que a pessoa deu a ele. O passeio não conversa com o agente nem envia dados.

## Descobertas com seu agente

1. A pessoa conecta o agente em **Configurações → Conectar meu agente**. A tela gera a configuração MCP e avisa quando ele faz o primeiro contato.
2. Em **Descobertas**, ela escolhe de 2 a 20 ideias e envia. O servidor guarda só essa seleção.
3. O agente lê o pedido e devolve até cinco pares, com motivo e uma citação literal de cada lado.
4. A pessoa revisa, passeia pelo mapa e aprova ou descarta. O agente não tem ferramenta para aprovar.

O MCP não acorda o agente. Depois de enviar, é preciso chamá-lo na conversa dele, e a tela mostra a frase pronta. Uma sugestão perde a validade se o texto citado mudar antes da revisão. Sem servidor, **Descobertas** usa a simulação local.

## Atalhos entre galáxias

Duas galáxias ligadas por uma conexão, uma fusão ou uma ideia em comum ganham um atalho. A galáxia mostra até quatro. Depois da travessia, o primeiro atalho é **Voltar a** e o nome da origem. Na visão geral, uma linha tracejada une essas galáxias.

## O que é simulação aproximada

- **Planetas.** Relevo, mares e nuvens são ruído procedural num shader. O relevo altera a luz por normais e não desloca a silhueta. A atmosfera aproxima o espalhamento de Rayleigh pela borda e pelo ângulo do sol, sem integrar o caminho da luz.
- **Nuvens.** São uma camada calculada no mesmo shader, com sombra deslocada na direção do sol.
- **Buraco Negro.** Cada raio é curvado passo a passo com a equação de um buraco negro sem rotação. O brilho assimétrico segue o movimento do gás. A textura do disco é ruído. A lente que desvia o céu em volta é uma aproximação.
- **Galáxias.** A fotografia de M74 é girada, tingida e reenrolada, com estrelas em 3D por cima. Não são galáxias diferentes fotografadas.
- **Meteoro, túnel, fusão e supernova.** São efeitos visuais, sem simulação física.

O resultado é estilizado e convincente em tamanho de mapa. De perto, ainda se percebe que o relevo é gerado por computador.

## Imagens e licenças

Nenhuma imagem nova entrou. As fotografias de M74 (**ESA/Hubble & NASA, R. Chandar**) e Ofiúco (**ESO/Digitized Sky Survey 2**, agradecimento a **Davide De Martin**) já estavam no projeto, com os créditos na tela. Elas agora também vão embutidas em `home.js`, porque o navegador bloqueia texturas em páginas abertas por `file://`. O arquivo passou de 0,8 MB para 1,4 MB.

## Desempenho

O mapa usa um contexto WebGL. O céu usa outro. A tela de entrada abre um terceiro e o libera ao entrar. Juntar mapa e céu exigiria desenhar os botões e o fundo na mesma tela, com risco para o arrasto e o foco.

- Os astros entram numa fila com 7 ms por quadro. Nenhum quadro espera todos.
- Há quatro níveis de qualidade, que reduzem detalhe, passos do Buraco Negro e resolução quando os quadros atrasam. Celulares começam no segundo nível. Sem placa de vídeo, o app começa no mais leve.
- O céu e os astros usam um freio só, em `ritmo.js`. Ele mede o intervalo real entre os quadros. Se dois cortes seguidos não mudam o ritmo, a qualidade volta, porque o limite é do sistema.
- Cada astro é desenhado do tamanho em que aparece, e no máximo dois são refeitos por quadro.
- Onde os shaders compilam em segundo plano, o mapa é preparado durante o PIN.
- Nos dois níveis mais leves, o vidro fosco dos botões é desligado.
- A resolução cai durante uma viagem lenta.
- Com a aba oculta, os desenhos param. Medido: 113 chamadas em 2 s com a aba visível e 0 com a aba oculta.

Quadros por segundo e pior quadro em milissegundos, em 1280 × 800. As medições usaram Chromium **sem placa de vídeo**, com o processador fazendo todo o desenho. Elas servem para comparar as duas versões. Nenhum celular ou computador com GPU foi medido.

| Situação | 35 objetos, antes | 35 objetos, agora | 100 objetos, antes | 100 objetos, agora |
| --- | --- | --- | --- | --- |
| Visão geral | 12 | 55 | 13 | 52 |
| Viagem até a galáxia | 6 (pior 1885) | 14 (pior 940) | 4 (pior 4650) | 13 (pior 1047) |
| Parado na galáxia | 25 (pior 547) | 37 (pior 81) | 18 (pior 1500) | 30 (pior 78) |
| Arrasto | 33 (pior 1149) | 28 (pior 171) | 28 (pior 1550) | 31 (pior 90) |
| Ligar a lente | 8 (pior 1043) | 28 (pior 161) | 0,3 (pior 3428) | 23 (pior 162) |
| Lente ligada | 60 | 54 | 60 | 36 |

Dois números pioraram na média: o arrasto com 35 objetos e a lente ligada. Nos dois casos não há mais travadas longas. A viagem ainda tem um quadro de cerca de um segundo sem GPU, quando a tela cheia é desenhada pela primeira vez.

Em 390 × 844, no mesmo ambiente, 35 e 100 objetos ficaram entre 22 e 58 quadros por segundo fora da viagem e perto de 26 durante ela.

### Correção para celulares, versão 0.3.1

No primeiro uso em um celular real, o app travou um pouco e ficou devagar. Duas causas foram confirmadas:

- Cada astro era desenhado com 630 px de largura e aparecia com 230 a 330. O navegador descartava de quatro a sete vezes mais pixels do que mostrava.
- A redução de qualidade não funcionava com GPU. Nela, o comando de desenho volta na hora e a medição saía sempre rápida. Em 18 segundos a 16 quadros por segundo, a qualidade dos planetas não caiu.

A tabela vem de uma **GPU simulada**, em que cada pixel desenhado custa tempo, numa tela de Pixel 7. Ela compara as versões e não prevê o número de um aparelho.

| Situação | GPU média, 0.3.0 | GPU média, 0.3.1 | GPU fraca, 0.3.0 | GPU fraca, 0.3.1 |
| --- | --- | --- | --- | --- |
| Visão geral | 12 (pior 217) | 56 (pior 33) | 6 (pior 533) | 49 (pior 34) |
| Viagem até a galáxia | 11 (pior 317) | 36 (pior 117) | 2 (pior 883) | 22 (pior 167) |
| Parado na galáxia | 8 (pior 350) | 53 (pior 33) | 4 (pior 850) | 29 (pior 50) |

A visão geral da GPU fraca leva de 3 a 7 segundos para chegar a esse ritmo, enquanto a qualidade se ajusta.

O preparo durante o PIN é uma suspeita tratada, não uma causa medida: a compilação dos shaders só pode ser cronometrada no aparelho.

A tela de entrada também se adapta. Sem GPU ela vira uma imagem parada, porque o amanhecer animado fazia o PIN levar 13 segundos para responder. Agora leva 0,13 segundo.

## Decisões tomadas sem consulta

| Decisão | Motivo | Como desfazer |
| --- | --- | --- |
| O teste da home mudou uma linha: agora espera o céu 3D também dentro da galáxia | O pedido inclui paralaxe entre fundo, estrelas e nebulosas. O teste antigo exigia que o céu 3D sumisse ali | Reverter a linha em `home.test.js` e passar `ceu.mostrar(home, …)` em `oficina.js` |
| O mesmo teste passa o ponteiro sem esperar o planeta parar | O planeta está em órbita e a espera falhava ao acaso, também na versão anterior | Remover `force: true` em `home.test.js` |
| Com movimento reduzido, o céu usa a versão 2D | Era o comportamento anterior e havia teste para isso | Ajustar `ceu.js` |
| A fusão aceita projetos | O pedido fala em tarefas, luas e anéis, e só projetos têm tarefas | Filtrar `pares` por `kind === 'idea'` em `fundir` |
| A fusão com projeto gera um projeto | O formato não aceita tarefas em ideias | Desmarcar **Levar tarefas** mantém o tipo projeto. Mudar em `fundirAstros` |
| Concluir a última tarefa dispara a supernova toda vez | Reabrir e concluir de novo é uma nova conclusão | Remover a chamada `'supernova'` em `oficina.js` |
| O aviso flutuante deixa o arrasto passar | Ele cobria galáxias e bloqueava o gesto. O botão dele continua clicável | Remover `pointer-events` de `#aviso` |
| Sem GPU, a entrada fica parada | Digitar o PIN importa mais do que a animação | Mudar o nível inicial em `criarCapa` |
| **Reduzir movimentos** vale para o aparelho, não para o perfil | A tela do PIN também obedece, e ela vem antes do perfil | Gravar a escolha no perfil em `ceu.js` |
| Uma escolha igual à do aparelho volta a acompanhar o aparelho | Evita guardar uma preferência que a pessoa não percebe | Remover a comparação em `movimento.escolher` |
| O agente entra na Oficina, e não o contrário | Agentes comuns já são clientes MCP. Chamar um endereço informado pela pessoa abriria pedidos de rede a partir do servidor | Criar um cliente em `backend/` com lista fechada de destinos |
| Um pedido de Descobertas por conta. O novo substitui o anterior | Guarda o mínimo de texto no servidor | Mudar a chave de `pedidos_descoberta` em `descobertas.mjs` |
| Celulares não começam na qualidade máxima | Em um planeta de poucos centímetros a diferença não aparece | Mudar `partida` em `aparelho.js` |
| Pausar congela os astros na última imagem | A fila ainda trocava a luz depois da pausa | Remover `aoPausar` |

`cosmos.js` e `estrelas.js` foram substituídos por `ceu3d.js`.

## Conferência

```sh
(cd backend && npm ci)
cd frontend
npm ci
npm run build
npm test
```

Passaram 24 testes de navegador, 16 sem navegador e os 8 do backend em Node.js 24. Eles cobrem fusão com prévia e desfazer, explorador por teclado e com movimento, atalho e retorno, supernova de conclusão, falha simulada do WebGL e as mesmas ações sem WebGL. O teste do agente abre o servidor real, copia a configuração da tela, conecta um cliente MCP com ela e segue até a aprovação no mapa. A configuração também foi conferida com o cliente MCP do Claude Code.

A suíte abre um navegador por teste. Em máquina sem GPU, rode com pouca carga em paralelo.

Também foram conferidas as larguras de 320, 360, 390, 768, 1024 e 1440 px, sem rolagem lateral e com alvos de pelo menos 44 px. A exceção são os links de crédito das fotografias, que já eram texto corrido.

O APK 0.3.1 compila e passa no lint sem erros. O 0.3.0 instalou em um emulador com Android 14 e abriu em um celular real. A abertura não pôde ser conferida no emulador: sem aceleração, o emulador fecha a WebView também com a versão anterior. O app Android agora deixa passar as imagens embutidas (`data:`), que antes podiam receber o 404 dos endereços externos.

Falta conferir em GPU real, em celulares e com leitor de tela. O app iOS nativo não recebeu estas mudanças.

A opção `globalThis.oficinaQualidade = 'cheia'` fixa a qualidade máxima. Os prints em [prints](prints) usam essa opção. As cenas foram fotografadas com o relógio da página desacelerado.
